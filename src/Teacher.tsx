import { useEffect, useRef, useState } from "react";
import { api, Select, Modal, H, Err, lab, box } from "./ui";
const TRAITS = ["Punctuality", "Neatness", "Honesty", "Teamwork", "Sports"];
export const grade = (t: number) => (t >= 70 ? "A" : t >= 60 ? "B" : t >= 50 ? "C" : t >= 45 ? "D" : t >= 40 ? "E" : "F");
export const gc: any = { A: "#1F8A5B", B: "#2D6FB7", C: "var(--ink)", D: "#B7791F", E: "#C2571A", F: "#D6453D" };
export function Stars({ n, on }: { n: number; on?: (v: number) => void }) {
  return <span className="inline-flex" aria-label={`${n} of 5 stars`}>{[1, 2, 3, 4, 5].map((k) => <button key={k} type="button" disabled={!on} onClick={() => on && on(k)} aria-label={`${k} stars`} style={{ color: k <= n ? "#E3A008" : "#C3CEDF", fontSize: "1.25rem", cursor: on ? "pointer" : "default", background: "none", padding: "0 1px" }}>★</button>)}</span>;
}
const parseCsv = (t: string) => { const L = t.split(/\r?\n/).filter((x) => x.trim()); const h = L[0].split(",").map((x) => x.trim().toLowerCase()); return L.slice(1).map((l) => { const c = l.split(",").map((x) => x.trim()); const o: any = {}; h.forEach((k, i) => (o[k] = c[i] || "")); return o; }); };

