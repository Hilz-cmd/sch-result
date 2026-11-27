import type { Store, Row } from "./store";
import { J, Fail, uniq, currentTerm, settings as getSettings } from "./util";
export const grade = (t: number) => (t >= 70 ? "A" : t >= 60 ? "B" : t >= 50 ? "C" : t >= 45 ? "D" : t >= 40 ? "E" : "F");
const n0 = (x: any) => (x === null || x === undefined ? 0 : Number(x));
const total = (r: Row) => n0(r.t1) + n0(r.t2) + n0(r.t3) + n0(r.exam);
const done = (r?: Row) => !!r && (!!r.absent || [r.t1, r.t2, r.t3, r.exam].every((x) => x !== null && x !== undefined));
const clamp = (v: any, max: number) => { if (v === null || v === undefined || v === "") return null; const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > max) throw new Fail(`Scores must be whole numbers from 0 to ${max}`); return n; };
const rank = (all: number[], v: number) => all.filter((x) => x > v).length + 1;
const parseTraits = (s: string) => { const a = String(s || "").split(",").map(Number); return a.length === 5 && a.every((x) => x >= 1 && x <= 5) ? a : null; };
const upsert = async (st: Store, t: string, w: Row, v: Row) => { if (!(await st.update(t, w, v))) await st.insert(t, { ...w, ...v }); };

