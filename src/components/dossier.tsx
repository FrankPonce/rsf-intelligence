"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, FileText, History, ListChecks, MapPin, PencilLine, Target, Users, X, type LucideIcon } from "lucide-react";
import type { Claim, Prospect } from "@/db/queries";
import { CRITERIA } from "@/domain/rules";
import { EDGE_LABEL } from "@/domain/compose";
import type { Find } from "@/db/intel";
import { Research } from "./find";
import { Pitch } from "./reasons";
import { ActionForm, Answer } from "./answer";
import { day } from "@/domain/format";
import { sizeLabel } from "@/domain/door";
import { rulesSaid } from "@/domain/settle";
import { BY, Fold, Form, type FieldSpec } from "./form";
import { Face, KindIcon, Lane, Next, Rate, Warm, send, useSend } from "./ui";

const FIELD: Record<string, string> = { notes: "Scoring notes", news: "Recent news", funds: "What they fund", scale: "Giving scale", precedent: "Similar grants made", opening: "Why now", link: "Existing link to RSF", contacts: "Contact research", framing: "Framing", sponsor: "Event association", web: "From a web page" };

export function ClaimCard({ c, clear = true }: { c: Claim; clear?: boolean }) {
  const [open, setOpen] = useState(false), { busy, run, status } = useSend(), fresh = c.cleared && c.cleared.revision === c.revision;
  return <div className="claim">
    <strong>{FIELD[c.field] ?? c.field}</strong><p className="pre">{c.text}</p>
    {c.stale && <Recheck c={c} />}
    <p className="src">{c.source}, {c.cell}. Checked {day(c.checked)}.{c.revision > 1 && ` Revision ${c.revision}.`} {c.urls.map((u, i) => <span key={u}><a href={u} target="_blank" rel="noreferrer">{new URL(u).hostname.replace("www.", "")}</a>{i < c.urls.length - 1 ? ", " : ""}</span>)}</p>
    {c.cleared && <p className="small">{fresh ? <><span className="tag green">Cleared for outside use</span> “{c.cleared.excerpt}” ({c.cleared.by})</> : <span className="tag sand">Changed since it was cleared</span>}</p>}
    {clear && !open && !c.stale && c.audience !== "confidential" && <div><button className="btn small" onClick={() => setOpen(true)}>{c.cleared ? "Change cleared wording" : "Clear wording for outside use"}</button></div>}
    {open && <form className="stack" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => { await send("POST", `clearance/${c.id}`, { excerpt: f.get("excerpt"), by: f.get("by"), revision: c.revision }); return "Wording cleared"; }).then((ok) => ok && setOpen(false)); }}>
      <label className="f">Exact wording an outside reader may see<textarea name="excerpt" rows={3} required defaultValue={fresh ? c.cleared!.excerpt : ""} placeholder="Rewrite the research note as a sentence you would send" /></label>
      <label className="f">Cleared by<input name="by" required /></label>
      <div className="row"><button className="btn red" disabled={busy}>Clear wording</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div></form>}
    {status}
  </div>;
}

/** Shown when the source moved. Until someone answers, this fact stays out of anything sent outside RSF. */
export const Recheck = ({ c }: { c: Pick<Claim, "id" | "text" | "revision" | "stale"> }) => <div className="note stack" style={{ gap: 8 }}><strong>Check this again</strong><p>{c.stale}</p><Fold label="Answer"><Form path={`facts/${c.id}`} submit="Save" extra={{ revision: c.revision }} fields={[{ name: "to", label: "Does it still hold?", type: "pick", options: [["right", "Still right"], ["change", "Correct it"]] }, { name: "text", label: "What is true now", type: "area", rows: 3, value: c.text, show: (v) => v.to === "change" }, BY]} /></Fold></div>;

