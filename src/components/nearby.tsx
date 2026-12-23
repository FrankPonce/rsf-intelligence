"use client";
import Link from "next/link";
import { useState } from "react";
import { Building2, GraduationCap, Handshake, HandCoins, Trees, UserPlus, type LucideIcon } from "lucide-react";
import type { Ideas } from "@/db/ideas";
import { DEMANDS, DOORS, MARKS, past, taken, total, type Door, type Mark } from "@/domain/nearby";
import { day } from "@/domain/format";
import { Deep, More } from "./deep";
import { Say } from "./say";

type Near = NonNullable<Ideas["nearby"]>;
const ICON: Record<Door, LucideIcon> = { place: Trees, company: Building2, school: GraduationCap, money: HandCoins, partner: Handshake, leader: UserPlus };
const usd = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US"), site = (u: string) => { try { return new URL(u).hostname.replace("www.", ""); } catch { return u; } };
const Out = ({ url, children }: { url: string; children?: React.ReactNode }) => <a className="small mute" href={url} target="_blank" rel="noreferrer">{children ?? site(url)}</a>;

/** What is going on here, from the local papers, and what RSF could do about it. The news comes first and the money last. */
export function Happening({ n, said, goal }: { n: Near; said: Ideas["said"]; goal?: string }) {
  return <div className="whys"><p className="intro">From the local papers this year. The ones where somebody asked for something, or where anyone can join, come first.</p><div className="nears"><More xs={n.chances} n={6} what="openings" keep={(c) => c.id === goal}>{(c) => { const I = ICON[c.kind]; return <article key={c.id} id={c.id} className="near"><header><i><I size={24} aria-hidden /></i><div><p className="small mute"><b className={`dem ${c.demand}`}>{DEMANDS[c.demand]}</b> {DOORS[c.kind]}, {c.where || "nearby"}</p><h3>{c.title}</h3></div></header>
    <p>{c.text}</p><p><b>Ask first.</b> {c.ask}</p>
    <Deep><blockquote>“{c.quote}” <Out url={c.url}>{site(c.url)}, {day(c.day)}</Out></blockquote>
    <dl>{c.need && <><dt>What they say they want</dt><dd>{c.need}</dd></>}{c.way && <><dt>How to take part</dt><dd>{c.way}</dd></>}{c.gets && <><dt>What RSF could get</dt><dd>{c.gets}</dd></>}{c.add && <><dt>What RSF could add</dt><dd>{c.add}</dd></>}<dt>Who it helps</dt><dd>{c.helps}</dd>{(c.person || c.site) && <><dt>Who to ask</dt><dd>{c.person ? `${c.person.name}, ${c.person.title}` : c.org}{c.site && <> <Out url={c.site} /></>}</dd></>}{c.tie && <><dt>RSF knows them</dt><dd>{c.tie}</dd></>}{!!c.payers.length && <><dt>Who might pay later</dt><dd>{c.payers.map((p) => <span key={p.name} className="pay"><Link href={p.link}>{p.name}</Link>. {p.why}</span>)}</dd></>}<dt>What could stop it</dt><dd>{c.doubt}</dd></dl>
    <footer className="small mute" title={(Object.keys(MARKS) as Mark[]).map((k) => `${MARKS[k]}: ${c.marks[k]} of 2`).join("\n")}>{total(c.marks)} of 10 from a second opinion. {c.hours[0]} to {c.hours[1]} hours until there is an answer.</footer><Say id={c.id} title={c.title} said={said.find((s) => s.id === c.id)} /></Deep></article>; }}</More></div>
    {!!n.passed.length && <details className="fold"><summary>Looked at and left out ({n.passed.length})</summary><ul className="bul small">{n.passed.map((p) => <li key={p.url + p.title}><b>{p.title}</b> ({p.org}). {p.why} <Out url={p.url} /></li>)}</ul></details>}</div>;
}

/** The events themselves: how they did over the years, who pays for them and how to take part. */
export function Local({ n }: { n: Near }) {
  const [q, setQ] = useState(""), read = n.gatherings.filter((g) => !q || `${g.name} ${g.org} ${g.type} ${g.venue} ${g.sponsors.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  return <><h2>Events that already run here</h2><input className="inp" type="search" placeholder="Find an event, a group or a sponsor" aria-label="Find an event, a group or a sponsor" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="routine"><More xs={read} n={q ? 60 : 12} what="events">{(g) => { const y = g.years[0], gone = past(g.when, new Date().toISOString().slice(0, 10)); return <details key={g.org + g.name}><summary><strong>{g.name}</strong><span className="mute">{g.org}{g.venue && `, ${g.venue}`}</span><b>{usd(y.took - y.cost)}</b></summary>
      <ul>{g.years.map((z) => <li key={z.year}>{z.year}: took in {usd(z.took)}, kept {usd(z.took - z.cost)} <Out url={z.url} /></li>)}{g.when && <li>{gone ? "Last date on their page" : "When"}: {g.when}</li>}{g.contact && <li>Who runs it: {g.contact.name}, {g.contact.title}</li>}{g.ways.filter((w) => !taken(w.quote)).map((w) => <li key={w.quote} title={`“${w.quote}”`}>{gone ? "Way to take part last time" : "Way to take part"}: {w.text} <Out url={w.url} /></li>)}{g.by && <li>Organized by {g.by}</li>}{g.helps && <li title={`“${g.helps.quote}”`}>{g.helps.open ? "Charities can ask to benefit" : "Who it helps"}: {g.helps.text} <Out url={g.helps.url} /></li>}{!!g.levels?.length && <li>Sponsor packages: {g.levels.map((l) => `${l.name} ${usd(l.price)}`).join(", ")} <Out url={g.levels[0].url} /></li>}{!!g.sponsors.length && <li>Sponsors: {g.sponsors.join(", ")}</li>}{g.page && <li><Out url={g.page}>The event page</Out></li>}</ul></details>; }}</More></div>{!read.length && <p>Nothing by that name.</p>}
    {!!n.backers.length && <><h2>Who sponsors events here</h2><p>Companies thanked by more than one event, or already tied to RSF.</p><ul className="bul">{n.backers.map((b) => <li key={b.name}><b>{b.name}</b>. {b.events.join("; ")}.{b.tie && <span className="mute"> {b.tie}</span>}</li>)}</ul></>}</>;
}
