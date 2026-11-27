// Admin management: classes, subjects, students, parents, teachers, school settings, promotion.
import type { Store, Row } from "./store";
import { J, Fail, uniq, startTerm, settings } from "./util";
const trim = (v: any, n = 80) => String(v ?? "").trim().slice(0, n);
const levels = (s: any) => String(s.level_names).split(",").map((x: string) => x.trim()).filter(Boolean);
const PLACEMENT_FROM = 3;
const upsertSetting = async (st: Store, id: string, value: string) => { if (!(await st.update("settings", { id }, { value }))) await st.insert("settings", { id, value }); };
const RULES: Record<string, (v: string) => string> = {
  school_name: (v) => { const t = trim(v); if (!t) throw new Fail("The school needs a name"); return t; },
  school_code: (v) => trim(v, 6).toUpperCase().replace(/[^A-Z0-9]/g, ""),
  principal: (v) => trim(v), resumption: (v) => trim(v),
  level_names: (v) => { const l = v.split(",").map((x) => x.trim()).filter(Boolean); if (l.length < 2 || l.length > 8) throw new Fail("Give between 2 and 8 level names, separated by commas"); return l.join(","); },
  logo: (v) => { if (v === "") return ""; if (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(v) || v.length > 400000) throw new Fail("That logo is too large or is not an image"); return v; },
};
export async function manage(p: string[], m: string, b: any, st: Store, term: Row): Promise<Response | null> {
  const [a, x, y] = p;
  if (a === "meta" && m === "GET") {
    const [allClasses, allSubjects, cs, s] = await Promise.all([st.find("classes"), st.find("subjects"), st.find("class_subjects"), settings(st)]);
    return J({ classes: allClasses.filter((c) => c.active).sort((q, w) => q.level - w.level || q.arm.localeCompare(w.arm) || q.sort - w.sort), class_names: Object.fromEntries(allClasses.map((c) => [c.id, c.name])), subjects: allSubjects.filter((q) => q.active).sort((q, w) => q.name.localeCompare(w.name)), classSubjects: cs, term, levels: levels(s), school: { name: s.school_name } });
  }
  if (a === "classes" && (m === "POST" || (m === "PUT" && x))) {
    const lv = levels(await settings(st)), level = Number(b.level), arm = trim(b.arm, 3).toUpperCase();
    if (!Number.isInteger(level) || level < 1 || level > lv.length) throw new Fail("Choose a level");
    if (!arm) throw new Fail("Give the class an arm, for example A or B");
    const name = lv[level - 1] + arm, stream = level > PLACEMENT_FROM ? trim(b.stream, 20) : "";
    const dup = await st.one("classes", { name });
    if (m === "POST") {
      if (dup && dup.active) throw new Fail("That class already exists");
      if (dup) { await st.update("classes", { id: dup.id }, { level, arm, stream, active: true }); return J({ ...dup, active: true }); }
      return J(await st.insert("classes", { name, sort: (await st.find("classes")).length, level, arm, stream, active: true }));
    }
    if (dup && dup.id !== x) throw new Fail("That class already exists");
    await st.update("classes", { id: x }, { name, level, arm, stream }); return J({ ok: true });
  }
  if (a === "classes" && x && m === "DELETE") {
    const n = (await st.find("students", { class_id: x, active: true })).length;
    if (n) throw new Fail(`Move or remove the ${n} student${n > 1 ? "s" : ""} in this class first`);
    const hist = (await st.find("enrolments", { class_id: x })).length + (await st.find("submissions", { class_id: x })).length;
    for (const t of ["class_subjects", "teacher_assign", "form_teachers"]) await st.remove(t, { class_id: x });
    if (hist) { await st.update("classes", { id: x }, { active: false }); return J({ archived: true }); }
    await st.remove("classes", { id: x }); return J({ deleted: true });
  }
  if (a === "subjects" && m === "POST") {
    const name = trim(b.name); if (!name) throw new Fail("Subject name is required");
    const dup = await st.one("subjects", { name });
    if (dup && dup.active) throw new Fail("That subject already exists");
    if (dup) { await st.update("subjects", { id: dup.id }, { active: true }); return J({ ...dup, active: true }); }
    return J(await st.insert("subjects", { name, active: true }));
  }
  if (a === "subjects" && x && m === "PUT") {
    const name = trim(b.name); if (!name) throw new Fail("Subject name is required");
    const dup = await st.one("subjects", { name }); if (dup && dup.id !== x) throw new Fail("That subject already exists");
    await st.update("subjects", { id: x }, { name }); return J({ ok: true });
  }
  if (a === "subjects" && x && m === "DELETE") {
    const used = (await st.find("scores", { subject_id: x })).length;
    for (const t of ["class_subjects", "student_subjects", "teacher_assign"]) await st.remove(t, { subject_id: x });
    if (used) { await st.update("subjects", { id: x }, { active: false }); return J({ archived: true }); }
    await st.remove("subjects", { id: x }); return J({ deleted: true });
  }
  if (a === "students" && x && y === "restore" && m === "POST") {
    const s = await st.one("students", { id: x }); if (!s) throw new Fail("Student not found", 404);
    if (!(await st.one("classes", { id: s.class_id, active: true }))) throw new Fail("Their class no longer exists. Edit the student to choose a new class first.");
    await st.update("students", { id: x }, { status: "active", active: true });
    if (!(await st.one("enrolments", { term_id: term.id, student_id: x }))) await st.insert("enrolments", { term_id: term.id, student_id: x, class_id: s.class_id });
    return J({ ok: true });
  }
  if (a === "students" && x && m === "PUT") {
    const patch: Row = {};
    if (b.name) patch.name = trim(b.name); if (b.gender && ["M", "F"].includes(b.gender)) patch.gender = b.gender;
    if (b.class_id) { if (!(await st.one("classes", { id: b.class_id, active: true }))) throw new Fail("Choose a class"); patch.class_id = b.class_id; }
    if (b.parent_id) { if (!(await st.one("users", { id: b.parent_id, role: "parent" }))) throw new Fail("Parent not found"); patch.parent_id = b.parent_id; }
    if (Object.keys(patch).length) await st.update("students", { id: x }, patch);
    if (patch.class_id && !(await st.update("enrolments", { term_id: term.id, student_id: x }, { class_id: patch.class_id }))) await st.insert("enrolments", { term_id: term.id, student_id: x, class_id: patch.class_id });
    if (Array.isArray(b.subject_ids)) { await st.remove("student_subjects", { student_id: x }); await st.insertMany("student_subjects", uniq(b.subject_ids).map((s: string) => ({ student_id: x, subject_id: s }))); }
    return J({ ok: true });
  }
  if (a === "students" && x && m === "DELETE") {
    const has = (await st.find("scores", { student_id: x })).length + (await st.find("ratings", { student_id: x })).length;
    if (has) { await st.update("students", { id: x }, { status: "archived", active: false }); return J({ archived: true }); }
    for (const t of ["student_subjects", "enrolments", "fees"]) await st.remove(t, { student_id: x });
    await st.remove("students", { id: x }); return J({ deleted: true });
  }
  if (a === "parents" && x && m === "PUT") { const patch: Row = {}; if (b.name) patch.name = trim(b.name); if (typeof b.phone === "string") patch.phone = trim(b.phone, 30); await st.update("users", { id: x, role: "parent" }, patch); return J({ ok: true }); }
  if (a === "parents" && x && m === "DELETE") {
    if ((await st.find("students", { parent_id: x })).length) throw new Fail("Remove or move this parent's children first");
    await st.remove("users", { id: x, role: "parent" }); return J({ deleted: true });
  }
  if (a === "teachers" && x && m === "DELETE") {
    for (const t of ["teacher_assign", "form_teachers"]) await st.remove(t, { teacher_id: x });
    await st.remove("users", { id: x, role: "teacher" }); return J({ deleted: true });
  }
  if (a === "settings" && m === "GET") return J(await settings(st));
  if (a === "settings" && m === "PUT") {
    for (const k of Object.keys(RULES)) if (typeof b[k] === "string") await upsertSetting(st, k, RULES[k](b[k]));
    return J({ ok: true });
  }
  if (a === "terms" && m === "POST") { const label = trim(b.label); if (!label) throw new Fail("Give the new term a name, e.g. 3rd Term 2025/2026"); return J(await startTerm(st, label)); }
  if (a === "promotion" && m === "GET") {
    const [classes, studs, s] = await Promise.all([st.find("classes", { active: true }), st.find("students", { active: true }), settings(st)]);
    return J({ levels: levels(s), term, classes: classes.map((c) => ({ id: c.id, name: c.name, level: c.level, arm: c.arm, stream: c.stream })), students: studs.map((q) => ({ id: q.id, name: q.name, class_id: q.class_id })) });
  }
  if (a === "promotion" && m === "POST") {
    const label = trim(b.label); if (!label) throw new Fail("Give the new term a name, e.g. 1st Term 2026/2027");
    const lv = levels(await settings(st));
    const [classes, studs, cs, ss] = await Promise.all([st.find("classes", { active: true }), st.find("students", { active: true }), st.find("class_subjects"), st.find("student_subjects")]);
    const to = new Map<string, string>((b.moves || []).map((q: any) => [q.student_id, q.to]));
    const plan: { s: Row; d?: Row; from: Row; grad?: boolean }[] = [];
    for (const s of studs) {
      const t = to.get(s.id); if (!t) throw new Fail(`Choose a destination for ${s.name}`);
      const from = classes.find((c) => c.id === s.class_id);
      if (!from || !from.level) throw new Fail(`Set the level of ${from?.name || "the class"} for ${s.name} first (Classes & subjects, Edit)`);
      if (t === "stay") continue;
      if (t === "graduate") { if (from.level !== lv.length) throw new Fail(`${s.name} can only graduate from the last level`); plan.push({ s, from, grad: true }); continue; }
      const d = classes.find((c) => c.id === t); if (!d) throw new Fail("Destination class not found");
      if (d.level !== from.level + 1) throw new Fail(`${s.name} can only move up one level`);
      plan.push({ s, d, from });
    }
    const grads = plan.filter((q) => q.grad).map((q) => q.s.id);
    if (grads.length) await st.update("students", { id: grads }, { status: "graduated", active: false });
    const byDest = new Map<string, string[]>(), rows: Row[] = [], ids: string[] = [];
    for (const q of plan) {
      if (q.grad) continue;
      byDest.set(q.d!.id, [...(byDest.get(q.d!.id) || []), q.s.id]);
      const comp = cs.filter((c) => c.class_id === q.d!.id).map((c) => c.subject_id);
      const cur = ss.filter((o) => o.student_id === q.s.id).map((o) => o.subject_id);
      for (const sid of uniq(q.from.level === PLACEMENT_FROM ? comp : [...cur, ...comp])) rows.push({ student_id: q.s.id, subject_id: sid });
      ids.push(q.s.id);
    }
    for (const [cid, sids] of byDest) await st.update("students", { id: sids }, { class_id: cid });
    if (ids.length) { await st.remove("student_subjects", { student_id: ids }); await st.insertMany("student_subjects", rows); }
    const t = await startTerm(st, label);
    return J({ term: t, moved: ids.length, graduated: grads.length, stayed: studs.length - plan.length });
  }
  return null;
}
