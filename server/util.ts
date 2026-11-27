import type { Store } from "./store";
export const J = (d: any, s = 200, h: any = {}) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...h } });
export class Fail extends Error { s: number; constructor(m: string, s = 400) { super(m); this.s = s; } }
export const uniq = (a: any[]) => [...new Set(a)];
export async function currentTerm(st: Store) {
  let t = await st.one("terms", { current: true });
  if (!t) { const y = new Date().getFullYear(); t = await st.insert("terms", { label: `1st Term ${y}/${y + 1}`, current: true, seq: Date.now() }); }
  return t;
}

export const DEFAULTS: Record<string, string> = { school_name: "My School", school_code: "", principal: "", resumption: "", logo: "", level_names: "JSS 1,JSS 2,JSS 3,SS 1,SS 2,SS 3" };
export async function settings(st: Store) {
  const o: Record<string, string> = { ...DEFAULTS };
  for (const x of await st.find("settings")) if (x.id in DEFAULTS) o[x.id] = x.value;
  return o;
}
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "SCH";
export async function startTerm(st: Store, label: string) {
  await st.update("terms", { current: true }, { current: false });
  const t = await st.insert("terms", { label, current: true, seq: Date.now() });
  await st.insertMany("enrolments", (await st.find("students", { active: true })).map((s) => ({ term_id: t.id, student_id: s.id, class_id: s.class_id })));
  return t;
}
