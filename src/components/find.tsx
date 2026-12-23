"use client";
import Link from "next/link";
import { useState } from "react";
import { Ban, CalendarClock, ChevronDown, FileText, Lightbulb, MapPin, Search, Share2, Target, Users, X, type LucideIcon } from "lucide-react";
import type { Find } from "@/db/intel";
import type { Prospect } from "@/db/queries";
import { day } from "@/domain/format";
import { sizeLabel } from "@/domain/door";
import { rulesSaid } from "@/domain/settle";
import { CRITERIA } from "@/domain/rules";
import { findPhoto } from "@/domain/media";
import { WARM } from "@/domain/ties";
import { BY, Form } from "./form";
import { Pitch } from "./reasons";
import { KindIcon, Lane, Next, Rate, Warm } from "./ui";

const site = (u: string) => { try { return new URL(u).hostname.replace("www.", ""); } catch { return u; } }, plain = (t: string) => t.replace(/\s*\[[^\]]*\]/g, "");
/** Writing with its proof attached: each marker opens the page or tax return the sentence came from. */
export function Cited({ t, f }: { t: string; f: Find }) {
  const seen: string[] = []; return <>{t.split(/(\s*\[[^\]]*\])/).map((x, i) => { const ids = x.match(/\b[ft][0-9a-f]{7}\b|\bp[0-9a-f]{7}\b/g); if (!ids) return /^\s*\[/.test(x) ? null : <span key={i}>{x}</span>; const by = new Map<string, Find["facts"]>(); for (const id of ids) { const c = f.facts.find((y) => y.id === id); if (c) by.set(c.url, [...(by.get(c.url) ?? []), c]); } return <sup key={i}>{[...by].map(([url, cs]) => { const c = { url, said: cs.map((x) => (x.quote ? `“${x.quote}”` : x.text)).join("\n") }; if (!seen.includes(url)) seen.push(url); return <a key={url} className="cite" href={url} target="_blank" rel="noreferrer" title={`${c.said}\n${site(url)}`}>{seen.indexOf(c.url) + 1}</a>; })}</sup>; })}</>;
}
function Card({ icon: I, title, tag, sand, peek, open, children }: { icon: LucideIcon; title: string; tag?: string; sand?: boolean; peek?: string; open?: boolean; children: React.ReactNode }) {
  return <details className="acc" open={open}><summary><I size={19} aria-hidden /><b>{title}</b>{tag && <span className={`tag ${sand ? "sand" : ""}`}>{tag}</span>}<ChevronDown className="chev" size={18} aria-hidden />{peek && <span className="peek">{peek}</span>}</summary><div>{children}</div></details>;
}

