"use client";
import Link from "next/link";
import { useState } from "react";
import { Bike, Bird, BookOpen, CakeSlice, CalendarHeart, ChessKnight, CookingPot, Fish, Footprints, Gift, HandHeart, Heart, LandPlot, Lightbulb, Medal, Megaphone, Mountain, Music, Palette, PawPrint, Plane, Sailboat, Scale, Trophy, UserPlus, Volleyball, Waves, type LucideIcon } from "lucide-react";
import type { Ideas, Reason } from "@/db/ideas";
import type { Mark } from "@/db/intel";
import { More } from "./deep";
import { milestone, topics, type SignalKind, type Topic } from "@/domain/signals";

const KIND: Record<SignalKind, LucideIcon> = { milestone: CakeSlice, interest: Heart, "took part": Medal, change: Megaphone, event: CalendarHeart, gives: Gift };
const TOPIC: Record<Topic, LucideIcon> = { golf: LandPlot, chess: ChessKnight, fishing: Fish, swimming: Waves, hiking: Mountain, birds: Bird, cycling: Bike, sailing: Sailboat, running: Footprints, football: Trophy, sports: Volleyball, travel: Plane, cooking: CookingPot, music: Music, art: Palette, animals: PawPrint, reading: BookOpen, law: Scale, service: HandHeart };
export const SignalIcon = ({ kind, size = 16 }: { kind: SignalKind; size?: number }) => { const I = KIND[kind]; return <I size={size} aria-hidden />; };
const site = (u: string) => { try { return new URL(u).hostname.replace("www.", ""); } catch { return u; } };
const Src = ({ s }: { s: Reason }) => <a className="small mute" href={s.url} target="_blank" rel="noreferrer">{site(s.url)}</a>;
/** Where a reason leads: the idea built on it, or everything on file about the funder. */
const Use = ({ xs }: { xs: Reason[] }) => { const idea = xs.find((s) => s.idea)?.idea; return idea ? <Link className="use" href={`/ideas?i=${encodeURIComponent(idea.id)}`}><Lightbulb size={16} aria-hidden /><span><span className="sr">Our idea: </span>{idea.title}</span></Link> : <Link className="use plain" href={xs[0].link}>See the funder</Link>; };
const group = (xs: Reason[], by: (s: Reason) => string) => [...xs.reduce((m, s) => m.set(by(s), [...(m.get(by(s)) ?? []), s]), new Map<string, Reason[]>())];

function Birthday({ s }: { s: Reason }) {
  const m = s.year ? milestone(s.year, s.read) : null;
  return <article className="bday">{m ? <p className="big"><b>{m.n}</b><span>years<br />in {m.year}</span></p> : <p>{s.text}</p>}<div><h3>{s.funder}</h3>{s.quote && <blockquote>“{s.quote}” <Src s={s} /></blockquote>}<p className="small">{s.plans ? <>They have announced something for it: “{s.plans.quote}” <a className="mute" href={s.plans.url} target="_blank" rel="noreferrer">{site(s.plans.url)}</a> Ask if youth groups can take part.</> : s.plans === null ? "Nothing announced on the pages we read. Ask if they plan to mark it, and if youth groups could take part." : "Counted from the founding year. Ask if they plan to mark it."}</p><Use xs={[s]} /></div><CakeSlice className="art" aria-hidden strokeWidth={1} /></article>;
}
function Someone({ name, xs }: { name: string; xs: Reason[] }) {
  const all = topics(xs.map((s) => s.text).join(" ")), Lead = all[0] ? TOPIC[all[0].key] : KIND[xs[0].kind];
  return <article className="someone"><header><i><Lead size={26} aria-hidden /></i><div><h3>{name}</h3><p className="small mute">{xs[0].title ? `${xs[0].title}, ` : ""}{xs[0].funder}</p></div></header>
    <Likes text={xs.map((s) => s.text).join(" ")} />
    {xs.map((s) => <p key={s.id} title={s.quote ? `“${s.quote}”` : undefined}>{s.text}{!s.stated && s.kind === "took part" && <span className="mute"> Seen once, so it may not be a hobby.</span>}</p>)}
    <footer><Use xs={xs} /><Src s={xs[0]} /></footer></article>;
}
const News = ({ s }: { s: Reason }) => { const I = s.person ? UserPlus : Megaphone; return <li><i><I size={19} aria-hidden /></i><div><p>{s.text}</p><p className="small mute">{s.funder}. <Src s={s} /></p></div><Use xs={[s]} /></li>; };
const Routine = ({ name, xs }: { name: string; xs: Reason[] }) => <details><summary><strong>{name}</strong><span className="mute">{xs[0].text}</span><b>{xs.length}</b></summary><ul>{xs.map((s) => <li key={s.id}>{s.text} <Src s={s} /></li>)}</ul><Use xs={xs} /></details>;