export default function Teacher() {
  const [home, setHome] = useState<any>(null); const [tab, setTab] = useState("scores"); const [err, setErr] = useState("");
  const load = () => api("teacher/home").then(setHome).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  if (!home) return <div style={lab}>{err || "Loading…"}</div>;
  return (<div className="max-w-4xl"><H t="Teacher" s={home.term.label} />
    {home.form_classes.length > 0 && <div className="flex gap-2 mb-4 noprint">{[["scores", "Score entry"], ["form", "Form class"]].map(([k, l]) => <button key={k} className="btn" style={{ background: tab === k ? "var(--hl)" : "var(--surf)" }} onClick={() => setTab(k)}>{l}</button>)}</div>}
    {tab === "scores" ? <Scores home={home} reload={load} /> : <Form home={home} />}</div>);
}
function Scores({ home, reload }: any) {
  const pairs = home.pairs; const [key, setKey] = useState(pairs[0] ? pairs[0].class_id + "|" + pairs[0].subject_id : "");
  const [sheet, setSheet] = useState<any>(null); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [ask, setAsk] = useState(false); const file = useRef<any>(null);
  const [cid, sid] = key.split("|"); const cur = pairs.find((p: any) => p.class_id === cid && p.subject_id === sid);
  const fetchSheet = () => { if (!key) return; setSheet(null); setMsg(""); setErr(""); api(`teacher/sheet?class_id=${cid}&subject_id=${sid}`).then(setSheet).catch((e) => setErr(e.message)); };
  useEffect(fetchSheet, [key]);
  if (!pairs.length) return <p style={lab}>You have no classes yet. The admin will assign your subjects and classes.</p>;
  const set = (i: number, k: string, v: any) => { setMsg(""); setSheet({ ...sheet, rows: sheet.rows.map((r: any, j: number) => (j === i ? { ...r, [k]: v } : r)) }); };
  const num = (i: number, k: string, max: number, v: string) => { const c = v.replace(/\D/g, ""); set(i, k, c === "" ? null : Math.min(max, Number(c))); };
  const save = async (submit = false) => { setErr(""); try { await api("teacher/sheet", "PUT", { class_id: cid, subject_id: sid, rows: sheet.rows, submit }); setAsk(false); if (submit) { reload(); fetchSheet(); } else setMsg("Saved."); } catch (e: any) { setAsk(false); setErr(e.message); } };
  const upload = async (e: any) => { const f = e.target.files?.[0]; if (!f) return; const rows = parseCsv(await f.text()); let n = 0; const next = sheet.rows.map((r: any) => { const m = rows.find((x: any) => (x.adm_no || "").toLowerCase() === r.adm_no.toLowerCase() || (x.name || "").toLowerCase() === r.name.toLowerCase()); if (!m) return r; n++; const g = (k: string, max: number) => (m[k] === "" || m[k] === undefined ? null : Math.min(max, Number(m[k]) || 0)); return { ...r, t1: g("t1", 10), t2: g("t2", 10), t3: g("t3", 10), exam: g("exam", 70), absent: false }; }); setSheet({ ...sheet, rows: next }); setMsg(`Filled ${n} of ${sheet.rows.length} students from the file. Check them, then press Save.`); e.target.value = ""; };
  const complete = sheet ? sheet.rows.filter((r: any) => r.absent || [r.t1, r.t2, r.t3, r.exam].every((x) => x !== null)).length : 0;
  return (<>
    <div className="flex flex-wrap gap-2 mb-4 items-center"><Select label="Subject and class" w="16rem" value={key} onChange={setKey} opts={pairs.map((p: any) => ({ v: p.class_id + "|" + p.subject_id, l: `${p.subject_name} · ${p.class_name}${p.submitted ? " ✓" : ""}` }))} />
      {sheet && !sheet.locked && <><button className="btn" onClick={() => file.current.click()}>Upload CSV</button><input ref={file} type="file" accept=".csv,text/csv" hidden onChange={upload} /></>}
      {sheet && <span className="text-sm sm:ml-auto" style={lab}>{complete} of {sheet.rows.length} complete</span>}</div>
    {!sheet ? <div style={lab}>{err || "Loading…"}</div> : <>
      <div className="tscroll"><table className="w-full bg-white/80"><thead><tr><th>Student</th><th>Test 1</th><th>Test 2</th><th>Test 3</th><th>Exam</th><th>Total</th><th>Grade</th><th>Abs.</th></tr></thead><tbody>
        {sheet.rows.map((r: any, i: number) => { const full = [r.t1, r.t2, r.t3, r.exam].every((x) => x !== null); const t = (r.t1 || 0) + (r.t2 || 0) + (r.t3 || 0) + (r.exam || 0);
          return <tr key={r.student_id}><td className="font-semibold">{r.name}</td>
            {(["t1", "t2", "t3", "exam"] as const).map((k) => <td key={k}><input className="cell" inputMode="numeric" disabled={sheet.locked || r.absent} aria-label={`${r.name} ${k}`} value={r[k] ?? ""} onChange={(e) => num(i, k, k === "exam" ? 70 : 10, e.target.value)} /></td>)}
            <td className="font-bold">{r.absent ? "ABS" : full ? t : "—"}</td><td className="font-extrabold text-lg" style={{ color: full && !r.absent ? gc[grade(t)] : "var(--mute)" }}>{r.absent || !full ? "—" : grade(t)}</td>
            <td><input type="checkbox" disabled={sheet.locked} checked={r.absent} aria-label={`${r.name} absent`} onChange={(e) => set(i, "absent", e.target.checked)} /></td></tr>; })}
        {!sheet.rows.length && <tr><td colSpan={8} style={lab}>No students offer this subject in this class yet.</td></tr>}</tbody></table></div>
      <div className="flex flex-wrap items-center gap-3 mt-4 noprint">{sheet.locked ? <><span className="stamp">SUBMITTED</span><button className="btn" disabled={sheet.requested} onClick={async () => { await api("teacher/request-unlock", "POST", { class_id: cid, subject_id: sid }); fetchSheet(); }}>{sheet.requested ? "Unlock requested" : "Request unlock"}</button></>
        : <><button className="btn pri" onClick={() => save(false)}>Save edits</button><button className="btn" onClick={() => setAsk(true)}>Submit class scores</button></>}<span style={{ color: "var(--ok)" }}>{msg}</span></div>
      <Err e={err} /><p className="mt-2 text-sm" style={lab}>{sheet.locked ? "Scores are locked. Request an unlock and the admin will review it." : "Submitting locks the scores and tells the office your subject is done. Mark absent students with Abs. CSV columns: adm_no, t1, t2, t3, exam."}</p></>}
    {ask && <Modal t="Submit class scores?" x={() => setAsk(false)}><p>This locks <b>{cur?.subject_name} · {cur?.class_name}</b>. Only the admin can unlock it afterwards.</p><div className="flex gap-2 mt-4"><button className="btn pri" onClick={() => save(true)}>Save and submit</button><button className="btn" onClick={() => setAsk(false)}>Not yet</button></div></Modal>}</>);
}
function Form({ home }: any) {
  const [cid, setCid] = useState(home.form_classes[0].class_id); const [rows, setRows] = useState<any>(null); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { setRows(null); setMsg(""); api(`teacher/form?class_id=${cid}`).then((r) => setRows(r.map((x: any) => ({ ...x, traits: x.traits || [0, 0, 0, 0, 0] })))).catch((e) => setErr(e.message)); }, [cid]);
  const save = async () => { setErr(""); const ok = rows.filter((r: any) => r.traits.every((x: number) => x > 0)); try { await api("teacher/form", "PUT", { class_id: cid, rows: ok }); const left = rows.length - ok.length; setMsg(left ? `Saved ${ok.length}. ${left} student${left > 1 ? "s" : ""} still need all five ratings.` : "Saved. Everyone in the class is rated."); } catch (e: any) { setErr(e.message); } };
  return (<>
    <p className="mb-3" style={lab}>You are the form teacher. Give every student a rating for each trait and a comment for the report card.</p>
    {home.form_classes.length > 1 && <div className="mb-3"><Select label="Class" value={cid} onChange={setCid} opts={home.form_classes.map((f: any) => ({ v: f.class_id, l: f.class_name }))} /></div>}
    {!rows ? <div style={lab}>{err || "Loading…"}</div> : <div className="flex flex-col gap-3">{rows.map((r: any, i: number) => <div key={r.student_id} className="bg-white/90 border-2 p-3" style={{ borderColor: "var(--line)", borderRadius: 8 }}>
      <div className="flex justify-between"><b>{r.name}</b><span className="text-sm" style={{ color: r.traits.every((x: number) => x > 0) ? "var(--ok)" : "var(--red)" }}>{r.traits.every((x: number) => x > 0) ? "Rated" : "Not rated"}</span></div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 my-2">{TRAITS.map((t, k) => <div key={t} className="text-sm">{t}<br /><Stars n={r.traits[k]} on={(v) => setRows(rows.map((x: any, j: number) => (j === i ? { ...x, traits: x.traits.map((y: number, z: number) => (z === k ? v : y)) } : x)))} /></div>)}</div>
      <textarea aria-label={"Comment for " + r.name} className="field" rows={2} placeholder="Class teacher's comment" value={r.comment} onChange={(e) => setRows(rows.map((x: any, j: number) => (j === i ? { ...x, comment: e.target.value } : x)))} /></div>)}
      <div className="flex items-center gap-3"><button className="btn pri" onClick={save}>Save ratings</button><span style={{ color: "var(--ok)" }}>{msg}</span></div><Err e={err} /></div>}</>);
}
