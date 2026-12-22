"use client";
import Link from "next/link"; import { useEffect, useState } from "react";
export type Slide = { title: string; lines: string[]; ordered?: boolean };
export function Present({ slides }: { slides: Slide[] }) {
  const [i, set] = useState(0), s = slides[i], go = (d: number) => set((n) => Math.min(slides.length - 1, Math.max(0, n + d)));
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === "PageDown") set((n) => Math.min(slides.length - 1, n + 1)); if (e.key === "ArrowLeft" || e.key === "PageUp") set((n) => Math.max(0, n - 1)); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [slides.length]);
  const L = s.ordered ? "ol" : "ul";
  return <div className="pres"><section aria-live="polite"><h1>{s.title}</h1>{s.lines.length > 1 ? <L>{s.lines.map((l) => <li key={l}>{l}</li>)}</L> : <p>{s.lines[0]}</p>}</section><footer><Link className="btn" href="/">Exit</Link><span className="mute small" style={{ marginLeft: "auto" }}>{i + 1} of {slides.length}</span><button className="btn" onClick={() => document.documentElement.requestFullscreen?.()}>Full screen</button><button className="btn" disabled={i === 0} onClick={() => go(-1)}>Back</button><button className="btn red" disabled={i === slides.length - 1} onClick={() => go(1)}>Next</button></footer></div>;
}
