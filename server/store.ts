export type Row = Record<string, any>;
export interface Store {
  find(t: string, w?: Row): Promise<Row[]>;
  one(t: string, w: Row): Promise<Row | undefined>;
  insert(t: string, r: Row): Promise<Row>;
  insertMany(t: string, rows: Row[]): Promise<void>;
  update(t: string, w: Row, patch: Row): Promise<number>;
  remove(t: string, w: Row): Promise<number>;
}
const id = () => crypto.randomUUID();
const ok = (r: Row, w: Row) => Object.entries(w).every(([k, v]) => (Array.isArray(v) ? v.includes(r[k]) : v === null ? r[k] == null : r[k] === v));

export function memStore(): Store {
  const T: Record<string, Row[]> = {};
  const t = (n: string) => (T[n] ||= []);
  const st: Store = {
    async find(n, w = {}) { return t(n).filter((r) => ok(r, w)).map((r) => ({ ...r })); },
    async one(n, w) { return (await st.find(n, w))[0]; },
    async insert(n, r) { const x = { id: id(), ...r }; t(n).push(x); return { ...x }; },
    async insertMany(n, rows) { for (const r of rows) await st.insert(n, r); },
    async update(n, w, p) { let c = 0; for (const r of t(n)) if (ok(r, w)) { Object.assign(r, p); c++; } return c; },
    async remove(n, w) { const keep = t(n).filter((r) => !ok(r, w)); const c = t(n).length - keep.length; T[n] = keep; return c; },
  };
  return st;
}

const TABLES: Record<string, string[]> = {
  users: ["id", "role", "name", "phone", "code_hash", "active"], classes: ["id", "name", "sort", "level", "arm", "stream", "active"], subjects: ["id", "name", "active"], enrolments: ["id", "term_id", "student_id", "class_id"],
  class_subjects: ["id", "class_id", "subject_id"], students: ["id", "adm_no", "name", "gender", "class_id", "parent_id", "active", "status"],
  student_subjects: ["id", "student_id", "subject_id"], teacher_assign: ["id", "teacher_id", "class_id", "subject_id"],
  form_teachers: ["id", "class_id", "teacher_id"], terms: ["id", "label", "current", "seq"],
  scores: ["id", "term_id", "student_id", "subject_id", "t1", "t2", "t3", "exam", "absent"],
  submissions: ["id", "term_id", "class_id", "subject_id", "submitted", "requested"],
  ratings: ["id", "term_id", "student_id", "traits", "comment"], fees: ["id", "term_id", "student_id", "paid"],
  news: ["id", "title", "body", "at"], login_attempts: ["id", "ip", "at"], settings: ["id", "value"],
};
const chk = (t: string, cols: string[]) => { if (!TABLES[t]) throw new Error("bad table " + t); for (const c of cols) if (!TABLES[t].includes(c)) throw new Error("bad column " + c); };

export function pgStore(q: (text: string, params: any[]) => Promise<Row[]>): Store {
  const where = (w: Row, p: any[]) => {
    const k = Object.keys(w);
    return k.length ? " where " + k.map((c) => { const v = w[c]; if (v === null) return `${c} is null`; p.push(v); return Array.isArray(v) ? `${c} = any($${p.length})` : `${c} = $${p.length}`; }).join(" and ") : "";
  };
  return {
    async find(t, w = {}) { chk(t, Object.keys(w)); const p: any[] = []; return q(`select * from ${t}${where(w, p)}`, p); },
    async one(t, w) { chk(t, Object.keys(w)); const p: any[] = []; return (await q(`select * from ${t}${where(w, p)} limit 1`, p))[0]; },
    async insert(t, r) { const x = { id: id(), ...r }; const k = Object.keys(x); chk(t, k); return (await q(`insert into ${t} (${k.join(",")}) values (${k.map((_, i) => "$" + (i + 1)).join(",")}) returning *`, k.map((c) => x[c])))[0]; },
    async insertMany(t, rows) {
      if (!rows.length) return;
      const full = rows.map((r) => ({ id: id(), ...r })), k = Object.keys(full[0]); chk(t, k);
      for (let i = 0; i < full.length; i += 200) { const p: any[] = []; const vals = full.slice(i, i + 200).map((r) => "(" + k.map((c) => { p.push(r[c]); return "$" + p.length; }).join(",") + ")").join(","); await q(`insert into ${t} (${k.join(",")}) values ${vals}`, p); }
    },
    async update(t, w, patch) { const pk = Object.keys(patch); chk(t, [...pk, ...Object.keys(w)]); const p: any[] = []; const set = pk.map((c) => { p.push(patch[c]); return `${c} = $${p.length}`; }).join(", "); return (await q(`update ${t} set ${set}${where(w, p)} returning id`, p)).length; },
    async remove(t, w) { chk(t, Object.keys(w)); const p: any[] = []; return (await q(`delete from ${t}${where(w, p)} returning id`, p)).length; },
  };
}
