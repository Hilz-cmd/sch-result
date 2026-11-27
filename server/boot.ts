// Startup for the real site: validates settings, creates tables on first start, keeps the admin code in sync, then serves the API.
import { handle } from "./api";
import { pgStore, type Row } from "./store";
import { migrate } from "./migrate";
import { J } from "./util";
// @ts-ignore plain JS shared module
import { hashCode, normalize } from "../shared/codes.js";
export type Q = (text: string, params: any[]) => Promise<Row[]>;
type Env = Record<string, string | undefined>;
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function derive(secret: string, label: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(label)));
}
export const envProblems = (env: Env) => {
  const p: string[] = [];
  if (!env.DATABASE_URL) p.push("DATABASE_URL is missing");
  if (!env.APP_SECRET || env.APP_SECRET.length < 32) p.push("APP_SECRET is missing or shorter than 32 characters");
  if (!env.ADMIN_CODE) p.push("ADMIN_CODE is missing");
  else if (!/^AD[A-Z0-9]{12,}$/.test(normalize(env.ADMIN_CODE))) p.push("ADMIN_CODE must start with AD followed by at least 12 letters or numbers");
  return p;
};
export function createApp(env: Env, makeQ: (url: string) => Q) {
  let ready: Promise<{ st: ReturnType<typeof pgStore>; pepper: string; secret: string }> | null = null;
  const init = async () => {
    const q = makeQ(env.DATABASE_URL!);
    const st = await migrate(q);
    const pepper = await derive(env.APP_SECRET!, "pepper"), secret = await derive(env.APP_SECRET!, "session");
    const h = await hashCode(env.ADMIN_CODE!, pepper), ad = await st.one("users", { role: "admin" });
    if (!ad) await st.insert("users", { role: "admin", name: "Administrator", phone: "", code_hash: h, active: true });
    else if (ad.code_hash !== h || !ad.active) await st.update("users", { id: ad.id }, { code_hash: h, active: true });
    return { st, pepper, secret };
  };
  const start = () => (ready ??= init().catch((e) => { ready = null; throw e; }));
  return async (req: Request, ip: string): Promise<Response> => {
    const problems = envProblems(env);
    if (/\/health\/?$/.test(new URL(req.url).pathname)) {
      const out: any = { problems, database: "unknown", tables: false, admin: false, ok: false };
      if (!problems.length) { try { await start(); out.database = "ok"; out.tables = true; out.admin = true; out.ok = true; } catch (e) { console.error(e); out.database = "unreachable"; } }
      return J(out);
    }
    if (problems.length) return J({ error: "The site isn't set up yet: " + problems.join("; ") + ". Open /setup for help.", setup: true }, 503);
    try { const { st, pepper, secret } = await start(); return await handle(req, { ip, pepper, secret }, st); }
    catch (e) { console.error(e); return J({ error: "The site couldn't reach its database. Open /setup to check.", setup: true }, 503); }
  };
}
