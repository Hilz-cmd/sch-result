import { useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { api, Select, H, lab, box } from "./ui";
import { Stars, gc, grade } from "./Teacher";
import { Badge } from "./Badge";
const TRAITS = ["Punctuality", "Neatness", "Honesty", "Teamwork", "Sports"];
const ord = (n: number) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]);
const initialsOf = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "SCH";

export default function Parent({ name }: { name: string }) {
  const [tab, setTab] = useState("news"); const [news, setNews] = useState<any[]>([]); const [kids, setKids] = useState<any[]>([]); const [terms, setTerms] = useState<any[]>([]);
  const [ch, setCh] = useState(""); const [tm, setTm] = useState(""); const [res, setRes] = useState<any>(null); const [busy, setBusy] = useState(false); const ref = useRef<any>(null);
  useEffect(() => { api("news").then(setNews); api("parent/children").then((k) => { setKids(k); setCh(k[0]?.id || ""); }); api("parent/terms").then((t) => { setTerms(t); setTm(t[0]?.id || ""); }); }, []);
  useEffect(() => { if (tab !== "res" || !ch || !tm) return; setRes(null); api(`parent/result?student_id=${ch}&term_id=${tm}`).then(setRes).catch(() => setRes({ status: "error" })); }, [tab, ch, tm]);
  const kid = kids.find((k) => k.id === ch); const c = res?.card;
  const dl = async () => { setBusy(true); try { const cv = await html2canvas(ref.current, { scale: 2, backgroundColor: "#ffffff" }); const pdf = new jsPDF("p", "mm", "a4"); let w = 190, h = (cv.height * w) / cv.width; if (h > 277) { h = 277; w = (cv.width * h) / cv.height; } pdf.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", (210 - w) / 2, 10, w, h); pdf.save(`${c.student.name.replace(/ /g, "_")}_${c.term.replace(/[ /]/g, "_")}.pdf`); } catch { alert("Could not create the PDF."); } setBusy(false); };
  return (<div className="max-w-3xl"><div className="noprint"><H t={"Welcome, " + name} s="Latest news from the school, and your children's results." />
    <div className="flex gap-2 mb-6">{[["news", "News"], ["res", "Results"]].map(([k, l]) => <button key={k} className="btn" style={{ background: tab === k ? "var(--hl)" : "var(--surf)" }} onClick={() => setTab(k)}>{l}</button>)}</div></div>
    {tab === "news" && <ul className="flex flex-col gap-4 noprint">{news.map((x) => <li key={x.id} className="bg-white/90 border-2 p-4" style={{ borderColor: "var(--line)", borderRadius: 8 }}><div className="font-extrabold text-lg">{x.title}</div><div className="text-sm" style={lab}>{new Date(x.at).toLocaleDateString()}</div><p className="mt-1">{x.body}</p></li>)}{!news.length && <p style={lab}>No news yet.</p>}</ul>}
    {tab === "res" && <>
      <div className="flex gap-2 flex-wrap mb-6 noprint items-start">{kids.map((k) => <button key={k.id} className="btn" style={{ background: ch === k.id ? "var(--hl)" : "var(--surf)" }} onClick={() => setCh(k.id)}>{k.name} · {k.class_name}</button>)}
        <div className="sm:ml-auto flex gap-2 flex-wrap"><Select label="Term" w="13rem" value={tm} onChange={setTm} opts={terms.map((t) => ({ v: t.id, l: t.label + (t.current ? " (current)" : "") }))} />{res?.status === "ok" && <button className="btn pri" disabled={busy} onClick={dl}>{busy ? "Preparing…" : "Download PDF (A4)"}</button>}</div></div>
      {!kids.length ? <p style={lab}>No children are linked to your account yet. Please contact the school office.</p> : !res ? <div style={lab}>Loading…</div> :
      res.status === "graduated" ? <div className="bg-white p-6 sm:p-8 border-2" style={box}><h2 className="text-2xl font-extrabold">{kid?.name.split(" ")[0]} has graduated</h2><p className="mt-2 max-w-md" style={lab}>There is no result for the current term. Choose an earlier term above to view past report cards.</p></div> :
      res.status === "hold" ? <div className="bg-white p-6 sm:p-8 border-2" style={box}><span className="stamp inline-block text-xl">ON HOLD</span><h2 className="text-2xl font-extrabold mt-4">{kid?.name.split(" ")[0]}'s result isn't available yet</h2><p className="mt-2 max-w-md" style={lab}>School fees for this term are outstanding. Please see the bursar. The result opens here once payment is recorded.</p></div> :
      res.status === "incomplete" ? <div className="bg-white p-6 sm:p-8 border-2" style={box}><h2 className="text-2xl font-extrabold">{kid?.name.split(" ")[0]}'s result isn't ready yet</h2><p className="mt-2 max-w-md" style={lab}>The school is still finishing the class results. This page fills in by itself as soon as everything is in.</p></div> :
      res.status !== "ok" ? <p style={lab}>Something went wrong. Please try again.</p> :
      <article ref={ref} className="paper-card bg-white border-2 p-5 sm:p-7" style={box}>
        <header className="flex items-center gap-3 sm:gap-4 pb-4 border-b-2" style={{ borderColor: "var(--ink)" }}><div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full grid place-items-center font-extrabold text-lg shrink-0 overflow-hidden" style={{ background: c.logo ? "transparent" : "#14284B", color: "#FFD84D" }}>{c.logo ? <img src={c.logo} alt="" className="w-full h-full object-contain" /> : initialsOf(c.school)}</div>
          <div className="flex-1"><div className="serif text-xl sm:text-2xl font-semibold">{c.school}</div><div className="text-sm" style={lab}>Report card · {c.term}</div></div><Badge pos={c.position} avg={c.average} n={c.class_size} /></header>
        <div className="grid grid-cols-3 gap-3 py-4 text-sm"><div><b>{c.student.name}</b><br />{c.student.adm_no}</div><div>{c.student.class_name}<br />Class of {c.class_size}</div><div className="text-right">Overall position<br /><span className="text-3xl font-extrabold">{ord(c.position)}</span></div></div>
        <div className="tscroll"><table className="w-full"><thead><tr><th>Subject</th><th>T1</th><th>T2</th><th>T3</th><th>CA/30</th><th>Exam/70</th><th>Total</th><th>Grade</th><th>Pos.</th><th>Class avg</th></tr></thead><tbody>
          {c.subjects.map((r: any) => <tr key={r.name}><td className="font-semibold whitespace-nowrap">{r.name}</td>{r.absent ? <td colSpan={5} style={lab}>Absent</td> : <><td>{r.t1}</td><td>{r.t2}</td><td>{r.t3}</td><td>{r.ca}</td><td>{r.exam}</td></>}<td className="font-bold">{r.total ?? "—"}</td><td className="font-extrabold" style={{ color: r.absent ? "var(--mute)" : gc[grade(r.total)] }}>{r.grade}</td><td>{r.pos ? ord(r.pos) : "—"}</td><td>{r.class_avg ?? "—"}</td></tr>)}
          <tr><td colSpan={6} className="font-bold">Grand total</td><td colSpan={4} className="font-extrabold">{c.grand_total} / {c.max_total} · Average {c.average}</td></tr></tbody></table></div>
        <div className="grid md:grid-cols-2 gap-6 mt-5"><div><h3 className="font-bold mb-1">Behaviour and skills</h3>{TRAITS.map((t, k) => <div key={t} className="flex justify-between text-sm items-center"><span>{t}</span><Stars n={c.traits[k] || 0} /></div>)}</div>
          <div><h3 className="font-bold mb-1">Class teacher's comment</h3><p className="serif italic text-lg leading-snug">{c.comment}</p>{c.form_teacher && <div className="mt-2 text-sm" style={lab}>{c.form_teacher}, form teacher</div>}</div></div>
        <footer className="mt-10 pt-3 flex justify-between gap-3 text-sm"><div className="border-t-2 pt-1 w-52" style={{ borderColor: "var(--ink)" }}><b>{c.principal}</b><br />Principal</div>{c.resumption && <div className="text-right" style={lab}>Next term begins<br />{c.resumption}</div>}</footer></article>}</>}</div>);
}
