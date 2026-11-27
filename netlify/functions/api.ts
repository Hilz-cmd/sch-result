import { neon } from "@neondatabase/serverless";
import { createApp } from "../../server/boot";
const app = createApp(process.env as any, (url) => { const sql = neon(url); return async (t, p) => (await sql.query(t, p)) as any; });
export default async (req: Request, ctx: any) => app(req, ctx?.ip || req.headers.get("x-nf-client-connection-ip") || "unknown");
export const config = { path: "/api/*" };
