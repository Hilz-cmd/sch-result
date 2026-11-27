import { useEffect, useState } from "react";
import { api, H, lab, box } from "./ui";
import Admin from "./Admin";
import Teacher from "./Teacher";
import Parent from "./Parent";
import Setup from "./Setup";
type Me = { role: "admin" | "teacher" | "parent"; name: string };
const fmt = (v: string) => { const c = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 14); return [c.slice(0, 2), ...(c.slice(2).match(/.{1,4}/g) || [])].filter(Boolean).join("-"); };
const ROLE: Record<string, [string, string]> = { admin: ["Admin", "Manage students, teachers, parents and fees."], teacher: ["Teacher", "Enter scores for your subjects and classes."], parent: ["Parent", "News from the school and your children's results."] };
type Brand = { school_name: string; logo: string };
const initialsOf = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "SCH";
function Logo({ b }: { b: Brand }) { return <div className="flex items-center gap-2 min-w-0"><div className="w-10 h-10 rounded-full grid place-items-center font-extrabold shrink-0 overflow-hidden text-sm" style={{ background: b.logo ? "transparent" : "var(--hl)", color: "#14284B" }}>{b.logo ? <img src={b.logo} alt="" className="w-full h-full object-contain" /> : initialsOf(b.school_name)}</div><div className="font-extrabold leading-tight">{b.school_name}</div></div>; }

function Login({ onIn, brand }: { onIn: (m: Me) => void; brand: Brand }) {
  const [code, setCode] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [setup, setSetup] = useState(false);
  const demo = (window as any).__demo;
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (busy) return; setBusy(true); setErr(""); try { onIn(await api("login", "POST", { code })); } catch (x: any) { setErr(x.message); setSetup(!!x.setup); } setBusy(false); };
  return (<div className="min-h-screen grid place-items-center p-4"><div className="w-full max-w-md"><form onSubmit={go} className="bg-white border-2 p-6 sm:p-8" style={box} noValidate>
    <Logo b={brand} /><h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-6 inkin">Results portal</h1><p className="mt-1" style={lab}>Enter the code the school gave you.</p>
    <label htmlFor="code" className="block font-bold mt-6 mb-1">Your code</label>
    <input id="code" className="field text-xl tracking-widest" autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="PA-XXXX-XXXX" value={code} onChange={(e) => setCode(fmt(e.target.value))} aria-describedby="err" />
    <div id="err" role="alert" className="min-h-6 mt-2 text-sm font-semibold" style={{ color: "var(--red)" }}>{err}{setup && <> <a href="/setup" style={{ textDecoration: "underline" }}>Open setup</a></>}</div>
    <button className="btn pri w-full mt-3" disabled={busy || code.length < 11} type="submit">{busy ? "Checking…" : "Log in"}</button>
    <p className="text-sm mt-4" style={lab}>Lost your code? Ask the school office for a new one.</p></form>
    {demo && <div className="mt-4 p-3 border-2 text-sm bg-white" style={{ borderColor: "var(--hl)", borderRadius: 8 }}><b>Preview only.</b> Tap a demo code to fill it in:
      <div className="flex gap-2 flex-wrap mt-2">{Object.entries(demo).map(([r, c]) => <button key={r} type="button" className="btn" style={{ padding: ".15rem .6rem" }} onClick={() => setCode(c as string)}>{r}</button>)}</div></div>}</div></div>);
}
function Shell({ me, onOut, dark, setDark, brand }: { me: Me; onOut: () => void; dark: boolean; setDark: (b: boolean) => void; brand: Brand }) {
  const [t, d] = ROLE[me.role];
  return (<div className="min-h-screen flex flex-col">
    <header className="surf border-b-2 px-4 py-3 flex items-center gap-3 flex-wrap noprint" style={{ borderColor: "var(--ink)" }}><Logo b={brand} />
      <div className="ml-auto flex items-center gap-2"><span className="hidden sm:inline text-sm" style={lab}>{me.name} · {t}</span>
        <button className="btn" style={{ padding: ".3rem .7rem" }} onClick={() => setDark(!dark)} aria-pressed={dark} aria-label="Toggle dark mode">{dark ? "☀" : "☾"}</button><button className="btn" style={{ padding: ".3rem .8rem" }} onClick={onOut}>Log out</button></div></header>
    <main className="flex-1 ruled margin ml-3 sm:ml-6 pl-4 sm:pl-8 pr-4 sm:pr-6 py-6 sm:py-8">
      {me.role === "admin" ? <Admin /> : me.role === "teacher" ? <Teacher /> : <Parent name={me.name} />}
    </main></div>);
}
export default function App() {
  const [me, setMe] = useState<Me | null>(null); const [ready, setReady] = useState(false);
  const [dark, setD] = useState(() => { try { return localStorage.getItem("mode") === "dark"; } catch { return false; } });
  const setDark = (b: boolean) => { setD(b); try { localStorage.setItem("mode", b ? "dark" : "light"); } catch { /* empty */ } };
  const [brand, setBrand] = useState<Brand>({ school_name: "Results portal", logo: "" });
  const loadBrand = () => api("public").then((b) => { setBrand(b); document.title = b.school_name + " Results"; }).catch(() => {});
  useEffect(() => { loadBrand(); window.addEventListener("brand", loadBrand); return () => window.removeEventListener("brand", loadBrand); }, []);
  useEffect(() => { api("me").then(setMe).catch(() => {}).finally(() => setReady(true)); }, []);
  if (location.pathname === "/setup") return <div data-mode="light" style={{ background: "var(--paper)", color: "var(--ink)" }}><Setup /></div>;
  return (<div className="min-h-screen" data-mode={dark ? "dark" : "light"} style={{ background: "var(--paper)", color: "var(--ink)" }}>
    {!ready ? <div className="p-8" style={lab}>Loading…</div> : me ? <Shell me={me} onOut={async () => { await api("logout", "POST", {}); setMe(null); }} dark={dark} setDark={setDark} brand={brand} /> : <Login onIn={setMe} brand={brand} />}</div>);
}
