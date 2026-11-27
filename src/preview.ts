// Live-preview shim: runs the real API handlers in the browser against an in-memory store.
import { memStore } from "../server/store";
import { handle } from "../server/api";
import { seed } from "../server/seed";
const st = memStore();
const cx = { ip: "preview", pepper: "preview-pepper", secret: "preview-secret-preview-secret-preview-32", preview: true };
export const ready = seed(st, cx).then((c) => { (window as any).__demo = c; });
let token = "";
const real = window.fetch.bind(window);
window.fetch = (async (input: any, init: any = {}) => {
  const u = typeof input === "string" ? input : input.url;
  if (!u.startsWith("/api/")) return real(input, init);
  await ready;
  const h = new Headers(init.headers || {}); if (token) h.set("x-session", token);
  const res = await handle(new Request("https://preview.local" + u, { method: init.method || "GET", headers: h, body: init.body }), cx, st);
  const t = res.headers.get("x-session"); if (t !== null) token = t === "clear" ? "" : t;
  return res;
}) as any;
