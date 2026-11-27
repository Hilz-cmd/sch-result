import { SignJWT, jwtVerify } from "jose";
// @ts-ignore plain JS shared module
import { PREFIX, hashCode, normalize, newCode, pretty } from "../shared/codes.js";
import type { Store, Row } from "./store";
import { J, Fail, uniq, currentTerm, settings, initials } from "./util";
import { manage } from "./manage";
import { teacher, parent, completeness } from "./results";
export { currentTerm };
export type Ctx = { ip: string; pepper: string; secret: string; preview?: boolean };
const TTL: any = { admin: 8 * 3600, teacher: 7 * 86400, parent: 7 * 86400 };
const key = (cx: Ctx) => new TextEncoder().encode(cx.secret);
const ck = (v: string, a: number) => `session=${v}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${a}`;

async function who(req: Request, cx: Ctx, st: Store) {
  const t = (req.headers.get("cookie") || "").match(/(?:^|; )session=([^;]+)/)?.[1] || req.headers.get("x-session");
  if (!t) return null;
  try { const { payload } = await jwtVerify(t, key(cx)); return (await st.one("users", { id: payload.sub, active: true })) || null; } catch { return null; }
}
async function login(code: any, cx: Ctx, st: Store) {
  const c = normalize(code), now = Date.now();
  const recent = (await st.find("login_attempts", { ip: cx.ip })).filter((r) => now - r.at < 15 * 60000);
  if (recent.length >= 5) throw new Fail("Too many wrong tries. Please wait 15 minutes and try again.", 429);
  const u = c.length >= 10 ? await st.one("users", { code_hash: await hashCode(c, cx.pepper), active: true }) : undefined;
  if (!u || PREFIX[u.role as keyof typeof PREFIX] !== c.slice(0, 2)) { await st.insert("login_attempts", { ip: cx.ip, at: now }); throw new Fail("That code isn't right. Check it and try again.", 401); }
  await st.remove("login_attempts", { ip: cx.ip });
  const t = await new SignJWT({ role: u.role }).setProtectedHeader({ alg: "HS256" }).setSubject(u.id).setIssuedAt().setExpirationTime(Math.floor(now / 1000) + TTL[u.role]).sign(key(cx));
  return J({ role: u.role, name: u.name }, 200, { "Set-Cookie": ck(t, TTL[u.role]), ...(cx.preview ? { "x-session": t } : {}) });
}
async function mkUser(st: Store, cx: Ctx, role: string, name: string, phone = "") {
  const code = newCode(role);
  const u = await st.insert("users", { role, name, phone, code_hash: await hashCode(code, cx.pepper), active: true });
  return { u, code: pretty(code) };
}
export async function addStudent(st: Store, cx: Ctx, b: any) {
  const name = String(b.name || "").trim();
  if (!name) throw new Fail("Student name is required");
  if (!["M", "F"].includes(b.gender)) throw new Fail("Choose a gender");
  const cls = await st.one("classes", { id: b.class_id, active: true });
  if (!cls) throw new Fail("Choose a class");
  let parent: Row | undefined, code: string | undefined;
  if (b.parent_id) { parent = await st.one("users", { id: b.parent_id, role: "parent" }); if (!parent) throw new Fail("Parent not found"); }
  else {
    const nm = String(b.parent?.name || "").trim(), ph = String(b.parent?.phone || "").trim();
    if (!nm) throw new Fail("Parent name is required");
    parent = ph ? await st.one("users", { role: "parent", phone: ph }) : undefined;
    if (!parent) { const r = await mkUser(st, cx, "parent", nm, ph); parent = r.u; code = r.code; }
  }
  let k = 101 + (await st.find("students")).length, adm = "";
  const yy = String(new Date().getFullYear()).slice(2), cfg = await settings(st), code0 = (cfg.school_code || initials(cfg.school_name)).replace(/[^A-Z0-9]/gi, "").toUpperCase() || "SCH";
  do { adm = `${code0}/${yy}/${k++}`; } while (await st.one("students", { adm_no: adm }));
  const s = await st.insert("students", { adm_no: adm, name, gender: b.gender, class_id: cls.id, parent_id: parent!.id, active: true, status: "active" });
  await st.insert("enrolments", { term_id: (await currentTerm(st)).id, student_id: s.id, class_id: cls.id });
  const ids: string[] = Array.isArray(b.subject_ids) ? b.subject_ids : (await st.find("class_subjects", { class_id: cls.id })).map((x) => x.subject_id);
  await st.insertMany("student_subjects", ids.map((sid) => ({ student_id: s.id, subject_id: sid })));
  return { student: s, parentName: parent!.name, parentCode: code };
}
async function setAssign(st: Store, tid: string, sids: string[], cids: string[]) {
  await st.remove("teacher_assign", { teacher_id: tid });
  for (const c of cids) for (const s of sids) await st.insert("teacher_assign", { teacher_id: tid, class_id: c, subject_id: s });
}
async function admin(p: string[], m: string, b: any, cx: Ctx, st: Store) {
  const [a, x, y] = p;
  const term = await currentTerm(st);
  const mr = await manage(p, m, b, st, term); if (mr) return mr;
  if (a === "overview" && m === "GET") {
    const [ss, ts, ps, fees] = await Promise.all([st.find("students", { active: true }), st.find("users", { role: "teacher" }), st.find("users", { role: "parent" }), st.find("fees", { term_id: term.id, paid: true })]);
    return J({ students: ss.length, teachers: ts.length, parents: ps.length, unpaid: ss.filter((s) => !fees.find((f) => f.student_id === s.id)).length });
  }
  if (a === "completeness" && m === "GET") return J(await completeness(st, term.id));
  if (a === "unlock" && m === "POST") { await st.update("submissions", { term_id: term.id, class_id: b.class_id, subject_id: b.subject_id }, { submitted: false, requested: false }); return J({ ok: true }); }
  if (a === "class-subjects" && m === "PUT") { await st.remove("class_subjects", { class_id: b.class_id }); for (const s of uniq(b.subject_ids || [])) await st.insert("class_subjects", { class_id: b.class_id, subject_id: s }); return J({ ok: true }); }
  if (a === "students" && m === "GET") {
    const [ss, sub, fees, par] = await Promise.all([st.find("students"), st.find("student_subjects"), st.find("fees", { term_id: term.id, paid: true }), st.find("users", { role: "parent" })]);
    return J(ss.map((s) => { const pr = par.find((q) => q.id === s.parent_id); return { ...s, subject_ids: sub.filter((q) => q.student_id === s.id).map((q) => q.subject_id), paid: !!fees.find((f) => f.student_id === s.id), parent: pr ? { id: pr.id, name: pr.name, phone: pr.phone } : null }; }));
  }
  if (a === "students" && x === "import" && m === "POST") {
    const classes = await st.find("classes"), out: any = { created: 0, errors: [] as string[], parents: [] as any[] };
    for (const [i, r] of (b.rows || []).entries()) {
      try {
        const c = classes.find((q) => q.name.toLowerCase() === String(r.class || "").trim().toLowerCase());
        if (!c) throw new Fail(`class "${r.class}" not found`);
        const g = String(r.gender || "").trim().toUpperCase()[0];
        const res = await addStudent(st, cx, { name: r.name, gender: g, class_id: c.id, parent: { name: r.parent_name, phone: r.parent_phone } });
        out.created++; if (res.parentCode) out.parents.push({ parent: res.parentName, code: res.parentCode });
      } catch (e: any) { out.errors.push(`Row ${i + 2}: ${e.message}`); }
    }
    return J(out);
  }
  if (a === "students" && m === "POST") return J(await addStudent(st, cx, b));
  if (a === "teachers" && m === "GET") {
    const [us, as, ft] = await Promise.all([st.find("users", { role: "teacher" }), st.find("teacher_assign"), st.find("form_teachers")]);
    return J(us.map((u) => { const mine = as.filter((q) => q.teacher_id === u.id); return { id: u.id, name: u.name, phone: u.phone, subject_ids: uniq(mine.map((q) => q.subject_id)), class_ids: uniq(mine.map((q) => q.class_id)), form_class_ids: ft.filter((f) => f.teacher_id === u.id).map((f) => f.class_id) }; }));
  }
  if (a === "teachers" && m === "POST") {
    const name = String(b.name || "").trim(); if (!name) throw new Fail("Teacher name is required");
    const r = await mkUser(st, cx, "teacher", name, String(b.phone || "")); await setAssign(st, r.u.id, b.subject_ids || [], b.class_ids || []);
    return J({ id: r.u.id, name, code: r.code });
  }
  if (a === "teachers" && x && m === "PUT") {
    if (b.name) await st.update("users", { id: x, role: "teacher" }, { name: String(b.name).trim() });
    await setAssign(st, x, b.subject_ids || [], b.class_ids || []); return J({ ok: true });
  }
  if (a === "form-teachers" && m === "PUT") { await st.remove("form_teachers", { class_id: b.class_id }); await st.insert("form_teachers", { class_id: b.class_id, teacher_id: b.teacher_id }); return J({ ok: true }); }
  if (a === "parents" && m === "GET") {
    const [ps, ss] = await Promise.all([st.find("users", { role: "parent" }), st.find("students")]);
    return J(ps.map((u) => ({ id: u.id, name: u.name, phone: u.phone, children: ss.filter((s) => s.parent_id === u.id).map((s) => ({ id: s.id, name: s.name, class_id: s.class_id })) })));
  }
  if (a === "users" && y === "code" && m === "POST") {
    const u = await st.one("users", { id: x });
    if (!u || u.role === "admin") throw new Fail("That code can't be changed here", 403);
    const code = newCode(u.role); await st.update("users", { id: x }, { code_hash: await hashCode(code, cx.pepper) }); return J({ code: pretty(code) });
  }
  if (a === "fees" && m === "PUT") {
    const w = { term_id: term.id, student_id: b.student_id };
    if (!(await st.update("fees", w, { paid: !!b.paid }))) await st.insert("fees", { ...w, paid: !!b.paid });
    return J({ ok: true });
  }
  if (a === "news" && m === "POST") { const title = String(b.title || "").trim(); if (!title) throw new Fail("A headline is required"); return J(await st.insert("news", { title, body: String(b.body || ""), at: Date.now() })); }
  if (a === "news" && x && m === "DELETE") { await st.remove("news", { id: x }); return J({ ok: true }); }
  throw new Fail("Not found", 404);
}
export async function handle(req: Request, cx: Ctx, st: Store): Promise<Response> {
  try {
    const p = new URL(req.url).pathname.replace(/^\/(?:\.netlify\/functions\/)?api\/?/, "").split("/").filter(Boolean), m = req.method;
    const b: any = m === "POST" || m === "PUT" ? await req.json().catch(() => ({})) : {};
    if (p[0] === "public" && m === "GET") { const c = await settings(st); return J({ school_name: c.school_name, logo: c.logo }); }
    if (p[0] === "login" && m === "POST") return await login(b.code, cx, st);
    if (p[0] === "logout" && m === "POST") return J({ ok: true }, 200, { "Set-Cookie": ck("", 0), ...(cx.preview ? { "x-session": "clear" } : {}) });
    const u = await who(req, cx, st);
    if (!u) throw new Fail("Not signed in", 401);
    if (p[0] === "me" && m === "GET") return J({ role: u.role, name: u.name });
    if (p[0] === "news" && m === "GET") return J((await st.find("news")).sort((q, w) => w.at - q.at));
    if (p[0] === "teacher") { if (u.role !== "teacher") throw new Fail("Not allowed", 403); return await teacher(p.slice(1), m, b, new URL(req.url).searchParams, u, st); }
    if (p[0] === "parent") { if (u.role !== "parent") throw new Fail("Not allowed", 403); return await parent(p.slice(1), m, new URL(req.url).searchParams, u, st); }
    if (p[0] === "admin") { if (u.role !== "admin") throw new Fail("Not allowed", 403); return await admin(p.slice(1), m, b, cx, st); }
    throw new Fail("Not found", 404);
  } catch (e: any) {
    if (e instanceof Fail) return J({ error: e.message }, e.s);
    console.error(e); return J({ error: "Server error. Please try again." }, 500);
  }
}
