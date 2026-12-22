"use client";
import Link from "next/link"; import { useRouter } from "next/navigation"; import { useEffect, useRef, useState } from "react"; import { Mic, Square } from "lucide-react"; import { myName, rememberName } from "./form";
export type Slide = { title: string; lines: string[]; ordered?: boolean };
type Take = { url: string; blob: Blob; secs: number; screen: boolean };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export function Present({ slides, record }: { slides: Slide[]; record: boolean }) {
  const router = useRouter();
  const [i, set] = useState(0), s = slides[i], go = (d: number) => set((n) => Math.min(slides.length - 1, Math.max(0, n + d)));
  const [open, setOpen] = useState(false), [secs, setSecs] = useState<number | null>(null), [take, setTake] = useState<Take | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), rec = useRef<MediaRecorder | null>(null), by = useRef("");
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest?.("input,textarea,video,audio,dialog")) return; if (e.key === "ArrowRight" || e.key === "PageDown") set((n) => Math.min(slides.length - 1, n + 1)); if (e.key === "ArrowLeft" || e.key === "PageUp") set((n) => Math.max(0, n - 1)); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [slides.length]);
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
      rec.current = r; r.start(1000); set(0); setSecs(0); setOpen(false);
    } catch (e) { all.forEach((x) => x.getTracks().forEach((t) => t.stop())); setMsg((e as Error).name === "NotAllowedError" ? "The browser did not get permission to record. Allow the microphone, then try again." : (e as Error).name === "NotFoundError" ? "No microphone was found." : "Recording could not start in this browser."); }
  }
  const drop = () => { if (take) URL.revokeObjectURL(take.url); setTake(null); };
  async function save() {
    setBusy(true); const r = await fetch("/api/recordings", { method: "POST", headers: { "content-type": take!.blob.type.split(";")[0], "x-by": encodeURIComponent(by.current), "x-consent": "yes" }, body: take!.blob }).then((x) => x.json(), () => ({ error: "The app is not responding. Your recording is still here, so try again." }));
    setBusy(false); setMsg(r.error ?? `${r.summary}. Find it under Files and backups.`); if (!r.error) { drop(); setOpen(false); router.refresh(); }
  }
  const L = s.ordered ? "ol" : "ul";
  return <div className="pres"><section aria-live="polite"><h1>{s.title}</h1>{s.lines.length > 1 ? <L>{s.lines.map((l) => <li key={l}>{l}</li>)}</L> : <p>{s.lines[0]}</p>}</section>
    {open && secs === null && <div className="recbox panel stack" role="dialog" aria-label="Record">{take ? <><h2>Listen before you save</h2>{take.screen ? <video src={take.url} controls /> : <audio src={take.url} controls />}<p className="small mute">{clock(take.secs)} long, {(take.blob.size / 1048576).toFixed(1)} MB. It stays on this computer.</p><div className="row"><button className="btn red" disabled={busy} onClick={save}>{busy ? "Saving" : "Save recording"}</button><button className="btn" disabled={busy} onClick={drop}>Discard</button></div></>
      : <form className="stack" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); by.current = String(f.get("by")); rememberName(by.current); start(f.get("what") === "screen"); }}><h2>Record this presentation</h2><div className="opts"><label><input type="radio" name="what" value="screen" defaultChecked />Slides and voice</label><label><input type="radio" name="what" value="voice" />Voice only</label></div><label className="f">Presenter<input name="by" required defaultValue={myName()} /></label><label className="check"><input type="checkbox" required /> Everyone who can be heard has agreed to be recorded</label><div className="row"><button className="btn red">Start recording</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div></form>}</div>}
    <footer><Link className="btn" href="/">Exit</Link>{record && (secs !== null ? <button className="btn red" onClick={() => rec.current?.stop()}><Square size={15} aria-hidden />Stop, {clock(secs)}</button> : <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}><Mic size={17} aria-hidden />{take ? "Review recording" : "Record"}</button>)}<span className="small" aria-live="polite">{msg}</span><span className="mute small" style={{ marginLeft: "auto" }}>{i + 1} of {slides.length}</span><button className="btn wide" onClick={() => document.documentElement.requestFullscreen?.()}>Full screen</button><button className="btn" disabled={i === 0} onClick={() => go(-1)}>Back</button><button className="btn red" disabled={i === slides.length - 1} onClick={() => go(1)}>Next</button></footer></div>;
}
