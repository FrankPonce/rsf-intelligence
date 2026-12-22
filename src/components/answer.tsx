"use client";
import { useId, useState } from "react";
import type { Question } from "@/db/queries";
import { send, useSend } from "./ui";

const Opts = ({ name, legend, options }: { name: string; legend: string; options: [string, string][] }) => <fieldset><legend>{legend}</legend><div className="opts">{options.map(([v, l]) => <label key={v}><input type="radio" name={name} value={v} required />{l}</label>)}</div></fieldset>;
const YNU: [string, string][] = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];

export function Answer({ q, start = false }: { q: Question; start?: boolean }) {
  const [open, setOpen] = useState(start), { busy, run, status } = useSend(), id = useId();
  const answered = q.status === "answered";
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div><strong>{q.text}</strong><p className="small mute">{answered ? `Answered by ${q.answered_by}. ${[q.answer?.evidence, q.answer?.contribution].filter(Boolean).join(" ")}` : q.why}</p></div>
      {!open && <div className="edits"><button className="btn" aria-expanded={false} aria-controls={id} onClick={() => setOpen(true)}>{answered ? "Change answer" : "Record an answer"}</button></div>}
      {open && <form id={id} className="stack" onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => { const r = await send<{ summary: string }>("POST", `questions/${q.id}`, f); return r.summary; }).then((ok) => { if (ok) setOpen(false); });
      }}>
        {q.kind === "sponsor" ? <>
          <Opts name="participated" legend="Did they take part?" options={YNU} />
          <label className="f">What did they contribute, if known?<input name="contribution" /></label>
          <label className="f">Who arranged it?<input name="coordinator" /></label>
          <Opts name="followUp" legend="Would they welcome a follow-up?" options={YNU} />
        </> : <>
          <Opts name="result" legend="Answer" options={q.kind === "gate" ? [["pass", "Yes, met"], ["fail", "No, not met"], ["unresolved", "Still checking"]] : q.kind === "route" ? [["confirmed", "Yes, confirmed"], ["declined", "No"]] : [["yes", "Yes"], ["no", "Not yet"]]} />
          <label className="f">How do you know?<textarea name="evidence" rows={2} /></label>
        </>}
        <label className="f">Who confirmed this?<input name="by" required autoComplete="off" /></label>
        <label className="f">Who can see this note?<select name="visibility"><option value="internal">RSF team</option><option value="confidential">Confidential, never used in drafts</option></select></label>
        <div className="row"><button className="btn red" disabled={busy}>Save answer</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div>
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
