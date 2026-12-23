"use client";
import { useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import type { Saved } from "@/db/client";
import { myName, rememberName } from "./form";
import { send, useSend } from "./ui";

/** A mistake is one press away from being put right. */
export function Changes({ rows, here }: { rows: Saved[]; here: boolean }) {
  const { busy, run, status } = useSend(), [ask, setAsk] = useState<number | null>(null), [by, setBy] = useState(""); useEffect(() => setBy(myName()), []);
  if (!rows.length) return <section className="panel"><p>Nothing has been changed yet. Every save shows up here, and you can undo it.</p></section>;
  return <section className="panel changes">{status}<ul className="list">{rows.map((r) => <li key={r.seq}><div><strong>{r.what}</strong><p className="small mute">{r.by}, {new Date(r.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}{r.undone && ". Undone"}</p></div>
    {here && r.can && (ask === r.seq ? <form className="row who" onSubmit={(e) => { e.preventDefault(); rememberName(by); void run(async () => { const x = await send<{ summary: string }>("POST", `undo/${r.seq}`, { by }); setAsk(null); return x.summary; }); }}><label className="small">Your name<input name="by" value={by} required onChange={(e) => setBy(e.target.value)} /></label><button className="btn red" disabled={busy}>Undo it</button><button type="button" className="btn" onClick={() => setAsk(null)}>Keep it</button></form> : <button className="btn" onClick={() => setAsk(r.seq)} aria-label={`Undo: ${r.what}`}><Undo2 size={16} aria-hidden />Undo</button>)}</li>)}</ul></section>;
}
