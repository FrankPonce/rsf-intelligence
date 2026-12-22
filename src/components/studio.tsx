"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Lock, LockOpen } from "lucide-react";
import type { Prospect } from "@/db/queries";
import type { DraftRow } from "@/db/mutations";
import { FORMATS, type Format } from "@/domain/compose";
import { ClaimCard } from "./dossier";
import { Head, send, useSend } from "./ui";
type Out = { id: string; file: string; reused: boolean };
export function Studio({ ps, p, format, draft }: { ps: Prospect[]; p: Prospect | null; format: Format; draft: DraftRow | null }) {
  const router = useRouter(), f = FORMATS.find((x) => x.key === format)!, off = p?.action?.status === "suppressed" && f.audience === "external";
  const cyc = useSend(), [file, setFile] = useState<Out | null>(null), go = (o: string, k: string) => router.push(`/studio?org=${o}&format=${k}`);
  const cycle = (kind: string) => cyc.run(async () => { const r = await send<Out>("POST", "exports", { kind }); setFile(r); return r.reused ? "Nothing changed, so this is the same file as before." : "File ready."; });
  return <><Head title="Studio" sub="Turn cleared evidence into something you can send" />
    <div className="studio"><div className="stack">
      <section className="panel stack"><label className="f">Who is this about?<select value={p?.id ?? ""} onChange={(e) => go(e.target.value, format)}><option value="" disabled>Choose an organization</option><optgroup label="Institutions">{ps.filter((x) => x.cohort === "institution").map((x) => <option key={x.id} value={x.id}>{x.rank ? `${x.rank}. ` : ""}{x.name}</option>)}</optgroup><optgroup label="Golf tournament logos">{ps.filter((x) => x.cohort === "sponsor").map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup></select></label>
        <div className="stack" style={{ gap: 8 }} role="group" aria-label="Format">{FORMATS.map((x) => <button key={x.key} className="pcard" style={{ display: "block" }} aria-pressed={x.key === format} onClick={() => go(p?.id ?? "", x.key)}><strong>{x.label}</strong><br /><span className="small mute">{x.hint}</span></button>)}</div></section>
      <section className="panel stack"><h2>Whole cycle</h2><p className="small mute">Internal files built from the current ranking.</p><button className="btn" disabled={cyc.busy} onClick={() => cycle("lead-sheet")}>Lead sheet (Excel)</button><button className="btn" disabled={cyc.busy} onClick={() => cycle("recommendations")}>Recommendations (PowerPoint)</button>{cyc.status}{file && <a className="btn red" href={`/api/exports/${file.id}`}><Download size={17} aria-hidden />Download</a>}</section></div>
      {!p ? <div className="panel"><p>Choose an organization to start a draft.</p></div> : off ? <div className="panel stack"><h2>Outreach is off for {p.name}</h2><p>Staff said a follow-up is not welcome. You can still write an internal meeting brief.</p></div> : <Editor key={`${p.id}/${format}/${draft?.revision ?? 0}`} p={p} format={format} draft={draft} />}
      <div className="panel stack"><h2>Evidence</h2><p className="small mute">{f.audience === "external" ? "Only wording you clear here can appear in this draft." : "Internal drafts can use all of this."}</p>{p?.claims.filter((c) => !["news", "contacts", "notes"].includes(c.field)).map((c) => <ClaimCard key={c.id + c.revision} c={c} />)}{p && !p.claims.length && <p>No research recorded yet.</p>}</div></div></>;
}
function Editor({ p, format, draft }: { p: Prospect; format: Format; draft: DraftRow | null }) {
  const [s, setS] = useState(draft?.sections ?? []), { busy, run, status } = useSend(), [out, setOut] = useState<Out | null>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(draft?.sections ?? []), at = `drafts/${p.id}/${format}`;
  const edit = (key: string, v: object) => setS(s.map((x) => (x.key === key ? { ...x, ...v } : x)));
  const save = (sections = s.map(({ key, body, locked }) => ({ key, body, locked })) as object[]) => send("PUT", at, { sections, expectedRevision: draft!.revision });
  if (!draft) return <div className="panel stack"><h2>No draft yet for {p.name}</h2><p className="mute">The draft uses recorded facts only. Anything missing is listed, not invented.</p><div><button className="btn red" disabled={busy} onClick={() => run(async () => { await send("POST", at, {}); })}>Create draft</button></div>{status}</div>;
  const exp = (wip: boolean) => run(async () => { const r = await send<Out>("POST", "exports", { kind: "draft", orgId: p.id, format, wip }); setOut(r); return r.reused ? "Nothing changed, so this is the same file as before." : "File ready."; });
  return <div className="stack"><div className="row between"><span className="small mute">Revision {draft.revision}{dirty && ". Unsaved changes"}</span><div className="row"><button className="btn" disabled={busy || dirty} title={dirty ? "Save your changes first" : undefined} onClick={() => run(async () => { await send("POST", at, {}); return "Refreshed. Edited and locked sections were kept."; })}>Refresh from evidence</button><button className="btn red" disabled={busy || !dirty} onClick={() => run(async () => { await save(); })}>Save draft</button></div></div>
    <article className="paper">{s.map((x) => <section key={x.key} className="stack" style={{ gap: 6 }}><div className="row between"><label htmlFor={`s-${x.key}`} style={{ fontWeight: 650 }}>{x.heading}</label><button className="lock" aria-pressed={x.locked} onClick={() => edit(x.key, { locked: !x.locked })}>{x.locked ? <Lock size={14} aria-hidden /> : <LockOpen size={14} aria-hidden />}{x.locked ? "Locked" : "Lock"}</button></div>
      {!x.body.trim() && draft.missing.filter((m) => m.startsWith(x.heading + ":")).map((m) => <p className="gap" key={m}>{m.slice(x.heading.length + 2)}</p>)}
      <textarea id={`s-${x.key}`} value={x.body} rows={Math.max(1, Math.ceil(x.body.length / 85) + x.body.split("\n").length - 1)} onChange={(e) => edit(x.key, { body: e.target.value })} />
      {x.proposed && <div className="prop"><strong className="small">The evidence now suggests</strong><p className="pre">{x.proposed}</p><div><button className="btn" onClick={() => run(async () => { await save([{ key: x.key, body: x.body, locked: x.locked, acceptProposed: true }]); })}>Use this wording</button></div></div>}</section>)}</article>
    <div className="panel stack"><h2>{draft.missing.length ? "Not ready to export" : draft.audience === "external" ? "Ready to export" : "Internal draft"}</h2>{!!draft.missing.length && <ul style={{ margin: 0, paddingLeft: 18 }}>{draft.missing.map((m) => <li key={m}>{m}</li>)}</ul>}<p className="small mute">Exporting saves a file on this computer. Nothing is sent to anyone.</p>
      <div className="row"><button className="btn red" disabled={busy || dirty || (draft.audience === "external" && !!draft.missing.length)} onClick={() => exp(false)}>Export {format === "deck" ? "PowerPoint" : "Word"}</button>{draft.audience === "external" && !!draft.missing.length && <button className="btn" disabled={busy || dirty} onClick={() => exp(true)}>Export marked as work in progress</button>}{out && <a className="btn" href={`/api/exports/${out.id}`}><Download size={17} aria-hidden />Download</a>}</div>{status}</div></div>;
}
