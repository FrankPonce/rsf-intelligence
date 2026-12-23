"use client";
import Link from "next/link"; import dynamic from "next/dynamic"; import { useRouter } from "next/navigation"; import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"; import { Mic, Square } from "lucide-react"; import { myName, rememberName } from "./form"; import type { Look, Pin } from "./present-map";
const Stage = dynamic(() => import("./present-map"), { ssr: false });
type Shot = { file: string; caption?: string; aim: string };
export type Slide = { kind: "cover"; title: string; sub: string } | { kind: "order"; title: string; rows: { n: number; name: string; need: string }[] } | { kind: "start"; title: string; rows: { who: string; what: string }[] } | { kind: "close"; title: string; rows: string[] }
  | { kind: "org"; n: number; title: string; need: string; place: string; photo: Shot; verb: string; ask: string; because: string; size: string; sized: string; next: { label: string; day: string } | null; why: string; open: string[] };
/** How many presses a slide takes before the next one. */
const steps = (s: Slide) => (s.kind === "cover" ? 1 : s.kind === "org" ? (s.why || s.open.length ? 3 : 2) : s.rows.length);
type Take = { url: string; blob: Blob; secs: number; screen: boolean };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export function Present({ slides, pins, record }: { slides: Slide[]; pins: Pin[]; record: boolean }) {
  const router = useRouter();
  const [at, setAt] = useState({ i: 0, step: 1, from: -1, dir: 1 }), { i, step } = at, [quiet, setQuiet] = useState(false);
  const go = useCallback((d: number) => setAt((a) => { const last = steps(slides[a.i]); if (d > 0) return a.step < last ? { ...a, step: a.step + 1 } : a.i < slides.length - 1 ? { i: a.i + 1, step: 1, from: a.i, dir: 1 } : a; return a.step > 1 ? { ...a, step: a.step - 1 } : a.i > 0 ? { i: a.i - 1, step: steps(slides[a.i - 1]), from: a.i, dir: -1 } : a; }), [slides]);
  const jump = (n: number) => setAt((a) => (n === a.i ? { ...a, step: 1 } : { i: n, step: 1, from: a.i, dir: n > a.i ? 1 : -1 }));
  const [open, setOpen] = useState(false), [secs, setSecs] = useState<number | null>(null), [take, setTake] = useState<Take | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), rec = useRef<MediaRecorder | null>(null), by = useRef("");
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || t.closest?.("input,textarea,video,audio,dialog,[role=dialog]")) return; const press = t.closest?.("button,a"); if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !press)) { e.preventDefault(); go(1); } else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); } else if (e.key === "f" || e.key === "F") full(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [go]);
  // The place in the talk lives in the address, so a refresh does not lose it.
  useEffect(() => { const m = location.hash.match(/^#(\d+)\.(\d+)$/); if (!m) return; const n = Math.min(slides.length, Math.max(1, +m[1])) - 1; setAt({ i: n, step: Math.min(steps(slides[n]), Math.max(1, +m[2])), from: -1, dir: 1 }); }, [slides]);
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } history.replaceState(history.state, "", `#${i + 1}.${step}`); }, [i, step]);
  // On a full screen or in a recording the buttons step aside until the mouse moves.
  useEffect(() => { let t = 0; const wake = () => { setQuiet(false); clearTimeout(t); if (document.fullscreenElement || secs !== null) t = window.setTimeout(() => setQuiet(true), 2200); }; wake(); addEventListener("pointermove", wake); addEventListener("focusin", wake); document.addEventListener("fullscreenchange", wake); return () => { clearTimeout(t); removeEventListener("pointermove", wake); removeEventListener("focusin", wake); document.removeEventListener("fullscreenchange", wake); }; }, [secs !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (secs === null && !take) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [secs, take]);
  // Leaving the page must never leave a microphone on.
  useEffect(() => () => { rec.current?.stream.getTracks().forEach((t) => t.stop()); }, []);
  async function start(screen: boolean) {
    setMsg(""); const all: MediaStream[] = [];
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); all.push(mic);
      const view = screen ? await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false, preferCurrentTab: true } as DisplayMediaStreamOptions) : null; if (view) all.push(view);
      const stream = new MediaStream([...(view?.getVideoTracks() ?? []), ...mic.getAudioTracks()]), type = screen ? "video/webm" : "audio/webm", r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 96_000 }), parts: Blob[] = [], t0 = Date.now(), tick = setInterval(() => setSecs((Date.now() - t0) / 1000), 500);
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => { clearInterval(tick); all.forEach((x) => x.getTracks().forEach((t) => t.stop())); rec.current = null; const blob = new Blob(parts, { type }); setSecs(null); if (blob.size) { setTake({ blob, url: URL.createObjectURL(blob), secs: (Date.now() - t0) / 1000, screen }); setOpen(true); } else setMsg("Nothing was recorded."); };
      view?.getVideoTracks()[0].addEventListener("ended", () => { if (r.state !== "inactive") r.stop(); });
      rec.current = r; r.start(1000); setAt({ i: 0, step: 1, from: -1, dir: 1 }); setSecs(0); setOpen(false);
    } catch (e) { all.forEach((x) => x.getTracks().forEach((t) => t.stop())); setMsg((e as Error).name === "NotAllowedError" ? "The browser did not get permission to record. Allow the microphone, then try again." : (e as Error).name === "NotFoundError" ? "No microphone was found." : "Recording could not start in this browser."); }
  }
  const drop = () => { if (take) URL.revokeObjectURL(take.url); setTake(null); };
  async function save() {
    setBusy(true); const r = await fetch("/api/recordings", { method: "POST", headers: { "content-type": take!.blob.type.split(";")[0], "x-by": encodeURIComponent(by.current), "x-consent": "yes" }, body: take!.blob }).then((x) => x.json(), () => ({ error: "The app is not responding. Your recording is still here, so try again." }));
    setBusy(false); setMsg(r.error ?? `${r.summary}. Find it under Files and backups.`); if (!r.error) { drop(); setOpen(false); router.refresh(); }
  }
  const s = slides[i], was = at.from >= 0 ? slides[at.from] : null, look: Look = s.kind === "org" ? (pins.some((p) => p.n === s.n) ? s.n : "all") : s.kind === "order" ? "all" : s.kind === "close" ? "end" : "coast";
  return <div className={`pres ${quiet ? "quiet" : ""}`}><Stage pins={pins} look={look} shown={s.kind === "order" ? s.rows[step - 1].n : 99} /><div className="scrim" aria-hidden />
    <div key={i} className={`wipe ${was ? (at.dir > 0 ? "fwd" : "back") : "open"}`}>{was && <div className="out" aria-hidden inert><Face s={was} step={at.dir > 0 ? steps(was) : 1} /></div>}<div className="in" aria-live="polite"><Face s={s} step={step} live /></div><i className="slash" aria-hidden /></div>
    {open && secs === null && <div className="recbox panel stack" role="dialog" aria-label="Record">{take ? <><h2>Listen before you save</h2>{take.screen ? <video src={take.url} controls /> : <audio src={take.url} controls />}<p className="small mute">{clock(take.secs)} long, {(take.blob.size / 1048576).toFixed(1)} MB. It stays on this computer.</p><div className="row"><button className="btn red" disabled={busy} onClick={save}>{busy ? "Saving" : "Save recording"}</button><button className="btn" disabled={busy} onClick={drop}>Discard</button></div></>
      : <form className="stack" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); by.current = String(f.get("by")); rememberName(by.current); start(f.get("what") === "screen"); }}><h2>Record this presentation</h2><div className="opts"><label><input type="radio" name="what" value="screen" defaultChecked />Slides and voice</label><label><input type="radio" name="what" value="voice" />Voice only</label></div><label className="f">Presenter<input name="by" required defaultValue={myName()} /></label><label className="check"><input type="checkbox" required /> Everyone who can be heard has agreed to be recorded</label><div className="row"><button className="btn red">Start recording</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div></form>}</div>}
    <footer><Link className="btn" href="/">Exit</Link>{record && (secs !== null ? <button className="btn red" onClick={() => rec.current?.stop()}><Square size={15} aria-hidden />Stop, {clock(secs)}</button> : <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}><Mic size={17} aria-hidden />{take ? "Review recording" : "Record"}</button>)}<span className="small" aria-live="polite">{msg}</span><nav aria-label="Slides">{slides.map((x, n) => <button key={x.title} aria-label={`Slide ${n + 1}: ${x.title}`} aria-current={n === i ? "step" : undefined} onClick={() => jump(n)}><i style={{ transform: `scaleX(${n < i ? 1 : n > i ? 0 : step / steps(x)})` }} /></button>)}</nav><button className="btn wide" onClick={full}>Full screen</button><button className="btn" disabled={i === 0 && step === 1} onClick={() => go(-1)}>Back</button><button className="btn red" disabled={i === slides.length - 1 && step === steps(s)} onClick={() => go(1)}>Next</button></footer></div>;
}
const full = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
/** Each word rises out of its own line, once, then stays still while it is read. */
const Words = ({ t }: { t: string }) => <>{t.split(" ").map((w, n) => <span key={n}><span className="w"><span style={{ "--n": n } as React.CSSProperties}>{w}</span></span> </span>)}</>;
/** Money runs up to its real figure the moment it appears. */
function Figure({ t, run }: { t: string; run: boolean }) {
  const el = useRef<HTMLElement>(null);
  useEffect(() => { const e = el.current; if (!e || !run || !/\d/.test(t) || matchMedia("(prefers-reduced-motion: reduce)").matches) return; let raf = 0; const t0 = performance.now(), f = (now: number) => { const k = Math.min(1, (now - t0) / 1100), v = 1 - (1 - k) ** 4; e.textContent = k === 1 ? t : t.replace(/\$?[\d,]+/g, (x) => (x[0] === "$" ? "$" : "") + Math.round(+x.replace(/[$,]/g, "") * v).toLocaleString("en-US")); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => { cancelAnimationFrame(raf); e.textContent = t; }; }, [t, run]);
  return <strong ref={el} aria-label={t}>{t}</strong>;
}
/** Words sit in the middle of the slide. When there are more of them than the screen is tall, they shrink to fit instead of running off the top. */
function Copy({ step, children }: { step: number; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = box.current!, fit = () => { const inner = el.firstElementChild as HTMLElement, gap = parseFloat(getComputedStyle(inner).rowGap) || 0; let h = 0, n = 0; for (const c of inner.children as Iterable<HTMLElement>) { if (c.classList.contains("fold2")) { if (!c.classList.contains("on")) continue; h += (c.firstElementChild as HTMLElement).scrollHeight; } else h += c.offsetHeight; n++; } h += gap * Math.max(0, n - 1); setK(Math.min(1, (el.clientHeight - innerHeight * 0.05) / Math.max(1, h))); };
    fit(); const o = new ResizeObserver(fit); o.observe(el); document.fonts?.ready.then(fit); return () => o.disconnect();
  }, [step]);
  return <div className="copy" ref={box}><div className="fit" style={{ transform: `scale(${k})` }}>{children}</div></div>;
}
function Face({ s, step, live }: { s: Slide; step: number; live?: boolean }) {
  const on = (n: number) => `beat ${step >= n ? "on" : ""}`;
  // eslint-disable-next-line @next/next/no-img-element
  const photo = (p: Shot) => <div className={`cut ${s.kind === "org" && step > 1 ? "aside" : ""}`}><img src={`/photos/${p.file}.jpg`} alt={p.caption ?? ""} style={{ objectPosition: p.aim }} />{p.caption && <p>{p.caption}</p>}</div>;
  if (s.kind === "cover") return <section className="f-cover">{photo({ file: "hero", aim: "50% 30%" })}<Copy step={step}><h1><Words t={s.title} /></h1><p>{s.sub}</p></Copy></section>;
  if (s.kind === "order") return <section className="f-order"><Copy step={step}><h1><Words t={s.title} /></h1><ol>{s.rows.map((r, n) => <li key={r.name} className={`${on(n + 1)} ${step === n + 1 ? "now" : ""}`} aria-hidden={step < n + 1}><b>{r.n}</b><span><strong>{r.name}</strong>{r.need && <em>{r.need}</em>}</span></li>)}</ol></Copy></section>;
  if (s.kind === "start") return <section className="f-order f-start"><Copy step={step}><h1><Words t={s.title} /></h1><ol>{s.rows.map((r, n) => <li key={r.who + r.what} className={`${on(n + 1)} ${step === n + 1 ? "now" : ""}`} aria-hidden={step < n + 1}><b>{n + 1}</b><span><strong>{r.who}</strong><em>{r.what}</em></span></li>)}</ol></Copy></section>;
  if (s.kind === "close") return <section className="f-close">{photo({ file: "reggie", aim: "32% 50%" })}<Copy step={step}><h1><Words t={s.title} /></h1><ul>{s.rows.map((r, n) => <li key={r} className={on(n + 1)} aria-hidden={step < n + 1}>{r}</li>)}</ul></Copy></section>;
  return <section className="f-org">{photo(s.photo)}<Copy step={step}><h1 className={s.title.length > 24 ? "long" : ""}><b>{s.n}</b><span><Words t={s.title} /></span></h1><p className="need">{[s.need, s.place].filter(Boolean).join(", ")}</p>
    <div className={`fold2 ${on(1)}`}><div><p className="lbl">First move: {s.verb[0].toLowerCase() + s.verb.slice(1)}</p><p className="ask">{s.ask}</p>{s.because && <p className="because">{s.because}</p>}</div></div>
    <div className={`fold2 ${on(2)}`} aria-hidden={step < 2}><dl><div><dt>{s.sized}</dt><dd><Figure t={s.size} run={!!live && step >= 2} /></dd></div>{s.next && <div><dt>{s.next.label}</dt><dd><strong>{s.next.day}</strong></dd></div>}</dl></div>
    {(s.why || !!s.open.length) && <div className={`fold2 ${on(3)}`} aria-hidden={step < 3}><div>{s.why && <p className="case">{s.why}</p>}{s.open.map((o) => <p key={o} className="ask1">{o}</p>)}</div></div>}</Copy></section>;
}