async function students(st: Store, cid: string, sid?: string) {
  const ss = (await st.find("students", { class_id: cid, active: true })).sort((a, b) => a.name.localeCompare(b.name));
  if (!sid) return ss;
  const set = new Set((await st.find("student_subjects", { subject_id: sid })).map((o) => o.student_id));
  return ss.filter((s) => set.has(s.id));
}
async function assigned(st: Store, tid: string, cid: string, sid: string) {
  if (!(await st.one("teacher_assign", { teacher_id: tid, class_id: cid, subject_id: sid }))) throw new Fail("You are not assigned to that class and subject", 403);
}
export async function completeness(st: Store, termId: string) {
  const [classes, studs, ss, subs, ratings, assign, subjects, teachers] = await Promise.all([st.find("classes"), st.find("students", { active: true }), st.find("student_subjects"), st.find("submissions", { term_id: termId }), st.find("ratings", { term_id: termId }), st.find("teacher_assign"), st.find("subjects"), st.find("users", { role: "teacher" })]);
  return classes.sort((a, b) => a.sort - b.sort).map((c) => {
    const kids = studs.filter((s) => s.class_id === c.id), kidIds = kids.map((k) => k.id);
    const sids = uniq(ss.filter((x) => kidIds.includes(x.student_id)).map((x) => x.subject_id));
    const items = sids.map((sid) => { const sub = subs.find((x) => x.class_id === c.id && x.subject_id === sid); const tn = uniq(assign.filter((a) => a.class_id === c.id && a.subject_id === sid).map((a) => teachers.find((t) => t.id === a.teacher_id)?.name).filter(Boolean)); return { subject_id: sid, name: subjects.find((s) => s.id === sid)?.name || "?", submitted: !!sub?.submitted, requested: !!sub?.requested, teachers: tn.join(", ") || "no teacher assigned" }; });
    const rated = kids.filter((k) => { const r = ratings.find((x) => x.student_id === k.id); return r && parseTraits(r.traits); }).length;
    return { class_id: c.id, name: c.name, students: kids.length, items, rated, complete: kids.length > 0 && items.every((i) => i.submitted) && rated === kids.length };
  });
}
export async function teacher(p: string[], m: string, b: any, q: URLSearchParams, u: Row, st: Store) {
  const [a] = p; const term = await currentTerm(st);
  const cid = (b.class_id || q.get("class_id")) as string, sid = (b.subject_id || q.get("subject_id")) as string;
  if (a === "home" && m === "GET") {
    const [as, ft, classes, subjects, subs] = await Promise.all([st.find("teacher_assign", { teacher_id: u.id }), st.find("form_teachers", { teacher_id: u.id }), st.find("classes"), st.find("subjects"), st.find("submissions", { term_id: term.id })]);
    const cn = (id: string) => classes.find((c) => c.id === id)?.name || "?";
    return J({ term, pairs: as.map((x) => ({ class_id: x.class_id, subject_id: x.subject_id, class_name: cn(x.class_id), subject_name: subjects.find((s) => s.id === x.subject_id)?.name || "?", submitted: !!subs.find((s) => s.class_id === x.class_id && s.subject_id === x.subject_id && s.submitted) })).sort((x, y) => (x.class_name + x.subject_name).localeCompare(y.class_name + y.subject_name)), form_classes: ft.map((f) => ({ class_id: f.class_id, class_name: cn(f.class_id) })) });
  }
  if (a === "sheet") {
    await assigned(st, u.id, cid, sid);
    const sub = await st.one("submissions", { term_id: term.id, class_id: cid, subject_id: sid });
    if (m === "GET") {
      const stu = await students(st, cid, sid), sc = await st.find("scores", { term_id: term.id, subject_id: sid });
      return J({ locked: !!sub?.submitted, requested: !!sub?.requested, rows: stu.map((s) => { const r = sc.find((x) => x.student_id === s.id); return { student_id: s.id, name: s.name, adm_no: s.adm_no, t1: r?.t1 ?? null, t2: r?.t2 ?? null, t3: r?.t3 ?? null, exam: r?.exam ?? null, absent: !!r?.absent }; }) });
    }
    if (m === "PUT") {
      if (sub?.submitted) throw new Fail("These scores are submitted and locked. Ask the admin to unlock them.", 409);
      const stu = await students(st, cid, sid), ids = stu.map((s) => s.id);
      for (const r of b.rows || []) {
        if (!ids.includes(r.student_id)) continue;
        const v: Row = { t1: clamp(r.t1, 10), t2: clamp(r.t2, 10), t3: clamp(r.t3, 10), exam: clamp(r.exam, 70), absent: !!r.absent };
        if (v.absent) { v.t1 = v.t2 = v.t3 = v.exam = null; }
        await upsert(st, "scores", { term_id: term.id, student_id: r.student_id, subject_id: sid }, v);
      }
      if (b.submit) {
        const all = await st.find("scores", { term_id: term.id, subject_id: sid, student_id: ids });
        const missing = stu.filter((s) => !done(all.find((x) => x.student_id === s.id))).length;
        if (missing) throw new Fail(`${missing} student${missing > 1 ? "s still have" : " still has"} missing scores. Fill them in or mark them absent.`);
        await upsert(st, "submissions", { term_id: term.id, class_id: cid, subject_id: sid }, { submitted: true, requested: false });
      }
      return J({ ok: true, submitted: !!b.submit });
    }
  }
  if (a === "request-unlock" && m === "POST") {
    await assigned(st, u.id, cid, sid);
    await st.update("submissions", { term_id: term.id, class_id: cid, subject_id: sid, submitted: true }, { requested: true }); return J({ ok: true });
  }
  if (a === "form") {
    if (!(await st.one("form_teachers", { class_id: cid, teacher_id: u.id }))) throw new Fail("You are not the form teacher of that class", 403);
    if (m === "GET") {
      const [stu, rs] = await Promise.all([students(st, cid), st.find("ratings", { term_id: term.id })]);
      return J(stu.map((s) => { const r = rs.find((x) => x.student_id === s.id); return { student_id: s.id, name: s.name, traits: r ? parseTraits(r.traits) : null, comment: r?.comment || "" }; }));
    }
    if (m === "PUT") {
      const ids = (await students(st, cid)).map((s) => s.id);
      for (const r of b.rows || []) {
        if (!ids.includes(r.student_id)) continue;
        const t = r.traits; if (!Array.isArray(t) || t.length !== 5 || !t.every((x: any) => Number.isInteger(x) && x >= 1 && x <= 5)) throw new Fail("Give every behaviour and skill a rating from 1 to 5 stars");
        await upsert(st, "ratings", { term_id: term.id, student_id: r.student_id }, { traits: t.join(","), comment: String(r.comment || "").slice(0, 500) });
      }
      return J({ ok: true });
    }
  }
  throw new Fail("Not found", 404);
}
export async function parent(p: string[], m: string, q: URLSearchParams, u: Row, st: Store) {
  const [a] = p; const cur = await currentTerm(st);
  if (a === "children" && m === "GET") {
    const [kids, classes] = await Promise.all([st.find("students", { parent_id: u.id }), st.find("classes")]);
    return J(kids.filter((k) => k.status !== "archived").map((k) => ({ id: k.id, name: k.name, gender: k.gender, graduated: k.status === "graduated", class_name: k.status === "graduated" ? "Graduated" : classes.find((c) => c.id === k.class_id)?.name || "?" })));
  }
  if (a === "terms" && m === "GET") return J((await st.find("terms")).sort((x, y) => y.seq - x.seq).map((t) => ({ id: t.id, label: t.label, current: !!t.current })));
  if (a === "result" && m === "GET") {
    const s = await st.one("students", { id: q.get("student_id") });
    if (!s || s.parent_id !== u.id || s.status === "archived") throw new Fail("That child isn't linked to your account", 403);
    const term = await st.one("terms", { id: q.get("term_id") || cur.id }); if (!term) throw new Fail("Term not found", 404);
    const isCur = term.id === cur.id;
    if (isCur) {
      if (s.status === "graduated") return J({ status: "graduated" });
      const f = await st.one("fees", { term_id: term.id, student_id: s.id }); if (!f?.paid) return J({ status: "hold" });
    }
    const scores = await st.find("scores", { term_id: term.id });
    let classId = s.class_id, kidIds: string[], offered: (k: string) => string[];
    if (isCur) {
      const comp = (await completeness(st, term.id)).find((c) => c.class_id === s.class_id);
      if (!comp?.complete) return J({ status: "incomplete" });
      kidIds = (await students(st, s.class_id)).map((k) => k.id);
      const off = await st.find("student_subjects"); offered = (k) => off.filter((o) => o.student_id === k).map((o) => o.subject_id);
    } else {
      const enr = await st.one("enrolments", { term_id: term.id, student_id: s.id }); if (!enr) return J({ status: "incomplete" });
      classId = enr.class_id; kidIds = (await st.find("enrolments", { term_id: term.id, class_id: classId })).map((e) => e.student_id);
      offered = (k) => uniq(scores.filter((x) => x.student_id === k).map((x) => x.subject_id));
    }
    if (!offered(s.id).length) return J({ status: "incomplete" });
    const [subjects, ratings, set, ft, classes] = await Promise.all([st.find("subjects"), st.find("ratings", { term_id: term.id, student_id: s.id }), getSettings(st), isCur ? st.find("form_teachers", { class_id: classId }) : Promise.resolve([] as Row[]), st.find("classes")]);
    const subjRows = offered(s.id).map((sid) => {
      const peers = scores.filter((x) => x.subject_id === sid && kidIds.includes(x.student_id) && offered(x.student_id).includes(sid) && !x.absent && done(x)).map(total);
      const r = scores.find((x) => x.subject_id === sid && x.student_id === s.id); const abs = !r || !!r.absent;
      const t = r ? total(r) : 0;
      return { name: subjects.find((x) => x.id === sid)?.name || "?", t1: r?.t1 ?? null, t2: r?.t2 ?? null, t3: r?.t3 ?? null, ca: n0(r?.t1) + n0(r?.t2) + n0(r?.t3), exam: r?.exam ?? null, total: abs ? null : t, grade: abs ? "—" : grade(t), pos: abs ? null : rank(peers, t), absent: abs, class_avg: peers.length ? Math.round((peers.reduce((x, y) => x + y, 0) / peers.length) * 10) / 10 : null, highest: peers.length ? Math.max(...peers) : null };
    }).sort((x, y) => x.name.localeCompare(y.name));
    const avgOf = (k: string) => { const t = offered(k).map((sid) => scores.find((x) => x.subject_id === sid && x.student_id === k)).filter((r) => r && !r.absent && done(r)).map((r) => total(r!)); return t.length ? t.reduce((x, y) => x + y, 0) / t.length : 0; };
    const mineAvg = avgOf(s.id), counted = subjRows.filter((r) => !r.absent);
    return J({ status: "ok", card: { school: set.school_name, logo: set.logo, principal: set.principal || "The Principal", resumption: set.resumption, term: term.label, student: { name: s.name, adm_no: s.adm_no, gender: s.gender, class_name: classes.find((c) => c.id === classId)?.name }, class_size: kidIds.length, subjects: subjRows, grand_total: counted.reduce((x, r) => x + (r.total || 0), 0), max_total: counted.length * 100, average: Math.round(mineAvg * 10) / 10, position: rank(kidIds.map(avgOf), mineAvg), traits: parseTraits(ratings[0]?.traits) || [], comment: ratings[0]?.comment || "", form_teacher: (await st.one("users", { id: ft[0]?.teacher_id }))?.name || "" } });
  }
  throw new Fail("Not found", 404);
}
