"use client";
import { useId, useState } from "react";
import type { Question } from "@/db/queries";
import { choices, type Choice } from "@/domain/answers";
import { myName, rememberName } from "./form";
import { send, useSend } from "./ui";

const Opts = ({ name, legend, options }: { name: string; legend: string; options: [string, string][] }) => <fieldset><legend>{legend}</legend><div className="opts">{options.map(([v, l]) => <label key={v}><input type="radio" name={name} value={v} required />{l}</label>)}</div></fieldset>;
const YNU: [string, string][] = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];

/** One press picks the answer and says at once what it would change. Saving takes a name, so it is clear who knows. */
export function Answer({ q }: { q: Question }) {
  const [pick, setPick] = useState<Choice | null>(null), [again, setAgain] = useState(false), { busy, run, status } = useSend(), id = useId();
  const answered = q.status === "answered", sponsor = !["gate", "route", "event"].includes(q.kind);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div><strong>{q.text}</strong><p className="small mute">{answered ? `Answered by ${q.answered_by}. ${[q.answer?.evidence, q.answer?.contribution].filter(Boolean).join(" ")}` : q.why}</p></div>
      {answered && !again ? <div className="edits"><button className="btn" onClick={() => setAgain(true)}>Change answer</button></div>
        : <div className="edits pickone" role="group" aria-label="Answer">{choices(q.kind, q.org).map((c) => <button key={c.value} type="button" aria-pressed={pick?.value === c.value} aria-controls={id} onClick={() => setPick(pick?.value === c.value ? null : c)}>{c.label}</button>)}</div>}
      {pick && <form id={id} className="stack" onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)); rememberName(String(f.by ?? ""));
        run(async () => { await send("POST", `questions/${q.id}`, { ...f, [sponsor ? "participated" : "result"]: pick.value }); return `Saved. ${pick.then}`; }).then((ok) => { if (ok) { setPick(null); setAgain(false); } });
      }}>
        <p className="whatif" role="status">{pick.then}</p>
        {sponsor && <Opts name="followUp" legend="Would they welcome hearing from RSF?" options={YNU} />}
        {sponsor && pick.value === "yes" && <><label className="f">What did they give, if known?<input name="contribution" autoComplete="off" /></label><label className="f">Who arranged it?<input name="coordinator" autoComplete="off" /></label></>}
        {!sponsor && <label className="f">How do you know?<textarea name="evidence" rows={2} required={q.kind === "gate" && !pick.open} /></label>}
        <label className="f">Your name<input name="by" required autoComplete="off" defaultValue={myName()} /></label>
        <label className="f">Who can see this note?<select name="visibility"><option value="internal">RSF team</option><option value="confidential">Confidential, never used in drafts</option></select></label>
        <div className="row"><button className="btn red" disabled={busy}>Save answer</button><button type="button" className="btn" onClick={() => setPick(null)}>Cancel</button></div>
      </form>}
      {status}
    </div>
  );
}

export function ActionForm({ id, owner, due, status: st }: { id: string; owner: string | null; due: string | null; status: string }) {
  const { busy, run, status } = useSend();
  if (st === "waiting" || st === "suppressed") return null;
  return <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => { await send("PATCH", `actions/${id}`, { owner: f.get("owner"), due: f.get("due") || null }); return "Follow-up assigned"; }); }}>
    <div className="row" style={{ alignItems: "end" }}>
      <label className="f" style={{ flex: "1 1 130px" }}>Owner<input name="owner" defaultValue={owner ?? ""} placeholder="Not assigned" /></label>
      <label className="f" style={{ flex: "1 1 130px" }}>Due<input name="due" type="date" defaultValue={due ?? ""} /></label>
    </div>
    <div className="row"><button className="btn" disabled={busy}>Assign follow-up</button>
      <button type="button" className="btn" disabled={busy} onClick={() => run(async () => { await send("PATCH", `actions/${id}`, { status: st === "done" ? "open" : "done" }); return st === "done" ? "Reopened" : "Marked done"; })}>{st === "done" ? "Reopen" : "Mark done"}</button></div>{status}
  </form>;
}