/** What the research worked out about one funder, evidence first to last. */
export function Research({ f }: { f: Find }) {
  const d = f.dossier, open = f.gates.filter((g) => g.state === "unresolved"), people = f.facts.filter((x) => x.kind === "contact"), gave = f.facts.filter((x) => x.kind === "award"), dates = f.facts.filter((x) => x.kind === "deadline"), chiefs = [...new Set(people.filter((x) => /\bceo\b|chief executive|executive director/i.test(x.data.title!) && !/vice|assistant|former/i.test(x.data.title!)).map((x) => x.data.name!))];
  return <>
    {d?.actions.length ? <Card icon={Target} title="What to do" peek={plain(d.actions[0])}><ol className="bul">{d.actions.map((a) => <li key={a}><Cited t={a} f={f} /></li>)}</ol><p><b>First ask:</b> <Cited t={d.ask.first} f={f} /></p><p><b>Money:</b> <Cited t={`${d.ask.money || "Ask them first"}. ${d.ask.basis}`} f={f} /></p></Card> : null}
    <Card icon={FileText} title="Why them" tag={gave.length ? `${gave.length} past gifts` : undefined} peek={f.case}><p>{d ? <Cited t={d.profile.replace(/^It /, `${f.name} `)} f={f} /> : f.case}</p>{d?.why_now && <p><b>Why now:</b> <Cited t={d.why_now} f={f} /></p>}{!!gave.length && <ul className="bul small">{gave.slice(0, 8).map((x) => <li key={x.id}><a href={x.url} target="_blank" rel="noreferrer">{x.text}</a></li>)}</ul>}{d?.framing && <><h3>How to talk about RSF</h3><p><Cited t={d.framing} f={f} /></p></>}</Card>
    <Card icon={Users} title="People" tag={people.length ? `${people.length} named` : "No contact"} sand={!people.length} peek={d?.person ? `${d.person.name}, ${d.person.title}` : people[0] ? `${people[0].data.name}, ${people[0].data.title}` : "Nobody named in public pages"}>{d?.person && <p><strong>{d.person.name}</strong>, {d.person.title}. <Cited t={d.person.why} f={f} />{d.person.email && ` ${d.person.email}`}</p>}{chiefs.length > 1 && <p><b>Check first:</b> different pages name {chiefs.join(" and ")} as the person in charge. One may be out of date.</p>}<ul className="bul small">{people.filter((x) => x.data.name !== d?.person?.name).slice(0, 7).map((x) => <li key={x.id}>{x.data.name}, {x.data.title}{x.data.email ? `, ${x.data.email}` : x.data.phone ? `, ${x.data.phone}` : ""}. <a href={x.url} target="_blank" rel="noreferrer">{site(x.url)}</a></li>)}</ul></Card>
    {!!f.routes.length && <Card icon={Share2} title="Ways in" tag={WARM[f.ratings.warm?.value ?? "Unknown"]} peek={f.routes[0].note}><ul className="bul">{f.routes.map((r) => <li key={r.note}>{r.note} {r.urls.map((u) => <a key={u} className="small" href={u} target="_blank" rel="noreferrer">{site(u)}</a>)}</li>)}</ul></Card>}
    {f.offers.length > 2 && <Card icon={Lightbulb} title="All ideas for them" tag={`${f.offers.length} tested`} peek={f.offers.map((x) => x.title).join(", ")}>{f.offers.map((x) => <div key={x.id} className="stack" style={{ gap: 4 }}><strong><Link href={`/ideas?i=${x.id}`}>{x.title}</Link></strong><p>{x.what}</p><p className="small mute">Scores {x.points} of 100.{x.to && ` Talk to ${x.to}.`}</p></div>)}</Card>}
    {!f.offers.length && !!d?.ideas.length && <Card icon={Lightbulb} title="Ideas to offer" tag={`${d.ideas.length}`} peek={d.ideas.map((x) => x.title).join(", ")}>{d.ideas.map((x) => <div key={x.title} className="stack" style={{ gap: 4 }}><strong>{x.title}</strong><p><Cited t={x.what} f={f} /></p><p className="small mute">Builds on {x.builds_on}. {x.effort && `${x.effort[0].toUpperCase()}${x.effort.slice(1)} effort. `}{x.with.length ? `Could share with ${x.with.join(", ")}. ` : ""}{x.costs.length ? `Get prices for ${x.costs.join(", ").toLowerCase()}. ` : ""}{x.precedent && <>Closest past gift: <Cited t={x.precedent} f={f} />. </>}Risk: {x.risk}</p></div>)}</Card>}
    <Card icon={Ban} title="Rules and doubts" tag={f.closed ? "By introduction" : rulesSaid(f.gates, f.stand, f.move, open.length).tag} sand={f.closed || rulesSaid(f.gates, f.stand, f.move, open.length).open} peek={open[0]?.rule ?? f.against}><ul className="bul">{f.gates.map((g) => <li key={g.rule}><b>{g.rule}:</b> {g.state === "fail" ? (g.how === "invited" ? "by invitation." : "no.") : g.state !== "pass" ? "ask." : g.day ? `${g.edge === "opens" ? "opens" : "due"} ${day(g.day)}${g.sure ? "" : ", going by past years"}.` : "yes."} {g.reason} {g.step}</li>)}</ul>{f.against && <p><b>Case against:</b> {f.against}</p>}{!!d?.unsure.length && <ul className="bul small">{d.unsure.map((u) => <li key={u}><Cited t={u} f={f} /></li>)}</ul>}<div className="rates small">{CRITERIA.map((c) => <div key={c.key} title={f.ratings[c.key]?.reason}><span>{c.label}</span>{c.key === "warm" ? <Warm v={f.ratings.warm?.value} /> : <Rate v={f.ratings[c.key]?.value ?? "Unknown"} />}</div>)}</div></Card>
    {!!dates.length && <Card icon={CalendarClock} title="Dates" peek={dates[0].text}><ul className="bul">{dates.map((x) => <li key={x.id}>{x.text} <a className="small" href={x.url} target="_blank" rel="noreferrer">{site(x.url)}</a></li>)}</ul></Card>}
    <Card icon={Search} title="How it was found" tag={`${f.facts.length} facts`} peek={f.found}><p>{f.found}.</p><ul className="bul small">{f.steps.map((s, i) => <li key={i}>{s.question} {s.did}. {s.got}.</li>)}</ul></Card>
  </>;
}
/** What is already known about a find, for the moment before its file arrives. */
export function FindWait({ p, onClose }: { p: Prospect; onClose: () => void }) {
  return <aside className="panel doss" aria-label={`${p.name}, found by research`} aria-busy><div className="top"><button className="x" onClick={onClose} aria-label="Close"><X size={18} /></button><div className="name"><i className="fresh"><KindIcon kind={p.kind} size={22} /></i><h2 tabIndex={-1} id="dossier-title">{p.name}</h2></div></div><div className="body"><div className="row tags"><Lane s={p.stand} /></div><p>{sizeLabel(p.size.basis)}: <b>{p.size.text.toLowerCase()}</b>.</p><p className="mute">Opening the research on them</p></div></aside>;
}
export function FindPanel({ f, onClose, hosted }: { f: Find; onClose?: () => void; hosted?: boolean }) {
  const [say, setSay] = useState<"" | "kept" | "passed">("");
  return <aside className="panel doss" aria-label={`${f.name}, found by research`} key={f.key}>
    <div className="top" style={{ backgroundImage: `linear-gradient(180deg,#14141500 0,#141415b8 62%,#141415),url(/photos/${findPhoto(f)}.jpg)` }}>{onClose && <button className="x" onClick={onClose} aria-label="Close"><X size={18} /></button>}<div className="name"><i className="fresh"><KindIcon kind={f.kind === "company" ? "company" : "foundation"} size={22} /></i><h2 tabIndex={-1} id="dossier-title">{f.name}</h2></div></div>
    <div className="body"><div className="row meta">{f.city && <span><MapPin size={15} aria-hidden />{f.city}</span>}<span className="tag aqua">New find</span>{f.site && <a href={f.site} target="_blank" rel="noreferrer">{site(f.site)}</a>}</div><div className="row tags"><Lane s={f.stand} /></div>
      <p>{f.dossier?.need && <>Could support <b>{f.dossier.need.toLowerCase()}</b>. </>}{sizeLabel(f.size.basis)}: <b>{f.size.text.toLowerCase()}</b>.</p><Next m={f.move} /><Pitch m={f} /><Research f={f} />
      {say && <Form path={`finds/${encodeURIComponent(f.key)}`} submit={say === "kept" ? "Add it" : "Pass on it"} extra={{ to: say }} fields={[{ name: "reason", label: say === "kept" ? "Why it belongs" : "Why not", type: "area", rows: 2, optional: say === "kept" }, BY]} />}</div>
    {!hosted && !say && <div className="foot row"><button className="btn red" style={{ flex: 1 }} onClick={() => setSay("kept")}>Add to the longlist</button><button className="btn" onClick={() => setSay("passed")}>Pass</button></div>}
    {hosted && <div className="foot row"><Link className="btn" href="/contacts">See contacts</Link></div>}
  </aside>;
}
