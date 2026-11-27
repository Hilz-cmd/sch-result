import { useId } from "react";
// Prize-day rosette for the report card: pleated fabric, milled metal medal, notched tails.
type Tier = { fd: [string, string]; fl: [string, string]; rim: [string, string, string]; face: [string, string, string]; ink: string };
const TIERS: Record<string, Tier> = {
  gold: { fd: ["#A87B12", "#DDB63F"], fl: ["#D4AF37", "#F5E29A"], rim: ["#7A5B10", "#F7E7A6", "#A8802A"], face: ["#FFF6D0", "#EBC85A", "#B98B1F"], ink: "#4A3407" },
  silver: { fd: ["#6E7986", "#AAB3BE"], fl: ["#B7BFC9", "#EAEEF3"], rim: ["#6B7580", "#F6F8FA", "#98A2AE"], face: ["#FFFFFF", "#D6DCE3", "#929CA9"], ink: "#2B323A" },
  bronze: { fd: ["#7D4424", "#B87650"], fl: ["#C58355", "#EDBE98"], rim: ["#6F3D1E", "#F2CDAA", "#9C5F38"], face: ["#FADDC3", "#D79862", "#9A5C34"], ink: "#3B1D0B" },
  blue: { fd: ["#1B4684", "#3272B8"], fl: ["#4283D2", "#A3C8F6"], rim: ["#6B7A8F", "#F4F7FB", "#9AA9BD"], face: ["#FFFFFF", "#DEE8F5", "#9FB5CF"], ink: "#0F2A4D" },
};
const ord = (n: number) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]);
const scallop = (n: number, r: number, amp: number, rot: number) => {
  const pt = (a: number, rr: number) => `${(rr * Math.cos(a)).toFixed(2)} ${(rr * Math.sin(a)).toFixed(2)}`;
  let d = `M${pt(rot, r)}`;
  for (let i = 0; i < n; i++) { const a0 = rot + (2 * Math.PI * i) / n, a1 = rot + (2 * Math.PI * (i + 1)) / n; d += ` Q${pt((a0 + a1) / 2, r + amp * 2)} ${pt(a1, r)}`; }
  return d + "Z";
};
const N = 22;
const PLEATS = Array.from({ length: N }, (_, i) => { const a = (2 * Math.PI * i) / N + Math.PI / N; return [Math.cos(a) * 25, Math.sin(a) * 25, Math.cos(a) * 36, Math.sin(a) * 36]; });
export const bandOf = (avg: number) => (avg >= 70 ? "Distinction" : avg >= 60 ? "Merit" : avg >= 50 ? "Credit" : avg >= 45 ? "Pass" : "Developing");
export function Badge({ pos, avg, n }: { pos: number; avg: number; n: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ""), k = pos === 1 ? "gold" : pos === 2 ? "silver" : pos === 3 ? "bronze" : pos <= 10 ? "blue" : null, T = k ? TIERS[k] : null;
  const num = String(pos), suf = ord(pos).slice(num.length), serif = "Newsreader, Georgia, 'Times New Roman', serif";
  return (<div className="text-center shrink-0" style={{ width: 96 }}>
    <svg viewBox="-46 -46 92 126" width="84" height="115" role="img" aria-label={`Position ${ord(pos)} of ${n}`}>
      {T ? <>
        <defs>
          <linearGradient id={id + "fd"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={T.fd[1]} /><stop offset="1" stopColor={T.fd[0]} /></linearGradient>
          <linearGradient id={id + "fl"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={T.fl[1]} /><stop offset="1" stopColor={T.fl[0]} /></linearGradient>
          <linearGradient id={id + "rim"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={T.rim[1]} /><stop offset=".55" stopColor={T.rim[2]} /><stop offset="1" stopColor={T.rim[0]} /></linearGradient>
          <radialGradient id={id + "face"} cx=".35" cy=".28" r=".95"><stop offset="0" stopColor={T.face[0]} /><stop offset=".6" stopColor={T.face[1]} /><stop offset="1" stopColor={T.face[2]} /></radialGradient>
          <linearGradient id={id + "tail"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={T.fl[0]} /><stop offset="1" stopColor={T.fd[0]} /></linearGradient>
        </defs>
        <path d="M-15 16 L-29 77 L-18 69 L-8 80 L1 22 Z" fill={`url(#${id}tail)`} /><path d="M15 16 L29 77 L18 69 L8 80 L-1 22 Z" fill={`url(#${id}tail)`} />
        <path d="M-15 16 L-23 53 L-9 24 Z" fill="#000" fillOpacity=".16" /><path d="M15 16 L23 53 L9 24 Z" fill="#000" fillOpacity=".16" />
        <path d={scallop(N, 34, 4.2, 0)} fill={`url(#${id}fd)`} />
        <path d={scallop(N, 29, 3.8, Math.PI / N)} fill={`url(#${id}fl)`} />
        {PLEATS.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={p[2]} y2={p[3]} stroke="#000" strokeOpacity=".16" strokeWidth=".7" strokeLinecap="round" />)}
        <circle cy="1.4" r="24.5" fill="#000" fillOpacity=".2" />
        <circle r="24" fill={`url(#${id}rim)`} />
        <circle r="22.4" fill="none" stroke={T.rim[0]} strokeOpacity=".55" strokeWidth="1.3" strokeDasharray=".9 1.5" />
        <circle r="19.6" fill={`url(#${id}face)`} stroke={T.rim[0]} strokeOpacity=".5" strokeWidth=".7" />
        <path d="M-15 -8 A16.5 16.5 0 0 1 8 -15" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
        <path d="M0 -15.6 l1.1 2.5 2.7 .3 -2 1.8 .6 2.7 -2.4 -1.4 -2.4 1.4 .6 -2.7 -2 -1.8 2.7 -.3z" fill={T.ink} fillOpacity=".7" />
        <text y="8" textAnchor="middle" fontFamily={serif} fontWeight="700" fill={T.ink}><tspan fontSize="22">{num}</tspan><tspan fontSize="10" dy="-8">{suf}</tspan></text>
      </> : <g transform="translate(0 12)">
        <circle r="33" fill="#FFFDF8" stroke="#14284B" strokeWidth="2.2" />
        <circle r="30.4" fill="none" stroke="#14284B" strokeOpacity=".7" strokeWidth="1.3" strokeDasharray=".9 1.8" />
        <circle r="27.5" fill="none" stroke="#14284B" strokeWidth=".8" />
        <path d="M0 -21 l1.1 2.5 2.7 .3 -2 1.8 .6 2.7 -2.4 -1.4 -2.4 1.4 .6 -2.7 -2 -1.8 2.7 -.3z" fill="#14284B" fillOpacity=".55" />
        <text y="6" textAnchor="middle" fontFamily={serif} fontWeight="700" fill="#14284B"><tspan fontSize="22">{num}</tspan><tspan fontSize="10" dy="-8">{suf}</tspan></text>
        <text y="21" textAnchor="middle" fontSize="8" fill="#5B6B88" fontFamily="Bricolage Grotesque, system-ui, sans-serif">of {n}</text>
      </g>}
    </svg>
    <div className="text-xs font-bold" style={{ color: "#14284B" }}>{bandOf(avg)}</div><div className="text-xs" style={{ color: "#5B6B88" }}>Average {avg}</div></div>);
}
