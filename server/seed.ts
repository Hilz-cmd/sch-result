// Demo data for the live preview and tests. Never used on the real site.
// @ts-ignore plain JS shared module
import { hashCode, newCode, pretty } from "../shared/codes.js";
import type { Store } from "./store";
import { addStudent, type Ctx } from "./api";
export async function seed(st: Store, cx: Ctx) {
  const codes: any = {};
  const mk = async (role: string, name: string, phone = "") => { const c = newCode(role); const u = await st.insert("users", { role, name, phone, code_hash: await hashCode(c, cx.pepper), active: true }); codes[role] ||= pretty(c); return u; };
  await mk("admin", "Administrator");
  for (const [k, v] of [["school_name", "Crestfield College"], ["school_code", "CC"], ["principal", "Dr. Ngozi Eze"], ["resumption", "Monday 5 January"]]) await st.insert("settings", { id: k, value: v });
  const cls: any[] = [];
  for (const [i, [n, level, arm, stream]] of ([["JSS 1A", 1, "A", ""], ["JSS 2A", 2, "A", ""], ["JSS 3A", 3, "A", ""], ["JSS 3B", 3, "B", ""], ["SS 1A", 4, "A", "Science"], ["SS 1B", 4, "B", "Arts"]] as any[]).entries()) cls.push(await st.insert("classes", { name: n, sort: i, level, arm, stream, active: true }));
  const subs: any[] = []; for (const n of ["Mathematics", "English", "Basic Science", "Civic Education", "Social Studies", "Computer Studies", "Agricultural Science"]) subs.push(await st.insert("subjects", { name: n, active: true }));
  for (const c of cls) for (const s of subs.slice(0, 4)) await st.insert("class_subjects", { class_id: c.id, subject_id: s.id });
  const old = await st.insert("terms", { label: "1st Term 2025/2026", current: false, seq: 1 });
  const cur = await st.insert("terms", { label: "2nd Term 2025/2026", current: true, seq: 2 });
  const t = await mk("teacher", "Mr. Okafor", "08030000001");
  for (const c of cls.slice(2, 4)) await st.insert("teacher_assign", { teacher_id: t.id, class_id: c.id, subject_id: subs[0].id });
  await st.insert("form_teachers", { class_id: cls[3].id, teacher_id: t.id });
  const kids: [string, string, any, string, string][] = [["Adaeze Okonkwo", "F", cls[2], "Mrs. Okonkwo", "08035550001"], ["Tobi Balogun", "M", cls[2], "Mrs. Balogun", "08035550002"], ["Ngozi Ibe", "F", cls[3], "Mrs. Okonkwo", "08035550001"], ["Chiamaka Eze", "F", cls[3], "Mr. Eze", "08035550003"], ["Ibrahim Musa", "M", cls[3], "Mr. Musa", "08035550004"]];
  const made: any[] = [];
  for (const [name, gender, c, pn, ph] of kids) { const r = await addStudent(st, cx, { name, gender, class_id: c.id, parent: { name: pn, phone: ph } }); if (r.parentCode && !codes.parent) codes.parent = r.parentCode; made.push(r.student); }
  for (const s of made) { await st.insert("enrolments", { term_id: old.id, student_id: s.id, class_id: s.class_id }); await st.insert("fees", { term_id: old.id, student_id: s.id, paid: true }); await st.insert("fees", { term_id: cur.id, student_id: s.id, paid: s.name !== "Tobi Balogun" }); }
  const sc = (i: number, k: number) => [5 + ((i + k) % 5), 4 + ((i * 2 + k) % 6), 5 + ((i + k * 2) % 5), 38 + ((i * 7 + k * 5) % 30)];
  for (const [term, isCur] of [[old, false], [cur, true]] as const) {
    for (const c of cls.slice(2, 4)) {
      const mine = made.filter((s) => s.class_id === c.id);
      for (const [k, sub] of subs.slice(0, 4).entries()) {
        const skip = isCur && c.id === cls[3].id && k === 0;
        if (!skip) { for (const s of mine) { const v = sc(made.indexOf(s) + (isCur ? 0 : 3), k); await st.insert("scores", { term_id: term.id, student_id: s.id, subject_id: sub.id, t1: v[0], t2: v[1], t3: v[2], exam: v[3], absent: false }); } }
        await st.insert("submissions", { term_id: term.id, class_id: c.id, subject_id: sub.id, submitted: !skip, requested: false });
      }
      if (!isCur || c.id === cls[2].id) for (const s of mine) await st.insert("ratings", { term_id: term.id, student_id: s.id, traits: [4, 5, 4, 5, 3].map((x, i) => Math.min(5, x + ((made.indexOf(s) + i) % 2))).join(","), comment: s.name.split(" ")[0] + " has had a steady term. Keep up the good work." });
    }
  }
  await st.insert("news", { title: "Second term results are out", body: "Open the Results tab. A result shows once every score is in and fees are cleared.", at: Date.now() });
  return codes;
}
