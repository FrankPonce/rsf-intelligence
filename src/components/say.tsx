"use client";
import { useState } from "react";
import { MessageSquare } from "lucide-react";
import { ASKED, RESULTS, type Asked, type Opinion } from "@/domain/lanes";
import { day } from "@/domain/format";
import { myName, rememberName } from "./form";
import { send, useSend } from "./ui";

const told = (s: Opinion) => [...(Object.keys(ASKED) as Asked[]).filter((k) => s.marks[k] !== undefined).map((k) => `${ASKED[k]}: ${s.marks[k] ? "yes" : "no"}`), ...(s.result ? [RESULTS[s.result]] : []), ...(s.note ? [s.note] : [])].join(". ");
/** What the people at RSF think of one find, and what came of it. */
export function Say({ id, title, said }: { id: string; title: string; said?: Opinion }) {
  const { busy, run, status } = useSend(), [m, setM] = useState<Opinion["marks"]>(said?.marks ?? {}), [result, setResult] = useState<string>(said?.result ?? ""), [note, setNote] = useState(said?.note ?? ""), [by, setBy] = useState("");
  return <div className="say">{said && <p className="small">{told(said)}. <span className="mute">{said.by}, {day(said.day)}</span></p>}<details onToggle={(e) => { if (e.currentTarget.open && !by) setBy(myName()); }}><summary><MessageSquare size={16} aria-hidden />{said ? "Change what you said" : "Tell us what you think"}</summary>
    <form onSubmit={(e) => { e.preventDefault(); rememberName(by); void run(async () => (await send<{ summary: string }>("POST", `opinions/${id}`, { by, title, marks: m, result, note })).summary); }}>
      {(Object.keys(ASKED) as Asked[]).map((k) => <div key={k} className="q" role="group" aria-label={ASKED[k]}><span>{ASKED[k]}</span><span className="pickone">{([["Yes", true], ["No", false]] as const).map(([l, v]) => <button type="button" key={l} aria-pressed={m[k] === v} onClick={() => { setM((old) => { const { [k]: was, ...rest } = old; return was === v ? rest : { ...rest, [k]: v }; }); }}>{l}</button>)}</span></div>)}
      <label className="f"><span>What happened so far</span><select value={result} onChange={(e) => setResult(e.target.value)}><option value="">Nothing yet</option>{Object.entries(RESULTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label className="f"><span>Note <em>(optional)</em></span><input value={note} autoComplete="off" onChange={(e) => setNote(e.target.value)} /></label><label className="f"><span>Your name</span><input value={by} required onChange={(e) => setBy(e.target.value)} /></label>
      <div className="row"><button className="btn red" disabled={busy}>Save</button></div>{status}</form></details></div>;
}
