"use client";
import { useMemo } from "react";
import type { Prospect } from "@/db/queries";
import { chain } from "@/domain/ties";
const W = 1080, X = [90, 390, 690, 990], R = 46;
/** Reads left to right: RSF, who might help, then the organization. Solid lines have evidence; dashed lines are unproven. */
export function Network({ items, selected, onPick }: { items: Prospect[]; selected: string | null; onPick: (id: string) => void }) {
  const { rows, h } = useMemo(() => { const rows = items.filter((p) => p.edges.length && p.cohort === "institution").map((p) => ({ ...p, edges: chain(p.edges) })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)); return { rows, h: Math.max(rows.length * R * 1.35 + 70, 300) }; }, [items]);
  const none = items.filter((p) => !p.edges.length && p.cohort === "institution"), cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  if (!rows.length) return <div style={{ padding: 24 }}><p>No routes match these filters.</p></div>;
  return <div style={{ padding: 16 }}>
    <div className="row small mute" style={{ gap: 22, marginBottom: 6 }}><span><svg width="34" height="8" aria-hidden><path d="M0 4h34" stroke="#57c07a" strokeWidth="3" /></svg> Documented or confirmed</span><span><svg width="34" height="8" aria-hidden><path d="M0 4h34" stroke="#a5a5a8" strokeWidth="2" strokeDasharray="5 5" /></svg> Reported or possible</span></div>
    <svg viewBox={`0 0 ${W} ${h}`} width="100%" style={{ minWidth: 700 }} role="group" aria-label="Routes from RSF to each organization">
      {rows.map((p, i) => {
        const y = 40 + i * R * 1.35, mids = p.edges.slice(0, -1).map((e) => e.to_node), xs = [X[0], ...mids.map((_, k) => X[k + 1]), X[3]];
        return <g key={p.id}>
          {p.edges.map((e, k) => { const ok = e.state === "documented" || e.state === "confirmed", y0 = k === 0 ? h / 2 : y; return <path key={e.id} d={`M${xs[k]} ${y0}C${(xs[k] + xs[k + 1]) / 2} ${y0} ${(xs[k] + xs[k + 1]) / 2 - 30} ${y} ${xs[k + 1]} ${y}`} fill="none" stroke={e.state === "declined" ? "#ef4037" : ok ? "#57c07a" : selected === p.id ? "#fff" : "#77777b"} strokeWidth={ok || selected === p.id ? 2.5 : 1.4} strokeDasharray={ok ? undefined : "5 5"}><title>{`${e.from_node} ${e.verb} ${e.to_node}: ${e.state}`}</title></path>; })}
        </g>;
      })}
      {rows.map((p, i) => {
        const y = 40 + i * R * 1.35, mids = p.edges.slice(0, -1).map((e) => e.to_node), xs = [X[0], ...mids.map((_, k) => X[k + 1]), X[3]];
        return <g key={p.id}>
          {mids.map((m, k) => <g key={k}><rect x={X[k + 1] - 120} y={y - 17} width={240} height={34} rx={8} fill="#1c1c1e" stroke="#4a4a4d" /><text x={X[k + 1]} y={y + 5} textAnchor="middle" fill="#e8e6e4" fontSize={13}>{cut(m, 35)}<title>{m}</title></text></g>)}
          <g role="button" tabIndex={0} aria-pressed={selected === p.id} aria-label={p.name} style={{ cursor: "pointer" }} onClick={() => onPick(p.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(p.id); } }}>
            <rect x={X[3] - 130} y={y - 23} width={215} height={46} rx={9} fill={selected === p.id ? "#3a1715" : "#141415"} stroke={selected === p.id || p.rank ? "#ef4037" : "#6b6b6e"} strokeWidth={selected === p.id ? 2.5 : 1.2} />
            <foreignObject x={X[3] - 124} y={y - 22} width={203} height={44} style={{ pointerEvents: "none" }}><div style={{ height: 44, display: "grid", placeItems: "center", textAlign: "center", font: "600 13px/1.2 var(--body)" }}>{p.name}</div></foreignObject></g>
        </g>;
      })}
      <circle cx={X[0]} cy={h / 2} r={42} fill="#d42c25" /><text x={X[0]} y={h / 2 + 7} textAnchor="middle" fill="#fff" fontSize={22} fontWeight={700}>RSF</text>
    </svg>
    {!!none.length && <p className="small mute">No route found: {none.map((p) => p.name).join(", ")}.</p>}
  </div>;
}
