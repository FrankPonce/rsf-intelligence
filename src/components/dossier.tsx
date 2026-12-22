"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, FileText, ListChecks, MapPin, PencilLine, Target, Users, X, type LucideIcon } from "lucide-react";
import type { Claim, Prospect } from "@/db/queries";
import { CRITERIA } from "@/domain/rules";
import { EDGE_LABEL } from "@/domain/compose";
import { ActionForm, Answer } from "./answer";
import { day } from "@/domain/format";
import { KindIcon, Lane, Rate, send, useSend } from "./ui";

const FIELD: Record<string, string> = { notes: "Scoring notes", news: "Recent news", funds: "What they fund", scale: "Giving scale", precedent: "Similar grants made", opening: "Why now", link: "Existing link to RSF", contacts: "Contact research", framing: "Framing", sponsor: "Event association" };

export function ClaimCard({ c, clear = true }: { c: Claim; clear?: boolean }) {
  const [open, setOpen] = useState(false), { busy, run, status } = useSend(), fresh = c.cleared && c.cleared.revision === c.revision;
  return <div className="claim">
    <strong>{FIELD[c.field] ?? c.field}</strong><p className="pre">{c.text}</p>
    <p className="src">{c.source}, {c.cell}. Checked {day(c.checked)}.{c.revision > 1 && ` Revision ${c.revision}.`} {c.urls.map((u, i) => <span key={u}><a href={u} target="_blank" rel="noreferrer">{new URL(u).hostname.replace("www.", "")}</a>{i < c.urls.length - 1 ? ", " : ""}</span>)}</p>
    {c.cleared && <p className="small">{fresh ? <><span className="tag green">Cleared for outside use</span> “{c.cleared.excerpt}” ({c.cleared.by})</> : <span className="tag sand">Changed since it was cleared</span>}</p>}
    {clear && !open && <div><button className="btn small" onClick={() => setOpen(true)}>{c.cleared ? "Change cleared wording" : "Clear wording for outside use"}</button></div>}
    {open && <form className="stack" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => { await send("POST", `clearance/${c.id}`, { excerpt: f.get("excerpt"), by: f.get("by"), revision: c.revision }); return "Wording cleared"; }).then((ok) => ok && setOpen(false)); }}>
      <label className="f">Exact wording an outside reader may see<textarea name="excerpt" rows={3} required defaultValue={fresh ? c.cleared!.excerpt : ""} placeholder="Rewrite the research note as a sentence you would send" /></label>
      <label className="f">Cleared by<input name="by" required /></label>
      <div className="row"><button className="btn red" disabled={busy}>Clear wording</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div></form>}
    {status}
  </div>;
}

/** A closed card still says the one thing that matters; opening it shows the rest. */
function Card({ icon: I, title, tag, sand, peek, open, children }: { icon: LucideIcon; title: string; tag?: string; sand?: boolean; peek?: string; open?: boolean; children: React.ReactNode }) {
  return <details className="acc" open={open}><summary><I size={19} aria-hidden /><b>{title}</b>{tag && <span className={`tag ${sand ? "sand" : ""}`}>{tag}</span>}<ChevronDown className="chev" size={18} aria-hidden />{peek && <span className="peek">{peek}</span>}</summary><div>{children}</div></details>;
}
/** RSF's own program photos, matched to what the funder cares about. */
const photo = (p: Prospect) => { const t = [...p.focus, p.need ?? ""].join(" ").toLowerCase(); return /workforce|education|stem/.test(t) ? "coaching" : /fitness|running/.test(t) ? "training" : /sport/.test(t) ? "champions" : "team"; };