/** A closed card still says the one thing that matters; opening it shows the rest. */
const HOW = (g: Prospect["gates"][number]) => g.state === "fail" ? (g.how === "invited" ? "By invitation" : "Not met") : g.state !== "pass" ? "Ask" : g.day ? `${g.edge === "news" ? "News" : g.edge === "opens" ? "Opens" : "Due"} ${day(g.day)}` : g.how === "step" ? "First step" : g.how === "shape" ? "Shape the ask" : "Met";
function Card({ icon: I, title, tag, sand, peek, open, children }: { icon: LucideIcon; title: string; tag?: string; sand?: boolean; peek?: string; open?: boolean; children: React.ReactNode }) {
  return <details className="acc" open={open}><summary><I size={19} aria-hidden /><b>{title}</b>{tag && <span className={`tag ${sand ? "sand" : ""}`}>{tag}</span>}<ChevronDown className="chev" size={18} aria-hidden />{peek && <span className="peek">{peek}</span>}</summary><div>{children}</div></details>;
}
const today = () => new Date().toLocaleDateString("en-CA");
const DID: Record<string, string> = { note: "Note", introduction: "Introduction", invitation: "Invitation", meeting: "Meeting", request: "Request", decision: "Decision", payment: "Money received" }, SAID: Record<string, string> = { yes: "They said yes", no: "They said no", later: "Not now", stop: "No more contact" };
const touch = (): FieldSpec[] => [{ name: "kind", label: "What happened?", type: "select", options: Object.entries(DID), half: true }, { name: "day", label: "When", type: "date", value: today(), half: true }, { name: "outcome", label: "What did they decide?", type: "pick", options: Object.entries(SAID), show: (v) => v.kind === "decision" }, { name: "amount", label: "Amount", type: "number", optional: true, show: (v) => ["request", "decision", "payment"].includes(v.kind) }, { name: "person", label: "With whom", optional: true }, { name: "note", label: "In a sentence or two", type: "area" }, { name: "next", label: "Next step", optional: true, show: (v) => v.outcome !== "stop" }, { name: "ask", label: "What you would ask them for", optional: true, hint: "Used in outreach drafts, so write it as you would say it", show: (v) => !!v.next }, { name: "owner", label: "Who does it", optional: true, half: true, show: (v) => !!v.next }, { name: "due", label: "By", type: "date", optional: true, half: true, show: (v) => !!v.next }, BY];
const PERSON: FieldSpec[] = [{ name: "name", label: "Name" }, { name: "title", label: "Current title" }, { name: "why", label: "Why this person", type: "area", hint: "The course asks for 2 to 3 sentences" }, { name: "url", label: "Page that shows their role", type: "url" }, { name: "channel", label: "Published work contact", optional: true }, BY];
const RATE: FieldSpec[] = [{ name: "criterion", label: "Criterion", type: "select", options: CRITERIA.map((c) => [c.key, c.label]) }, { name: "value", label: "Rating", type: "select", options: ["Strong", "Partial", "Weak", "Unknown"].map((x) => [x, x]) }, { name: "reason", label: "What makes it that?", type: "area" }, BY];
/** RSF's own program photos, matched to what the funder cares about. */
const photo = (p: Prospect) => { const t = [...p.focus, p.need ?? ""].join(" ").toLowerCase(); return /workforce|education|stem/.test(t) ? "coaching" : /fitness|running/.test(t) ? "training" : /sport/.test(t) ? "champions" : "team"; };

