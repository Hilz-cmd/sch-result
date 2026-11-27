import { useEffect, useRef, useState } from "react";
import { api, Select, Chips, Modal, H, CodeBanner, Err, useConfirm, fileToLogo, lab, box } from "./ui";
const TABS: [string, string][] = [["dash", "Dashboard"], ["students", "Students"], ["teachers", "Teachers"], ["parents", "Parents"], ["fees", "Fees"], ["news", "News"], ["setup", "Classes & subjects"]];
const parseCsv = (t: string) => { const L = t.split(/\r?\n/).filter((x) => x.trim()); const h = L[0].split(",").map((x) => x.trim().toLowerCase()); return L.slice(1).map((l) => { const c = l.split(",").map((x) => x.trim()); const o: any = {}; h.forEach((k, i) => (o[k] = c[i] || "")); return o; }); };

export default function Admin() {
  const [v, setV] = useState("dash"); const [d, setD] = useState<any>(null); const [m, setM] = useState<any>(null); const [err, setErr] = useState("");
  const load = async () => { try { const [meta, students, teachers, parents, news] = await Promise.all([api("admin/meta"), api("admin/students"), api("admin/teachers"), api("admin/parents"), api("news")]); setD({ ...meta, students, teachers, parents, news }); } catch (e: any) { setErr(e.message); } };
  useEffect(() => { load(); }, []);
  if (!d) return <div style={lab}>{err || "Loading…"}</div>;
  const cn = (id: string) => d.class_names[id] || "?";
  const sn = (id: string) => d.subjects.find((s: any) => s.id === id)?.name || "?";
  const compulsory = (cid: string) => d.classSubjects.filter((x: any) => x.class_id === cid).map((x: any) => x.subject_id);
  const P = { d, load, cn, sn, compulsory, setM, setV };
  return (<div className="max-w-5xl">
    <nav className="flex gap-2 overflow-x-auto pb-3 mb-3 noprint" aria-label="Admin sections">{TABS.map(([k, l]) => <button key={k} className="btn whitespace-nowrap" style={{ background: v === k ? "var(--hl)" : "var(--surf)", padding: ".3rem .8rem" }} onClick={() => setV(k)}>{l}</button>)}</nav>
    <CodeBanner m={m} x={() => setM(null)} />
    {v === "dash" && <Dash {...P} />}{v === "students" && <Students {...P} />}{v === "teachers" && <Teachers {...P} />}
    {v === "parents" && <Parents {...P} />}{v === "fees" && <Fees {...P} />}{v === "news" && <News {...P} />}{v === "setup" && <Setup {...P} />}{v === "promote" && <Promote {...P} />}
  </div>);
}
function Dash({ d, setV }: any) {
  const [comp, setComp] = useState<any[] | null>(null);
  const loadC = () => api("admin/completeness").then(setComp).catch(() => setComp([]));
  useEffect(() => { loadC(); }, []);
  const unpaid = d.students.filter((s: any) => s.status === "active" && !s.paid).length;
  const cards = [["students", "Students", d.students.filter((s: any) => s.status === "active").length], ["teachers", "Teachers", d.teachers.length], ["parents", "Parents", d.parents.length], ["fees", "Fees unpaid", unpaid]];
  return (<><H t="Dashboard" s={d.term.label} />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-8">{cards.map(([k, l, n]) => <button key={k as string} onClick={() => setV(k)} className="text-left bg-white border-2 p-4" style={{ ...box, borderColor: k === "fees" ? "var(--red)" : "var(--ink)" }}><div className="text-4xl sm:text-5xl font-extrabold">{n}</div><div className="font-bold mt-1">{l}</div></button>)}</div>
    {!d.classes.length && <p className="mb-6 font-semibold">Start in “Classes & subjects”: add your classes and subjects first.</p>}
    <h2 className="text-xl font-bold mb-1">Result completeness</h2><p className="text-sm mb-3" style={lab}>A class's results reach parents only when every subject is submitted, every student is rated, and fees are paid. Unlocking a subject lets the teacher edit it and hides the class's results until it is submitted again.</p>
    <div className="grid md:grid-cols-2 gap-4">{(comp || []).filter((c) => c.students > 0).map((c) => { const total = c.items.length + 1, dn = c.items.filter((i: any) => i.submitted).length + (c.rated === c.students ? 1 : 0);
      return <div key={c.class_id} className="bg-white/90 border-2 p-4" style={{ borderColor: "var(--line)", borderRadius: 8 }}>
        <div className="flex justify-between font-bold"><span>{c.name} · {c.students} students</span><span style={{ color: c.complete ? "var(--ok)" : "var(--red)" }}>{c.complete ? "Released" : "Incomplete"}</span></div>
        <div className="h-2 my-2 rounded" style={{ background: "var(--line)" }}><div className="h-2 rounded" style={{ width: (dn / total) * 100 + "%", background: "var(--ok)" }} /></div>
        <ul className="text-sm">{c.items.map((i: any) => <li key={i.subject_id} className="flex justify-between items-center gap-2 py-0.5"><span>{i.name} <span style={{ color: i.submitted ? "var(--ok)" : "var(--red)" }}>{i.submitted ? "submitted" : "waiting on " + i.teachers}</span>{i.requested && <b style={{ color: "var(--red)" }}> · unlock requested</b>}</span>{i.submitted && <button className="btn" style={{ padding: ".1rem .5rem" }} onClick={async () => { await api("admin/unlock", "POST", { class_id: c.class_id, subject_id: i.subject_id }); loadC(); }}>Unlock</button>}</li>)}
          <li style={{ color: c.rated === c.students ? "var(--ok)" : "var(--red)" }}>Behaviour ratings: {c.rated} of {c.students}</li></ul></div>; })}
      {comp && !comp.some((c) => c.students > 0) && <p style={lab}>No students registered yet.</p>}</div></>);
}
const parentOpts = (d: any) => d.parents.map((p: any) => ({ v: p.id, l: `${p.name} · ${p.phone || "no phone"}${p.children.length ? " · " + p.children.map((k: any) => k.name).join(", ") : ""}` }));
const btn = { padding: ".15rem .6rem" };
function Students({ d, load, cn, compulsory, setM, setV }: any) {
  const [q, setQ] = useState(""); const [c, setC] = useState("All"); const [show, setShow] = useState("active"); const [reg, setReg] = useState(false); const [sub, setSub] = useState<any>(null); const [imp, setImp] = useState<any>(null); const [ed, setEd] = useState<any>(null); const [err, setErr] = useState(""); const [prog, setProg] = useState("");
  const [confirm, ask] = useConfirm(); const first = d.classes[0]?.id || "";
  const [f, setF] = useState<any>({ name: "", gender: "F", class_id: first, subject_ids: compulsory(first), p: "new", pn: "", ph: "" }); const file = useRef<any>(null);
  const rows = d.students.filter((s: any) => s.status === show && (c === "All" || s.class_id === c) && (s.name + s.adm_no).toLowerCase().includes(q.toLowerCase()));
  const save = async () => { setErr(""); try { const r = await api("admin/students", "POST", { name: f.name, gender: f.gender, class_id: f.class_id, subject_ids: f.subject_ids, ...(f.p === "new" ? { parent: { name: f.pn, phone: f.ph } } : { parent_id: f.p }) }); setM({ text: `${r.student.name} registered (${r.student.adm_no}).` + (r.parentCode ? ` Parent login code for ${r.parentName}:` : ` Linked to ${r.parentName}.`), code: r.parentCode }); setReg(false); setF({ ...f, name: "", pn: "", ph: "", p: "new" }); load(); } catch (e: any) { setErr(e.message); } };
  const saveEd = async () => { setErr(""); try { await api("admin/students/" + ed.id, "PUT", { name: ed.name, gender: ed.gender, class_id: ed.class_id, parent_id: ed.parent_id }); setEd(null); load(); } catch (e: any) { setErr(e.message); } };
  const remove = (s: any) => ask(`Remove ${s.name}?`, `If ${s.name} has no results recorded, they are deleted for good. If they do, they are archived: hidden from the lists, every result kept, and you can restore them any time.`, async () => { try { const r = await api("admin/students/" + s.id, "DELETE"); setM({ text: r.deleted ? `${s.name} was deleted.` : `${s.name} was archived. Results are kept; find them under Archived.` }); load(); } catch (e: any) { setM({ text: e.message }); } }, "Remove");
  const restore = async (s: any) => { try { await api(`admin/students/${s.id}/restore`, "POST"); setM({ text: `${s.name} is back in the current list.` }); load(); } catch (e: any) { setM({ text: e.message }); } };
  const upload = async (e: any) => {
    const fl = e.target.files?.[0]; if (!fl) return; const all = parseCsv(await fl.text()); const out: any = { created: 0, errors: [], parents: [] };
    for (let i = 0; i < all.length; i += 15) { setProg(`Importing ${i} of ${all.length}…`); try { const r = await api("admin/students/import", "POST", { rows: all.slice(i, i + 15) }); out.created += r.created; out.errors.push(...r.errors.map((x: string) => x.replace(/Row (\d+)/, (_: any, n: string) => "Row " + (Number(n) + i)))); out.parents.push(...r.parents); } catch (x: any) { out.errors.push(x.message); break; } }
    setProg(""); setImp(out); load(); e.target.value = "";
  };
  return (<><H t="Students" s="Register, import, edit and manage subjects." />
    {confirm}
    {!d.classes.length && <div className="mb-4 p-4 border-2 bg-white flex flex-wrap items-center gap-3" style={{ borderColor: "var(--hl)", borderRadius: 8 }} role="status"><div className="flex-1 min-w-48"><b>Add your classes and subjects first.</b> Students are registered into a class, so the Register button turns on once at least one class exists.</div><button className="btn pri" onClick={() => setV("setup")}>Go to Classes & subjects</button></div>}
    <div className="flex flex-wrap gap-2 mb-4 items-center"><button className="btn pri" onClick={() => { setErr(""); setReg(true); }} disabled={!d.classes.length}>Register student</button><button className="btn" onClick={() => file.current.click()} disabled={!!prog}>Upload CSV</button><input ref={file} type="file" accept=".csv,text/csv" hidden onChange={upload} /><span className="text-sm" style={lab}>{prog}</span>
      <div className="sm:ml-auto flex gap-2 flex-wrap"><input aria-label="Search students" className="field" style={{ width: "13rem" }} placeholder="Search name or ID…" value={q} onChange={(e) => setQ(e.target.value)} /><Select label="Class" value={c} onChange={setC} opts={[{ v: "All", l: "All classes" }, ...d.classes.map((x: any) => ({ v: x.id, l: x.name }))]} /><Select label="Show" w="9rem" value={show} onChange={setShow} opts={[{ v: "active", l: "Current" }, { v: "archived", l: "Archived" }, { v: "graduated", l: "Graduated" }]} /></div></div>
    <div className="tscroll"><table className="w-full bg-white/80"><thead><tr><th>ID</th><th>Name</th><th>Class</th><th>Gender</th><th>Fees</th><th>Subjects</th><th /></tr></thead><tbody>
      {rows.map((s: any) => <tr key={s.id}><td className="text-sm whitespace-nowrap">{s.adm_no}</td><td className="font-semibold">{s.name}</td><td className="whitespace-nowrap">{show === "graduated" ? "Graduated" : cn(s.class_id)}</td><td>{s.gender === "F" ? "Female" : "Male"}</td><td className="whitespace-nowrap" style={{ color: s.paid ? "var(--ok)" : "var(--red)" }}>● {s.paid ? "Paid" : "Unpaid"}</td><td><button className="btn" style={btn} onClick={() => setSub({ ...s })} disabled={show !== "active"}>{s.subject_ids.length} subjects</button></td>
        <td className="whitespace-nowrap">{show === "active" && <><button className="btn" style={btn} onClick={() => { setErr(""); setEd({ ...s }); }}>Edit</button> <button className="btn" style={btn} onClick={() => remove(s)}>Remove</button></>}{show === "archived" && <button className="btn" style={btn} onClick={() => restore(s)}>Restore</button>}</td></tr>)}
      {!rows.length && <tr><td colSpan={7} style={lab}>No students found.</td></tr>}</tbody></table></div>
    {reg && <Modal t="Register student" x={() => setReg(false)}><div className="flex flex-col gap-3">
      <input aria-label="Full name" className="field" placeholder="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="flex gap-2"><Select label="Gender" w="45%" value={f.gender} onChange={(v: string) => setF({ ...f, gender: v })} opts={[{ v: "F", l: "Female" }, { v: "M", l: "Male" }]} /><Select label="Class" w="55%" value={f.class_id} onChange={(v: string) => setF({ ...f, class_id: v, subject_ids: compulsory(v) })} opts={d.classes.map((x: any) => ({ v: x.id, l: x.name }))} /></div>
      <div><div className="text-sm font-bold mb-1">Subjects (the class's compulsory ones are ticked)</div><Chips opts={d.subjects.map((x: any) => ({ v: x.id, l: x.name }))} val={f.subject_ids} on={(v) => setF({ ...f, subject_ids: v })} /></div>
      <Select search label="Parent" w="100%" value={f.p} onChange={(v: string) => setF({ ...f, p: v })} opts={[{ v: "new", l: "Create new parent" }, ...parentOpts(d)]} />
      {f.p === "new" && <div className="flex gap-2 flex-wrap"><input aria-label="Parent name" className="field" style={{ flex: "1 1 10rem" }} placeholder="Parent name" value={f.pn} onChange={(e) => setF({ ...f, pn: e.target.value })} /><input aria-label="Parent phone" className="field" style={{ flex: "1 1 10rem" }} placeholder="Phone number" inputMode="tel" value={f.ph} onChange={(e) => setF({ ...f, ph: e.target.value })} /></div>}
      <Err e={err} /><button className="btn pri" onClick={save}>Register student</button></div></Modal>}
    {ed && <Modal t={"Edit " + ed.name} x={() => setEd(null)}><div className="flex flex-col gap-3">
      <input aria-label="Full name" className="field" value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} />
      <div className="flex gap-2"><Select label="Gender" w="45%" value={ed.gender} onChange={(v: string) => setEd({ ...ed, gender: v })} opts={[{ v: "F", l: "Female" }, { v: "M", l: "Male" }]} /><Select label="Class" w="55%" value={ed.class_id} onChange={(v: string) => setEd({ ...ed, class_id: v })} opts={d.classes.map((x: any) => ({ v: x.id, l: x.name }))} /></div>
      <Select search label="Parent" w="100%" value={ed.parent_id} onChange={(v: string) => setEd({ ...ed, parent_id: v })} opts={parentOpts(d)} />
      <Err e={err} /><button className="btn pri" onClick={saveEd}>Save changes</button></div></Modal>}
    {sub && <Modal t={"Subjects · " + sub.name} x={() => setSub(null)}><Chips opts={d.subjects.map((x: any) => ({ v: x.id, l: x.name }))} val={sub.subject_ids} on={(v) => setSub({ ...sub, subject_ids: v })} />
      <button className="btn pri mt-4" onClick={async () => { await api("admin/students/" + sub.id, "PUT", { subject_ids: sub.subject_ids }); setSub(null); load(); }}>Save subjects</button></Modal>}
    {imp && <Modal t="Import finished" x={() => setImp(null)}><p><b>{imp.created}</b> students added.</p>
      {imp.errors.length > 0 && <div className="mt-2 text-sm" style={{ color: "var(--red)" }}>{imp.errors.map((e: string) => <div key={e}>{e}</div>)}</div>}
      {imp.parents.length > 0 && <><div className="font-bold mt-3">New parent codes (shown once)</div><div className="tscroll"><table className="w-full text-sm"><tbody>{imp.parents.map((p: any) => <tr key={p.code}><td>{p.parent}</td><td className="tracking-widest font-bold">{p.code}</td></tr>)}</tbody></table></div>
        <button className="btn mt-3" onClick={() => { try { navigator.clipboard.writeText(imp.parents.map((p: any) => p.parent + "\t" + p.code).join("\n")); } catch { /* empty */ } }}>Copy all</button></>}
      <p className="text-sm mt-3" style={lab}>CSV columns: name, gender, class, parent_name, parent_phone. In Excel, use Save As CSV.</p></Modal>}</>);
}
function Teachers({ d, load, cn, sn, setM }: any) {
  const [reg, setReg] = useState<any>(null); const [err, setErr] = useState(""); const [confirm, ask] = useConfirm();
  const save = async () => { setErr(""); const b = { name: reg.n, subject_ids: reg.s, class_ids: reg.c }; try { if (reg.id) { await api("admin/teachers/" + reg.id, "PUT", b); } else { const r = await api("admin/teachers", "POST", b); setM({ text: `${r.name} registered. Login code:`, code: r.code }); } setReg(null); load(); } catch (e: any) { setErr(e.message); } };
  const code = async (t: any) => { const r = await api(`admin/users/${t.id}/code`, "POST"); setM({ text: `New login code for ${t.name}:`, code: r.code }); };
  const del = (t: any) => ask(`Delete ${t.name}?`, `Their login code stops working and their class assignments are removed. Scores they already entered stay.`, async () => { await api("admin/teachers/" + t.id, "DELETE"); setM({ text: `${t.name} was deleted.` }); load(); }, "Delete");
  return (<><H t="Teachers" s="Subjects, classes, form teachers and login codes." />{confirm}
    <button className="btn pri mb-4" onClick={() => { setErr(""); setReg({ id: null, n: "", s: [], c: [] }); }}>Register teacher</button>
    <div className="tscroll"><table className="w-full bg-white/80 mb-8"><thead><tr><th>Teacher</th><th>Subjects</th><th>Classes</th><th /></tr></thead><tbody>
      {d.teachers.map((t: any) => <tr key={t.id}><td className="font-semibold whitespace-nowrap">{t.name}</td><td>{t.subject_ids.map(sn).join(", ") || "—"}</td><td>{t.class_ids.map(cn).join(", ") || "—"}</td><td className="whitespace-nowrap"><button className="btn" style={btn} onClick={() => code(t)}>New code</button> <button className="btn" style={btn} onClick={() => { setErr(""); setReg({ id: t.id, n: t.name, s: t.subject_ids, c: t.class_ids }); }}>Edit</button> <button className="btn" style={btn} onClick={() => del(t)}>Delete</button></td></tr>)}
      {!d.teachers.length && <tr><td colSpan={4} style={lab}>No teachers yet.</td></tr>}</tbody></table></div>
    <h2 className="text-xl font-bold mb-1">Form teachers</h2><p className="text-sm mb-3" style={lab}>The form teacher fills behaviour, skills and comments for the class.</p>
    <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">{d.classes.map((c: any) => <div key={c.id} className="bg-white/90 border-2 p-3" style={{ borderColor: "var(--line)", borderRadius: 8 }}><div className="font-bold mb-1">{c.name}</div>
      <Select label={"Form teacher " + c.name} w="100%" value={d.teachers.find((t: any) => t.form_class_ids.includes(c.id))?.id || ""} onChange={async (v: string) => { await api("admin/form-teachers", "PUT", { class_id: c.id, teacher_id: v }); load(); }} opts={d.teachers.map((t: any) => ({ v: t.id, l: t.name }))} /></div>)}</div>
    {reg && <Modal t={reg.id ? "Edit teacher" : "Register teacher"} x={() => setReg(null)}><div className="flex flex-col gap-4">
      <input aria-label="Teacher name" className="field" placeholder="Full name" value={reg.n} onChange={(e) => setReg({ ...reg, n: e.target.value })} />
      <div><div className="text-sm font-bold mb-1">Subjects taught</div><Chips opts={d.subjects.map((x: any) => ({ v: x.id, l: x.name }))} val={reg.s} on={(v) => setReg({ ...reg, s: v })} /></div>
      <div><div className="text-sm font-bold mb-1">Classes taught</div><Chips opts={d.classes.map((x: any) => ({ v: x.id, l: x.name }))} val={reg.c} on={(v) => setReg({ ...reg, c: v })} /></div>
      <Err e={err} /><button className="btn pri" onClick={save}>{reg.id ? "Save changes" : "Register teacher"}</button></div></Modal>}</>);
}
function Parents({ d, cn, load, setM }: any) {
  const [q, setQ] = useState(""); const [c, setC] = useState("All"); const [ed, setEd] = useState<any>(null); const [err, setErr] = useState(""); const [confirm, ask] = useConfirm();
  const rows = d.parents.filter((p: any) => (c === "All" || p.children.some((k: any) => k.class_id === c)) && (p.name + p.phone + p.children.map((k: any) => k.name).join(" ")).toLowerCase().includes(q.toLowerCase()));
  const del = (p: any) => ask(`Delete ${p.name}?`, "Only parents with no children on record can be deleted. Their login code stops working.", async () => { try { await api("admin/parents/" + p.id, "DELETE"); setM({ text: `${p.name} was deleted.` }); load(); } catch (e: any) { setM({ text: e.message }); } }, "Delete");
  return (<><H t="Parents" s="One login code per parent covers all their children." />{confirm}
    <div className="flex gap-2 flex-wrap mb-4"><input aria-label="Search parents" className="field" style={{ width: "16rem" }} placeholder="Search parent, phone or child…" value={q} onChange={(e) => setQ(e.target.value)} /><Select label="Class filter" value={c} onChange={setC} opts={[{ v: "All", l: "All classes" }, ...d.classes.map((x: any) => ({ v: x.id, l: x.name }))]} /></div>
    <div className="tscroll"><table className="w-full bg-white/80"><thead><tr><th>Parent</th><th>Phone</th><th>Children</th><th /></tr></thead><tbody>
      {rows.map((p: any) => <tr key={p.id}><td className="font-semibold whitespace-nowrap">{p.name}</td><td className="whitespace-nowrap">{p.phone || "—"}</td><td>{p.children.map((k: any) => `${k.name} (${cn(k.class_id)})`).join(", ")}</td><td className="whitespace-nowrap"><button className="btn" style={btn} onClick={async () => { const r = await api(`admin/users/${p.id}/code`, "POST"); setM({ text: `New login code for ${p.name}:`, code: r.code }); }}>New code</button> <button className="btn" style={btn} onClick={() => { setErr(""); setEd({ ...p }); }}>Edit</button> <button className="btn" style={btn} onClick={() => del(p)}>Delete</button></td></tr>)}
      {!rows.length && <tr><td colSpan={4} style={lab}>No parents found.</td></tr>}</tbody></table></div>
    {ed && <Modal t="Edit parent" x={() => setEd(null)}><div className="flex flex-col gap-3"><input aria-label="Parent name" className="field" value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} /><input aria-label="Phone number" className="field" inputMode="tel" value={ed.phone} onChange={(e) => setEd({ ...ed, phone: e.target.value })} /><Err e={err} />
      <button className="btn pri" onClick={async () => { try { await api("admin/parents/" + ed.id, "PUT", { name: ed.name, phone: ed.phone }); setEd(null); load(); } catch (e: any) { setErr(e.message); } }}>Save changes</button></div></Modal>}</>);
}
function Fees({ d, load, cn }: any) {
  const [q, setQ] = useState(""); const [f, setF] = useState("unpaid"); const [cl, setCl] = useState("All");
  const rows = d.students.filter((s: any) => s.status === "active" && (f === "all" || !s.paid) && (cl === "All" || s.class_id === cl) && s.name.toLowerCase().includes(q.toLowerCase()));
  return (<><H t="School fees" s={`${d.term.label}. Results stay hidden from parents until fees are marked paid.`} />
    <div className="flex gap-2 flex-wrap mb-4"><input aria-label="Search students" className="field" style={{ width: "14rem" }} placeholder="Search student…" value={q} onChange={(e) => setQ(e.target.value)} /><Select label="Class" value={cl} onChange={setCl} opts={[{ v: "All", l: "All classes" }, ...d.classes.map((x: any) => ({ v: x.id, l: x.name }))]} /><Select label="Show" value={f} onChange={setF} opts={[{ v: "unpaid", l: "Unpaid only" }, { v: "all", l: "Everyone" }]} /></div>
    <div className="tscroll"><table className="w-full bg-white/80"><thead><tr><th>Student</th><th>Class</th><th>Parent</th><th /></tr></thead><tbody>
      {rows.map((s: any) => <tr key={s.id}><td className="font-semibold">{s.name}</td><td className="whitespace-nowrap">{cn(s.class_id)}</td><td>{s.parent?.name} · {s.parent?.phone}</td><td><button className="btn" style={{ padding: ".15rem .7rem", background: s.paid ? "var(--surf)" : "var(--hl)" }} onClick={async () => { await api("admin/fees", "PUT", { student_id: s.id, paid: !s.paid }); load(); }}>{s.paid ? "Paid · undo" : "Mark paid"}</button></td></tr>)}
      {!rows.length && <tr><td colSpan={4} style={lab}>Nothing to show.</td></tr>}</tbody></table></div></>);
}
function News({ d, load }: any) {
  const [t, setT] = useState(""); const [b, setB] = useState(""); const [err, setErr] = useState("");
  return (<><H t="News for parents" s="Parents see this first when they log in." />
    <div className="flex flex-col gap-2 bg-white/80 p-3 border-2 mb-5" style={{ borderColor: "var(--line)", borderRadius: 8 }}><input aria-label="Headline" className="field" placeholder="Headline" value={t} onChange={(e) => setT(e.target.value)} /><textarea aria-label="Message" className="field" rows={3} placeholder="What should parents know?" value={b} onChange={(e) => setB(e.target.value)} /><Err e={err} />
      <button className="btn pri self-start" onClick={async () => { try { await api("admin/news", "POST", { title: t, body: b }); setT(""); setB(""); setErr(""); load(); } catch (e: any) { setErr(e.message); } }}>Post news</button></div>
    <ul className="flex flex-col gap-3">{d.news.map((n: any) => <li key={n.id} className="bg-white/90 border-2 p-3 flex gap-3 items-start" style={{ borderColor: "var(--line)", borderRadius: 8 }}><div className="flex-1"><div className="font-bold">{n.title}</div><div className="text-sm" style={lab}>{new Date(n.at).toLocaleDateString()} · {n.body}</div></div><button className="btn" style={btn} onClick={async () => { await api("admin/news/" + n.id, "DELETE"); load(); }}>Delete</button></li>)}</ul></>);
}
function Settings({ d, load }: any) {
  const [s, setS] = useState<any>(null); const [t, setT] = useState(""); const [msg, setMsg] = useState(""); const [confirm, ask] = useConfirm(); const logo = useRef<any>(null);
  useEffect(() => { api("admin/settings").then(setS); }, []);
  if (!s) return null;
  const save = async () => { try { await api("admin/settings", "PUT", s); setMsg("Saved."); window.dispatchEvent(new Event("brand")); load(); } catch (e: any) { setMsg(e.message); } };
  const pick = async (e: any) => { const f = e.target.files?.[0]; if (!f) return; try { setS({ ...s, logo: await fileToLogo(f) }); setMsg("Logo ready. Press Save."); } catch { setMsg("That file isn't a usable image."); } e.target.value = ""; };
  const box2 = { borderColor: "var(--line)", borderRadius: 8 };
  return (<div className="grid md:grid-cols-2 gap-4 mb-8">{confirm}
    <div className="bg-white/90 border-2 p-3 flex flex-col gap-2" style={box2}><div className="font-bold">School details</div>
      <div className="flex items-center gap-3"><div className="w-16 h-16 border-2 grid place-items-center overflow-hidden shrink-0" style={{ borderColor: "var(--line)", borderRadius: 8 }}>{s.logo ? <img src={s.logo} alt="School logo" className="w-full h-full object-contain" /> : <span className="text-xs" style={lab}>No logo</span>}</div>
        <div className="flex gap-2 flex-wrap"><button className="btn" onClick={() => logo.current.click()}>Upload logo</button>{s.logo && <button className="btn" onClick={() => setS({ ...s, logo: "" })}>Remove</button>}<input ref={logo} type="file" accept="image/*" hidden onChange={pick} /></div></div>
      <input aria-label="School name" className="field" placeholder="School name" value={s.school_name} onChange={(e) => setS({ ...s, school_name: e.target.value })} />
      <input aria-label="ID prefix" className="field" placeholder="ID prefix for admission numbers, e.g. CC" value={s.school_code} onChange={(e) => setS({ ...s, school_code: e.target.value })} />
      <input aria-label="Principal's name" className="field" placeholder="Principal's name" value={s.principal} onChange={(e) => setS({ ...s, principal: e.target.value })} />
      <input aria-label="Next term begins" className="field" placeholder="Next term begins, e.g. Monday 5 January" value={s.resumption} onChange={(e) => setS({ ...s, resumption: e.target.value })} />
      <input aria-label="Level names" className="field" placeholder="Level names, in order" value={s.level_names} onChange={(e) => setS({ ...s, level_names: e.target.value })} /><p className="text-xs" style={lab}>Level names are comma separated, lowest first. Change them only before you create classes.</p>
      <div className="flex items-center gap-3"><button className="btn pri" onClick={save}>Save</button><span style={{ color: "var(--ok)" }}>{msg}</span></div></div>
    <div className="bg-white/90 border-2 p-3 flex flex-col gap-2" style={box2}><div className="font-bold">Terms and the school year</div><p className="text-sm" style={lab}>Current: {d.term.label}. Starting a new term keeps old results in the archive and begins fresh score sheets and fees.</p>
      <input aria-label="New term name" className="field" placeholder="e.g. 3rd Term 2025/2026" value={t} onChange={(e) => setT(e.target.value)} />
      <button className="btn self-start" disabled={!t.trim()} onClick={() => ask("Start a new term?", `${t} becomes the current term. Teachers start with empty score sheets, fees start unpaid, and ${d.term.label} moves to the archive.`, async () => { await api("admin/terms", "POST", { label: t }); setT(""); load(); }, "Start new term")}>Start next term</button>
      <div className="border-t pt-2 mt-1" style={{ borderColor: "var(--line)" }}><p className="text-sm mb-2" style={lab}>After 3rd term: move students up, set repeaters, place JSS 3 students into SS 1, and graduate the last class.</p><button className="btn pri" onClick={() => (window as any).__goPromote?.()}>End of year: promote students</button></div></div></div>);
}
function Setup({ d, load, setV }: any) {
  useEffect(() => { (window as any).__goPromote = () => setV("promote"); return () => { (window as any).__goPromote = null; }; }, []);
  const [nc, setNc] = useState<any>({ level: 1, arm: "", stream: "" }); const [s, setS] = useState(""); const [err, setErr] = useState(""); const [ec, setEc] = useState<any>(null); const [es, setEs] = useState<any>(null); const [confirm, ask] = useConfirm();
  const lvOpts = d.levels.map((n: string, i: number) => ({ v: i + 1, l: n })), stOpts = ["", "Science", "Arts", "Commerce"].map((x) => ({ v: x, l: x || "No stream" }));
  const wrap = async (f: () => Promise<any>, after?: () => void) => { try { await f(); setErr(""); after?.(); load(); } catch (e: any) { setErr(e.message); } };
  const delClass = (c: any) => ask(`Delete ${c.name}?`, "A class that was never used is deleted. One with past results is archived and kept for the records. A class that still has students can't be deleted: move them first.", () => wrap(async () => { const r = await api("admin/classes/" + c.id, "DELETE"); setErr(r.archived ? `${c.name} was archived (it has past results).` : `${c.name} was deleted.`); }), "Delete");
  const delSub = (x: any) => ask(`Delete ${x.name}?`, "An unused subject is deleted. A subject with recorded scores is archived: it disappears from classes and registration, and old report cards keep it.", () => wrap(async () => { const r = await api("admin/subjects/" + x.id, "DELETE"); setErr(r.archived ? `${x.name} was archived (it has recorded scores).` : `${x.name} was deleted.`); }), "Delete");
  const card = { borderColor: "var(--line)", borderRadius: 8 };
  return (<><H t="Classes & subjects" s="Set up your classes and subjects once. New students get each class's compulsory subjects automatically." />{confirm}<Err e={err} /><Settings d={d} load={load} />
    <h2 className="text-xl font-bold mb-2">Classes</h2>
    <div className="flex gap-2 flex-wrap items-start mb-4"><Select label="Level" w="9rem" value={nc.level} onChange={(v: number) => setNc({ ...nc, level: v })} opts={lvOpts} /><input aria-label="Arm" className="field" style={{ width: "6rem" }} placeholder="Arm, e.g. A" value={nc.arm} onChange={(e) => setNc({ ...nc, arm: e.target.value })} />{nc.level > 3 && <Select label="Stream" w="10rem" value={nc.stream} onChange={(v: string) => setNc({ ...nc, stream: v })} opts={stOpts} />}<button className="btn pri" onClick={() => wrap(() => api("admin/classes", "POST", nc), () => setNc({ ...nc, arm: "" }))}>Add class</button></div>
    <div className="flex flex-col gap-4 mb-8">{d.classes.map((cl: any) => { const cur = d.classSubjects.filter((x: any) => x.class_id === cl.id).map((x: any) => x.subject_id);
      return <div key={cl.id} className="bg-white/90 border-2 p-3" style={card}><div className="flex items-center gap-2 mb-2 flex-wrap"><div className="font-bold">{cl.name}{cl.stream ? ` · ${cl.stream}` : ""} · compulsory subjects</div>{!cl.level && <span className="text-sm font-semibold" style={{ color: "var(--red)" }}>Set its level so it can be promoted</span>}<div className="ml-auto flex gap-2"><button className="btn" style={btn} onClick={() => setEc({ id: cl.id, level: cl.level || 1, arm: cl.arm, stream: cl.stream })}>Edit</button><button className="btn" style={btn} onClick={() => delClass(cl)}>Delete</button></div></div>
        <Chips opts={d.subjects.map((x: any) => ({ v: x.id, l: x.name }))} val={cur} on={(v) => wrap(() => api("admin/class-subjects", "PUT", { class_id: cl.id, subject_ids: v }))} /></div>; })}{!d.classes.length && <p style={lab}>No classes yet. Add your first one above.</p>}</div>
    <h2 className="text-xl font-bold mb-2">Subjects</h2>
    <div className="flex gap-2 mb-3"><input aria-label="New subject" className="field" style={{ maxWidth: "22rem" }} placeholder="New subject" value={s} onChange={(e) => setS(e.target.value)} /><button className="btn pri" onClick={() => wrap(() => api("admin/subjects", "POST", { name: s }), () => setS(""))}>Add subject</button></div>
    <div className="flex flex-wrap gap-2">{d.subjects.map((x: any) => <span key={x.id} className="inline-flex items-center gap-1 bg-white/90 border-2 pl-3 pr-1 py-1" style={{ borderColor: "var(--line)", borderRadius: 999 }}>{x.name}<button className="btn" style={{ padding: ".05rem .5rem" }} onClick={() => setEs({ id: x.id, name: x.name })} aria-label={"Rename " + x.name}>Rename</button><button className="btn" style={{ padding: ".05rem .5rem" }} onClick={() => delSub(x)} aria-label={"Delete " + x.name}>✕</button></span>)}</div>
    {ec && <Modal t="Edit class" x={() => setEc(null)}><div className="flex flex-col gap-3"><Select label="Level" w="100%" value={ec.level} onChange={(v: number) => setEc({ ...ec, level: v })} opts={lvOpts} /><input aria-label="Arm" className="field" value={ec.arm} onChange={(e) => setEc({ ...ec, arm: e.target.value })} />{ec.level > 3 && <Select label="Stream" w="100%" value={ec.stream} onChange={(v: string) => setEc({ ...ec, stream: v })} opts={stOpts} />}<Err e={err} /><button className="btn pri" onClick={() => wrap(() => api("admin/classes/" + ec.id, "PUT", ec), () => setEc(null))}>Save class</button></div></Modal>}
    {es && <Modal t="Rename subject" x={() => setEs(null)}><div className="flex flex-col gap-3"><input aria-label="Subject name" className="field" value={es.name} onChange={(e) => setEs({ ...es, name: e.target.value })} /><Err e={err} /><button className="btn pri" onClick={() => wrap(() => api("admin/subjects/" + es.id, "PUT", { name: es.name }), () => setEs(null))}>Save name</button></div></Modal>}</>);
}
function Promote({ d, load, setV, setM }: any) {
  const [p, setP] = useState<any>(null); const [mv, setMv] = useState<any>({}); const [label, setLabel] = useState(""); const [err, setErr] = useState(""); const [confirm, ask] = useConfirm(); const [busy, setBusy] = useState(false);
  useEffect(() => { api("admin/promotion").then((r) => {
    setP(r); const o: any = {}; const last = r.levels.length;
    for (const s of r.students) { const from = r.classes.find((c: any) => c.id === s.class_id); if (!from || !from.level) { o[s.id] = ""; continue; } if (from.level === last) { o[s.id] = "graduate"; continue; } if (from.level === 3) { o[s.id] = ""; continue; } o[s.id] = r.classes.find((c: any) => c.level === from.level + 1 && c.arm === from.arm)?.id || ""; }
    setMv(o); }).catch((e) => setErr(e.message)); }, []);
  if (!p) return <div style={lab}>{err || "Loading…"}</div>;
  const last = p.levels.length, cls = (id: string) => p.classes.find((c: any) => c.id === id);
  const optsFor = (c: any) => c.level === last ? [{ v: "stay", l: `Repeat (stay in ${c.name})` }, { v: "graduate", l: "Graduate" }] : [{ v: "stay", l: `Repeat (stay in ${c.name})` }, ...p.classes.filter((x: any) => x.level === c.level + 1).map((x: any) => ({ v: x.id, l: x.name + (x.stream ? ` · ${x.stream}` : "") }))];
  const groups = p.classes.filter((c: any) => p.students.some((s: any) => s.class_id === c.id)).sort((a: any, b: any) => a.level - b.level || a.arm.localeCompare(b.arm));
  const missing = p.students.filter((s: any) => !mv[s.id]).length, counts = { up: 0, stay: 0, grad: 0 }; for (const s of p.students) { const t = mv[s.id]; if (t === "stay") counts.stay++; else if (t === "graduate") counts.grad++; else if (t) counts.up++; }
  const go = () => ask("Move everyone and start the new term?", `${counts.up} move up, ${counts.stay} repeat, ${counts.grad} graduate. "${label}" becomes the current term, fees start unpaid, and ${p.term.label} moves to the archive. This can't be undone in one click, so check the list first.`, async () => { setBusy(true); try { const r = await api("admin/promotion", "POST", { label, moves: p.students.map((s: any) => ({ student_id: s.id, to: mv[s.id] })) }); setM({ text: `Done. ${r.moved} moved up, ${r.stayed} repeating, ${r.graduated} graduated. ${label} has started.` }); await load(); setV("dash"); } catch (e: any) { setErr(e.message); } setBusy(false); }, "Move students");
  return (<><H t="End of year: promote students" s={`Closing ${p.term.label}. Choose where each student goes next. Students stay in the same arm by default.`} />{confirm}
    <button className="btn mb-4" onClick={() => setV("setup")}>← Back</button>
    <div className="bg-white/90 border-2 p-3 mb-4 flex flex-wrap gap-3 items-center" style={{ borderColor: "var(--line)", borderRadius: 8 }}><input aria-label="New term name" className="field" style={{ maxWidth: "20rem" }} placeholder="New term name, e.g. 1st Term 2026/2027" value={label} onChange={(e) => setLabel(e.target.value)} /><span className="text-sm" style={lab}>{counts.up} move up · {counts.stay} repeat · {counts.grad} graduate{missing ? ` · ${missing} still to choose` : ""}</span>
      <button className="btn pri sm:ml-auto" disabled={busy || missing > 0 || !label.trim()} onClick={go}>{busy ? "Working…" : "Move students and start term"}</button></div>
    <Err e={err} />
    {p.students.some((s: any) => !cls(s.class_id)?.level) && <p className="mb-3 font-semibold" style={{ color: "var(--red)" }}>Some classes have no level set. Set it under Classes & subjects (Edit) before promoting.</p>}
    <div className="flex flex-col gap-4">{groups.map((c: any) => { const kids = p.students.filter((s: any) => s.class_id === c.id).sort((a: any, b: any) => a.name.localeCompare(b.name)); const o = c.level ? optsFor(c) : [];
      return <div key={c.id} className="bg-white/90 border-2 p-3" style={{ borderColor: "var(--line)", borderRadius: 8 }}><div className="flex flex-wrap items-center gap-2 mb-2"><div className="font-bold">{c.name}{c.stream ? ` · ${c.stream}` : ""} · {kids.length} students</div>{c.level > 0 && <div className="ml-auto flex items-center gap-2 text-sm"><span style={lab}>Set everyone to</span><Select label={"Set everyone in " + c.name} w="13rem" value="" onChange={(v: string) => { const n = { ...mv }; for (const k of kids) n[k.id] = v; setMv(n); }} opts={o} /></div>}</div>
        {c.level === 3 && <p className="text-sm mb-2" style={lab}>JSS 3 students are placed into SS 1 (Science, Arts or Commerce). Their subjects reset to the new class's compulsory ones; adjust electives afterwards.</p>}
        <div className="flex flex-col gap-2">{kids.map((k: any) => <div key={k.id} className="flex flex-wrap items-center gap-2"><div className="flex-1 min-w-32 font-semibold">{k.name}</div><Select label={"Destination for " + k.name} w="15rem" value={mv[k.id] || ""} onChange={(v: string) => setMv({ ...mv, [k.id]: v })} opts={o} /></div>)}</div></div>; })}</div></>);
}