export function Dossier({ p, onClose }: { p: Prospect; onClose?: () => void }) {
  const open = p.questions.filter((q) => q.status === "open"), a = p.action, inst = p.cohort === "institution", lead = p.people[0];
  const route = p.edges.length ? p.edges.map((e) => e.from_node).filter((n, i, l) => n !== "RSF" && l.indexOf(n) === i).join(", ") : "";
  return <aside className="panel doss" aria-label={`${p.name} dossier`} key={p.id}>
    <div className="top" style={{ backgroundImage: `linear-gradient(180deg,#14141500 0,#141415b8 62%,#141415),url(/photos/${photo(p)}.jpg)` }}>
      {onClose && <button className="x" onClick={onClose} aria-label="Close dossier"><X size={18} /></button>}
      <div className="name"><i><KindIcon kind={p.kind} size={22} /></i><h2 tabIndex={-1} id="dossier-title">{p.name}</h2></div>
    </div>
    <div className="body">
      <div className="row meta">{p.place && <span><MapPin size={15} aria-hidden />{p.place}</span>}<span style={{ textTransform: "capitalize" }}><KindIcon kind={p.kind} size={15} />{p.cohort === "sponsor" ? "Past event logo" : p.kind}</span>{p.rank && <span className="tag solid">Priority {p.rank}</span>}</div>
      <div className="row tags">{inst && <Lane lane={p.lane} />}{p.focus.map((f) => <span className="tag" key={f}>{f}</span>)}</div>
      {inst && <p>Could support <b>{(p.need ?? "a program not set yet").toLowerCase()}</b>. Ask: <b>{p.size.text.toLowerCase()}</b>.</p>}
      {a && <Card icon={Target} title="Next step" tag={a.owner ?? (a.status === "waiting" || a.status === "suppressed" ? undefined : "No owner")} peek={a.text} open={!inst}><strong>{a.text}</strong>{a.ask && <p>{a.ask}</p>}{a.caution && <p className="small mute">{a.caution}</p>}<ActionForm key={a.status + a.owner + a.due} {...a} /></Card>}
      {inst && <Card icon={Users} title="People and route" tag={lead ? `${p.people.length} named` : "No contact"} sand={!lead} peek={lead ? `${lead.name}, ${lead.title}${route ? `. Through ${route}` : ""}` : route ? `Through ${route}` : "This would be direct outreach"}>
        {p.people.map((x) => <div key={x.id}><strong>{x.name}</strong>, {x.title}<p className="small mute">{x.why} {x.channel}</p></div>)}
        {p.edges.map((e) => <div key={e.id} className={`edge ${e.state}`}><span>{e.from_node} <em>{e.verb}</em> {e.to_node}</span><span className="small mute">{EDGE_LABEL[e.state]}{e.note && `. ${e.note}`}</span></div>)}
        {!p.edges.length && <p className="mute">No existing link to RSF was found. This would be direct outreach.</p>}
      </Card>}
      {(!!open.length || !!p.gates.length) && <Card icon={ListChecks} title="To confirm" tag={open.length ? `${open.length} open` : "All answered"} sand={!!open.length} peek={open[0]?.text ?? "Every question has an answer"} open={!inst && !!open.length}>
        {open.map((q) => <Answer q={q} key={q.id} />)}
        {!!p.gates.length && <strong>Eligibility rules</strong>}
        {p.gates.map((g) => <div key={g.id}><span className={`tag ${g.state === "pass" ? "green" : g.state === "fail" ? "red" : "sand"}`}>{g.state === "pass" ? "Met" : g.state === "fail" ? "Not met" : "To confirm"}</span> {g.rule}<p className="small mute">{g.origin === "staff" ? g.basis : `“${g.basis}” (${g.cell})`}</p></div>)}
      </Card>}
      <Card icon={FileText} title="Evidence" tag={`${p.claims.length} ${p.claims.length === 1 ? "source" : "sources"}`} peek={inst ? `${p.size.basis}. Mission ${(p.ratings.mission ?? "unknown").toLowerCase()}, geography ${(p.ratings.geography ?? "unknown").toLowerCase()}` : p.offers.length ? `${p.offers[0].year} event prices and flyer` : p.claims[0]?.text ?? "No research recorded yet"}>
        {inst && <><p>{p.size.basis}.</p><strong>Seven ratings</strong><div style={{ display: "grid", gap: 6 }}>{CRITERIA.map((c) => <div className="row between" key={c.key}><span>{c.label}</span><Rate v={p.ratings[c.key]} /></div>)}<p className="small mute">{p.decision}</p></div></>}
        {p.offers.map((o) => <div key={o.id}><strong>{o.label}: ${o.price.toLocaleString()} ({o.year} only)</strong><p className="small mute">{o.kind === "entry" ? "Player ticket. " : "Sponsorship. "}{o.includes}.</p></div>)}
        {p.claims.map((c) => <ClaimCard c={c} key={c.id + c.revision} />)}{!p.claims.length && <p className="mute">No research recorded yet.</p>}
      </Card>
    </div>
    {p.cohort !== "event" && <div className="foot"><Link className="btn red" href={`/studio?org=${p.id}`}><PencilLine size={18} aria-hidden />Prepare outreach</Link></div>}
  </aside>;
}
