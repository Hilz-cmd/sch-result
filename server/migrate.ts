// Versioned database upgrades. Runs automatically on start; every step is safe to repeat.
import { SCHEMA, V2 } from "./schema";
import { pgStore, type Row, type Store } from "./store";
export type Q = (text: string, params: any[]) => Promise<Row[]>;
const split = (s: string) => s.split(/;\s*\n/).map((x) => x.trim()).filter(Boolean);
const guess = (name: string) => { const m = /^\s*(JSS|JS|SS)\s*(\d)\s*([A-Za-z]*)\s*$/i.exec(name); if (!m) return null; const n = +m[2]; if (n < 1 || n > 3) return null; return { level: (/^ss$/i.test(m[1]) ? 3 : 0) + n, arm: m[3].toUpperCase() }; };
export const MIGRATIONS: { v: number; sql: string[]; js?: (st: Store) => Promise<void> }[] = [
  { v: 1, sql: split(SCHEMA) },
  { v: 2, sql: V2, js: async (st) => {
    for (const c of await st.find("classes", { level: 0 })) { const g = guess(c.name); if (g) await st.update("classes", { id: c.id }, g); }
    const t = await st.one("terms", { current: true }); if (!t) return;
    for (const s of await st.find("students", { active: true })) if (!(await st.one("enrolments", { term_id: t.id, student_id: s.id }))) await st.insert("enrolments", { term_id: t.id, student_id: s.id, class_id: s.class_id });
  } },
];
export async function migrate(q: Q) {
  const st = pgStore(q);
  const has = await q("select to_regclass('public.settings') as t", []);
  let ver = 0;
  if (has[0].t) { const r = await q("select value from settings where id = 'schema_version'", []); ver = r[0] ? Number(r[0].value) : 1; }
  for (const m of MIGRATIONS) {
    if (m.v <= ver) continue;
    for (const s of m.sql) await q(s, []);
    if (m.js) await m.js(st);
    if (!(await st.update("settings", { id: "schema_version" }, { value: String(m.v) }))) await st.insert("settings", { id: "schema_version", value: String(m.v) });
  }
  return st;
}