/** The rare reasons are big, the routine ones fold away. Nearly every funder gives; few have a birthday. */
export function Reasons({ d }: { d: Ideas }) {
  const [only, setOnly] = useState<string>("all"), live = d.signals.filter((s) => s.now), old = d.signals.filter((s) => !s.now), of = (...k: SignalKind[]) => live.filter((s) => k.includes(s.kind));
  const parts = [["bday", "Anniversaries", "milestone", of("milestone")], ["who", "What people care about", "interest", of("interest", "took part")], ["news", "What is new", "change", of("change")]] as const;
  if (!d.signals.length) return <section className="panel"><p>No reasons found in this round.</p></section>;
  const people = group(parts[1][3], (s) => `${s.person}|${s.funder}`).sort((a, b) => Number(b[1].some((s) => s.kind === "interest")) - Number(a[1].some((s) => s.kind === "interest")));
  return <div className="whys"><div className="kinds" role="group" aria-label="Show">{[["all", "Everything", null, live] as const, ...parts].filter((p) => p[3].length).map(([k, l, i, xs]) => <button key={k} aria-pressed={only === k} onClick={() => setOnly(k)}>{i && <SignalIcon kind={i} size={18} />}{l}<b>{k === "who" ? people.length : xs.length}</b></button>)}</div>
    {parts.filter(([k, , , xs]) => xs.length && (only === "all" || only === k)).map(([k, l, i, xs]) => <section key={k} aria-label={l}><h2><SignalIcon kind={i} size={24} />{l}</h2>
      {k === "bday" ? <div className="bdays"><More xs={xs} n={2} what="anniversaries">{(s) => <Birthday key={s.id + s.funder} s={s} />}</More></div>
        : k === "who" ? <div className="folks"><More xs={people} n={6} what="people">{([n, v]) => <Someone key={n} name={v[0].person ?? v[0].funder} xs={v} />}</More></div>
        : <ul className="news"><More xs={xs} n={6} what="updates">{(s) => <News key={s.id + s.funder} s={s} />}</More></ul>}</section>)}
    {!!old.length && <details className="fold"><summary>Background, no reason to call by itself ({old.length})</summary><div className="routine">{group(old, (s) => s.funder).sort((a, b) => b[1].length - a[1].length).map(([n, v]) => <Routine key={n} name={n} xs={v} />)}</div></details>}</div>;
}

export const Score = ({ n }: { n: number }) => <b className="score" style={{ "--n": `${n}%` } as React.CSSProperties} title="What to look at first, out of 100. Not a chance of getting the money."><span>{n}</span></b>;
export const Likes = ({ text }: { text: string }) => { const all = topics(text); return all.length ? <ul className="likes">{all.map((t) => { const I = TOPIC[t.key]; return <li key={t.key}><I size={16} aria-hidden />{t.label}</li>; })}</ul> : null; };
/** The best idea for this funder and why to call now, wherever the funder or the person shows up. Name a person and theirs come first. */
export function Pitch({ m, who, max = 2 }: { m?: Mark; who?: string; max?: number }) {
  if (!m) return null; const theirs = (o: Mark["offers"][number]) => Number(!!who && o.to.startsWith(who + ",")), offers = [...m.offers].sort((a, b) => theirs(b) - theirs(a) || b.points - a.points).slice(0, max), reasons = m.reasons.filter((r) => !who || !r.person || r.person === who).sort((a, b) => Number(b.person === who) - Number(a.person === who)).slice(0, who ? 4 : 2);
  if (!offers.length && !reasons.length) return null;
  return <div className="pitch">{reasons.map((r) => <p key={r.id} className="why"><i><SignalIcon kind={r.kind} size={18} /></i><span>{r.text} <a className="small mute" href={r.url} target="_blank" rel="noreferrer" title={r.quote ? `“${r.quote}”` : undefined}>{site(r.url)}</a></span></p>)}
    {who && <Likes text={reasons.filter((r) => r.person === who).map((r) => r.text).join(" ")} />}
    {offers.map((o) => <Link key={o.id} className="offer" href={`/ideas?i=${encodeURIComponent(o.id)}`}><Score n={o.points} /><span><strong>{o.title}</strong><span className="small mute">{theirs(o) ? "Idea to bring to them" : o.to ? `Idea. Talk to ${o.to}` : "Idea. No name to write to yet"}</span></span></Link>)}</div>;
}
