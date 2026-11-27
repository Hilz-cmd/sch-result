// Works in Node 20+ and in browsers (Web Crypto only).
const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // 31 chars: no 0/O/1/I/L
export const PREFIX = { admin: "AD", teacher: "TE", parent: "PA" };
const LEN = { admin: 12, teacher: 8, parent: 8 };
export const normalize = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export function newCode(role) {
  let s = "";
  while (s.length < LEN[role]) { const b = new Uint8Array(16); crypto.getRandomValues(b); for (const x of b) if (x < 248 && s.length < LEN[role]) s += A[x % 31]; }
  return PREFIX[role] + s;
}
export const pretty = (c) => c.slice(0, 2) + "-" + c.slice(2).match(/.{1,4}/g).join("-");
export async function hashCode(c, pepper) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(normalize(c)));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
