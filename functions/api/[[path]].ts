// Cloudflare Pages Function: serves everything under /api/*. (Netlify uses netlify/functions/api.ts instead.)
import { neon } from "@neondatabase/serverless";
import { createApp } from "../../server/boot";
let app: ReturnType<typeof createApp> | null = null;
export const onRequest = async (ctx: any) => {
  app ||= createApp(ctx.env, (url) => { const sql = neon(url); return async (t, p) => (await sql.query(t, p)) as any; });
  return app(ctx.request, ctx.request.headers.get("CF-Connecting-IP") || "unknown");
};
