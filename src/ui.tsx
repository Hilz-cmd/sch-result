import { useState } from "react";
export const lab = { color: "var(--mute)" };
export const box = { borderColor: "var(--ink)", borderRadius: "8px 8px 28px 8px" };
export async function api(path: string, method = "GET", body?: unknown) {
  const r = await fetch("/api/" + path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  let d: any = {}; try { d = await r.json(); } catch { /* empty */ }
  if (!r.ok) throw Object.assign(new Error(d.error || "Something went wrong. Please try again."), { status: r.status, setup: !!d.setup });
  return d;
}
export function Select({ value, opts, onChange, label, search, w }: any) {
  const [o, setO] = useState(false); const [q, setQ] = useState("");
  const cur = opts.find((x: any) => String(x.v) === String(value));
  const list = opts.filter((x: any) => x.l.toLowerCase().includes(q.toLowerCase()));
  return (<div className="relative" style={{ minWidth: w || "9rem" }} onKeyDown={(e) => { if (e.key === "Escape") setO(false); }}>
    <button type="button" className="field flex justify-between items-center gap-2 text-left" aria-haspopup="listbox" aria-expanded={o} aria-label={label} onClick={() => { setO(!o); setQ(""); }}><span className="truncate">{cur ? cur.l : "Select"}</span><span aria-hidden>▾</span></button>
    {o && <><div className="fixed inset-0 z-40" onClick={() => setO(false)} /><div className="absolute z-50 mt-1 w-full min-w-[12rem] border-2 p-1 surf" style={{ borderColor: "var(--ink)", borderRadius: "6px 6px 14px 6px" }} role="listbox">
      {search && <input autoFocus className="field mb-1" placeholder="Search by name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search options" />}
      <div className="max-h-52 overflow-auto">{list.map((x: any) => <button type="button" role="option" aria-selected={String(x.v) === String(value)} key={x.v} className="opt" onClick={() => { onChange(x.v); setO(false); }}>{x.l}</button>)}{!list.length && <div className="p-2 text-sm" style={lab}>No match</div>}</div></div></>}</div>);
}
export function Chips({ opts, val, on }: { opts: { v: string; l: string }[]; val: string[]; on: (v: string[]) => void }) {
  return <div className="flex flex-wrap gap-2">{opts.map((o) => { const a = val.includes(o.v); return <button type="button" key={o.v} aria-pressed={a} className="chip" onClick={() => on(a ? val.filter((x) => x !== o.v) : [...val, o.v])}>{a ? "✓ " : ""}{o.l}</button>; })}{!opts.length && <span className="text-sm" style={lab}>Nothing to choose yet</span>}</div>;
}
export function Modal({ t, x, children }: any) {
  return (<div className="fixed inset-0 z-50 grid place-items-center p-3" style={{ background: "rgba(20,40,75,.55)" }} role="dialog" aria-modal="true" aria-label={t}><div className="bg-white border-2 p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-auto" style={box}><div className="flex justify-between items-center mb-3 gap-3"><h2 className="text-xl font-extrabold">{t}</h2><button className="btn" onClick={x} aria-label="Close">✕</button></div>{children}</div></div>);
}
export function H({ t, s }: any) { return <div className="mb-5"><h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight inkin">{t}</h1>{s && <p className="mt-1" style={lab}>{s}</p>}</div>; }
export function CodeBanner({ m, x }: { m: { text: string; code?: string } | null; x: () => void }) {
  if (!m) return null;
  return (<div className="mb-4 p-3 border-2 bg-white flex flex-wrap items-center gap-3" style={{ borderColor: "var(--ok)", borderRadius: 8 }} role="status">
    <div className="flex-1 min-w-48">{m.text}{m.code && <> <b className="tracking-widest text-lg block sm:inline">{m.code}</b><div className="text-sm" style={lab}>Shown once. Write it down or copy it now.</div></>}</div>
    {m.code && <button className="btn" onClick={() => { try { navigator.clipboard.writeText(m.code!); } catch { /* empty */ } }}>Copy</button>}<button className="btn" onClick={x}>Dismiss</button></div>);
}
export const Err = ({ e }: { e: string }) => <div role="alert" className="min-h-6 text-sm font-semibold" style={{ color: "var(--red)" }}>{e}</div>;
export function useConfirm() {
  const [c, setC] = useState<any>(null);
  const node = c && <Modal t={c.title} x={() => setC(null)}><p>{c.text}</p><div className="flex gap-2 mt-4"><button className="btn pri" onClick={async () => { const f = c.yes; setC(null); await f(); }}>{c.label || "Yes, continue"}</button><button className="btn" onClick={() => setC(null)}>Cancel</button></div></Modal>;
  return [node, (title: string, text: string, yes: () => any, label?: string) => setC({ title, text, yes, label })] as const;
}
export function fileToLogo(f: File): Promise<string> {
  return new Promise((ok, no) => {
    if (!f.type.startsWith("image/") || f.size > 5e6) return no(new Error("bad"));
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const k = Math.min(1, 256 / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k)); const cv = document.createElement("canvas"); cv.width = w; cv.height = h; cv.getContext("2d")!.drawImage(im, 0, 0, w, h); URL.revokeObjectURL(u); ok(cv.toDataURL("image/png")); };
    im.onerror = () => no(new Error("bad")); im.src = u;
  });
}