export function Dossier({ p, f, onClose }: { p: Prospect; f?: Find; onClose?: () => void }) {
  const open = p.questions.filter((q) => q.status === "open"), a = p.action, inst = p.cohort === "institution", lead = p.people[0], rules = rulesSaid(p.gates, p.stand, p.move, open.length);
  const route = p.edges.length ? p.edges.map((e) => e.from_node).filter((n, i, l) => n !== "RSF" && l.indexOf(n) === i).join(", ") : "";
  return <aside className="panel doss" aria-label={`${p.name} dossier`} key={p.id}>
    <div className="top" style={{ backgroundImage: `linear-gradient(180deg,#14141500 0,#141415b8 62%,#141415),url(/photos/${photo(p)}.jpg)` }}>
      {onClose && <button className="x" onClick={onClose} aria-label="Close dossier"><X size={18} /></button>}
      <div className="name"><i><KindIcon kind={p.kind} size={22} /></i><h2 tabIndex={-1} id="dossier-title">{p.name}</h2></div>
    </div>
    <div className="body">
      <div className="row meta">{p.place && <span><MapPin size={15} aria-hidden />{p.place}</span>}<span style={{ textTransform: "capitalize" }}><KindIcon kind={p.kind} size={15} />{p.cohort === "sponsor" ? "Past event logo" : p.kind === "individual" ? "Individual donor" : p.kind}</span>{p.rank && <span className="tag solid">Priority {p.rank}</span>}</div>
      <div className="row tags">{inst && <Lane s={p.stand} />}{p.focus.map((f) => <span className="tag" key={f}>{f}</span>)}</div>
      {(inst || p.kind === "individual") && <p>Could support <b>{(p.need ?? "a program not set yet").toLowerCase()}</b>. {sizeLabel(p.size.basis)}: <b>{p.size.text.toLowerCase()}</b>.</p>}
      {inst && <Next m={p.move} />}
      <Pitch m={f} />
      {a && <Card icon={Target} title={inst ? "Who does it" : "Next step"} tag={a.owner ?? (a.status === "waiting" || a.status === "suppressed" ? undefined : "No owner")} peek={inst ? (a.owner ? `${a.owner}${a.due ? `, by ${day(a.due)}` : ""}` : "Give it an owner and a date") : a.text} open={!inst}>{!inst && <strong>{a.text}</strong>}{a.ask && <p>{a.ask}</p>}{a.caution && <p className="small mute">{a.caution}</p>}<ActionForm key={a.status + a.owner + a.due} {...a} /></Card>}
      {(inst || p.kind === "individual") && <Card icon={Users} title="People and route" tag={lead ? `${p.people.length} named` : "No contact"} sand={!lead} peek={lead ? `${lead.name}, ${lead.title}${route ? `. Through ${route}` : ""}` : route ? `Through ${route}` : "This would be direct outreach"}>
        {p.people.map((x) => <div key={x.id} className="who-row"><Face x={x} /><div><strong>{x.name}</strong>, {x.title}<p className="small mute">{x.why} {x.channel}</p></div></div>)}
        {p.edges.map((e) => <div key={e.id} className={`edge ${e.state}`}><span>{e.from_node} <em>{e.verb}</em> {e.to_node}</span><span className="small mute">{EDGE_LABEL[e.state]}{e.note && `. ${e.note}`}</span></div>)}
        {!p.edges.length && <p className="mute">No existing link to RSF was found. This would be direct outreach.</p>}
        <Fold label="Add a person"><Form path={`people/${p.id}`} submit="Add person" fields={PERSON} /></Fold>
      </Card>}
      {p.cohort !== "event" && <Card icon={History} title="History" tag={p.history.length ? `${p.history.length}` : undefined} peek={p.history[0] ? `${DID[p.history[0].kind]}, ${day(p.history[0].day)}. ${p.history[0].note}` : "No contact recorded yet"}>
        {p.history.map((h) => <div key={h.id}><strong>{DID[h.kind]}{h.person && ` with ${h.person}`}</strong> <span className="small mute">{day(h.day)}, {h.by_name}</span><p>{h.note}</p>{(h.outcome || h.amount != null) && <p className="small">{[h.outcome && SAID[h.outcome], h.amount != null && `$${h.amount.toLocaleString()}`].filter(Boolean).join(", ")}</p>}</div>)}
        <Fold label="Record a contact"><Form path={`interactions/${p.id}`} submit="Save" fields={touch()} /></Fold></Card>}
      {(!!open.length || !!p.gates.length) && <Card icon={ListChecks} title="Rules" tag={rules.tag} sand={rules.open} peek={open[0]?.text ?? rules.text} open={!inst && !!open.length}>
        {open.map((q) => <Answer q={q} key={q.id} />)}
        {!!p.gates.length && <strong>Eligibility rules</strong>}
        {p.gates.map((g) => <div key={g.id}><span className={`tag ${g.state === "pass" ? "green" : g.state === "fail" ? "red" : "sand"}`}>{HOW(g)}</span> {g.rule}<p className="small mute">{g.origin === "staff" || g.origin === "research" ? g.basis : `“${g.basis}” (${g.cell})`}{g.step && ` ${/[.?!]$/.test(g.step) ? g.step : g.step + "."}`}</p></div>)}
      </Card>}
      <Card icon={FileText} title="Evidence" sand={p.claims.some((c) => c.stale)} tag={p.claims.some((c) => c.stale) ? `${p.claims.filter((c) => c.stale).length} to recheck` : `${p.claims.length} ${p.claims.length === 1 ? "source" : "sources"}`} peek={inst ? `${p.size.basis.replace(/\.$/, "")}. Mission ${(p.ratings.mission ?? "unknown").toLowerCase()}, geography ${(p.ratings.geography ?? "unknown").toLowerCase()}` : p.offers.length ? `${p.offers[0].year} event prices and flyer` : p.claims[0]?.text ?? "No research recorded yet"}>
        {inst && <><p>{p.size.basis.replace(/\.$/, "")}.</p><strong>Seven ratings</strong><div style={{ display: "grid", gap: 6 }}>{CRITERIA.map((c) => <div className="row between" key={c.key}><span>{c.label}</span>{c.key === "warm" ? <Warm v={p.ratings.warm} /> : <Rate v={p.ratings[c.key]} />}</div>)}<p className="small mute">{p.decision}</p></div><Fold label="Change a rating"><Form path={`ratings/${p.id}`} submit="Save rating" fields={RATE} /></Fold></>}
        {!!p.awards.length && <div><strong>Grants to similar nonprofits</strong><ul className="list tight">{p.awards.map((w) => <li key={w.id}><span>{w.recipient}{w.year ? `, ${w.year}` : ""}: {w.amount ? `$${w.amount.toLocaleString()}` : "amount not listed"}{w.purpose && `, for ${w.purpose}`}</span><a className="small mute" href={w.url} target="_blank" rel="noreferrer">{new URL(w.url).hostname.replace("www.", "")}</a></li>)}</ul></div>}
        {p.offers.map((o) => <div key={o.id}><strong>{o.label}: ${o.price.toLocaleString()} ({o.year} only)</strong><p className="small mute">{o.kind === "entry" ? "Player ticket. " : "Sponsorship. "}{o.includes}.</p></div>)}
        {p.claims.map((c) => <ClaimCard c={c} key={c.id + c.revision} />)}{!p.claims.length && <p className="mute">No research recorded yet.</p>}
      </Card>
      {f && <><h3 className="also">What the research found on its own</h3><Research f={f} /></>}
    </div>
    {p.cohort !== "event" && <div className="foot"><Link className="btn red" href={`/studio?org=${p.id}`}><PencilLine size={18} aria-hidden />Prepare outreach</Link></div>}
  </aside>;
}
