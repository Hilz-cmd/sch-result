import { useEffect, useState } from "react";
import { H, lab, box } from "./ui";
// @ts-ignore plain JS shared module
import { newCode, pretty } from "../shared/codes.js";
const hexSecret = () => { const b = new Uint8Array(32); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); };
const cp = (v: string) => { try { navigator.clipboard.writeText(v); } catch { /* empty */ } };
function Val({ name, v }: { name: string; v: string }) { return <div className="mt-3"><div className="font-bold">{name}</div><div className="flex gap-2 items-center"><code className="field break-all text-sm" style={{ userSelect: "all" }}>{v}</code><button className="btn" onClick={() => cp(v)}>Copy</button></div></div>; }
export default function Setup() {
  const [v] = useState(() => ({ s: hexSecret(), a: pretty(newCode("admin")) })); const [h, setH] = useState<any>(null); const [busy, setBusy] = useState(false);
  const check = () => { setBusy(true); fetch("/api/health").then((r) => r.json()).then(setH).catch(() => setH({ error: true })).finally(() => setBusy(false)); };
  useEffect(check, []);
  const row = (ok: boolean, t: string) => <li style={{ color: ok ? "var(--ok)" : "var(--red)" }}>{ok ? "✓" : "✗"} {t}</li>;
  return (<div className="min-h-screen ruled margin ml-3 sm:ml-6 pl-4 sm:pl-8 pr-4 sm:pr-6 py-6 sm:py-8"><div className="max-w-2xl">
    <H t="Site setup" s="Three values in Netlify and the site is ready. Nothing on this page is stored or sent anywhere." />
    <div className="bg-white border-2 p-5 mb-5" style={box}><h2 className="text-xl font-extrabold">1. Add these in Netlify</h2>
      <p className="text-sm mt-1" style={lab}>Site configuration, then Environment variables, then Add a variable. Use the names exactly. Save these two values somewhere safe.</p>
      <div className="mt-2 text-sm"><b>DATABASE_URL</b>: in Neon, click Connect, tick Pooled connection, copy the string starting with postgresql://</div>
      <Val name="APP_SECRET" v={v.s} /><Val name="ADMIN_CODE" v={v.a} />
      <p className="text-sm mt-3 font-semibold" style={{ color: "var(--red)" }}>Never change APP_SECRET after teachers and parents have codes: every code would stop working. ADMIN_CODE is your admin login; change it in Netlify any time to get a new one.</p></div>
    <div className="bg-white border-2 p-5 mb-5" style={box}><h2 className="text-xl font-extrabold">2. Redeploy</h2><p className="text-sm mt-1" style={lab}>In Netlify: Deploys, Trigger deploy, Clear cache and deploy site. Then press Check below.</p></div>
    <div className="bg-white border-2 p-5" style={box}><h2 className="text-xl font-extrabold">3. Check</h2>
      {!h ? <p style={lab}>Checking…</p> : h.error ? <p style={{ color: "var(--red)" }}>The site's server isn't answering yet. Wait for the Netlify deploy to finish, then check again.</p> :
        <ul className="mt-2">{row(!h.problems?.some((p: string) => p.startsWith("DATABASE")), "DATABASE_URL is set")}{row(!h.problems?.some((p: string) => p.startsWith("APP_SECRET")), "APP_SECRET is set")}{row(!h.problems?.some((p: string) => p.startsWith("ADMIN_CODE")), "ADMIN_CODE is set and valid")}{row(h.database === "ok", "Connected to the database")}{row(!!h.ok, "Tables and admin account ready")}</ul>}
      {h?.problems?.length > 0 && <p className="text-sm mt-2" style={{ color: "var(--red)" }}>{h.problems.join(". ")}.</p>}
      {h?.ok && <p className="mt-3 font-bold" style={{ color: "var(--ok)" }}>All set. <a href="/" style={{ textDecoration: "underline" }}>Go to the login page</a> and use your ADMIN_CODE.</p>}
      <button className="btn mt-3" onClick={check} disabled={busy}>{busy ? "Checking…" : "Check again"}</button></div></div></div>);
}
