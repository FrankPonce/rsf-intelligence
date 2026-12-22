"use client";
import { useState } from "react";
import { send, useSend } from "./ui";
export function Attest({ id }: { id: string }) {
  const { busy, run, status } = useSend();
  return <details><summary className="small mute" style={{ cursor: "pointer", minHeight: 28 }}>Record that you submitted this</summary><form className="row" style={{ alignItems: "end", marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => { await send("POST", `course/${id}`, { by: f.get("by"), link: f.get("link") }); return "Recorded"; }); }}><label className="f">Your name<input name="by" required /></label><label className="f">Link, if there is one<input name="link" type="url" placeholder="https://" /></label><button className="btn" disabled={busy}>Record</button></form>{status}</details>;
}
export function NoteForm() {
  const { busy, run, status } = useSend();
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); run(async () => { await send("POST", "notes", { kind: "note", text: f.get("text") }); el.reset(); return "Note added"; }); }}><label className="f">What did you search, and what did you find or not find?<textarea name="text" rows={3} required /></label><div><button className="btn red" disabled={busy}>Add note</button></div>{status}</form>;
}
type Prev = { changed: { id: string; before: string; after: string }[]; added: number; unchanged: number; problems: string[] };
export function Reimport() {
  const { busy, run, status } = useSend(), [p, setP] = useState<Prev | null>(null);
  return <div className="stack"><div className="row"><button className="btn" disabled={busy} onClick={() => run(async () => { setP(await send<Prev>("POST", "imports", { commit: false })); })}>Check workbook for changes</button>{p && (p.added > 0 || p.changed.length > 0) && <button className="btn red" disabled={busy} onClick={() => run(async () => { await send("POST", "imports", { commit: true }); setP(null); return "Imported. Older versions were kept."; })}>Import changes</button>}</div>
    {p && <p>{p.added} new facts, {p.changed.length} changed, {p.unchanged} unchanged.</p>}{p?.changed.map((c) => <div key={c.id} className="small"><strong>{c.id}</strong><p className="mute">Before: {c.before}</p><p>After: {c.after}</p></div>)}{p?.problems.map((x) => <p className="err" key={x}>{x}</p>)}{status}</div>;
}

export function CheckLink({ id, link }: { id: string; link: string }) {
  const { busy, run, status } = useSend();
  return <div><div className="row"><a className="small" href={link} target="_blank" rel="noreferrer">Submitted link</a><button className="btn" disabled={busy} onClick={() => run(async () => (await send<{ summary: string }>("POST", `links/${id}`, {})).summary)}>Check that others can open it</button></div>{status}</div>;
}
