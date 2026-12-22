"use client";
import Link from "next/link";
import { useState } from "react";
import { Copy, Mail } from "lucide-react";
import type { Idea, Ideas as Data } from "@/db/ideas";
import { SIGNALS } from "@/domain/signals";
import { Reasons, SignalIcon } from "./reasons";
import { Head } from "./ui";

const usd = (n: number) => "$" + n.toLocaleString("en-US"), site = (u: string) => { try { return new URL(u).hostname.replace("www.", ""); } catch { return u; } };
const IS = { met: "True today", if: "True once it happens", unknown: "Nobody knows yet", no: "In the way" } as const;
const live = (o: Idea) => o.openings.filter((x) => x.verdict !== "drop"), hours = ([a, b]: [number, number]) => `${a} to ${b} hours`;
const Score = ({ n }: { n: number }) => <b className="score" style={{ "--n": `${n}%` } as React.CSSProperties} title="What to look at first, out of 100. Not a chance of getting the money."><span>{n}</span></b>;

/** What RSF could do, best first. Each one was researched, argued against and scored before it got here. */
export function Ideas({ d, first }: { d: Data | null; first?: string }) {
  const [id, setId] = useState(first ?? d?.list[0]?.id), [came, setCame] = useState(first), o = d?.list.find((x) => x.id === id) ?? d?.list[0], [view, setView] = useState<"ideas" | "why" | "events">("ideas");
  if (first !== came) { setCame(first); if (first) { setId(first); setView("ideas"); } }
  if (!d || !o) return <><Head title="Ideas" sub="What RSF could do, and who might pay for it" /><section className="panel"><p>No ideas yet. They appear here after the next research round.</p></section></>;
  return <div className="ideas"><Head title="Ideas" sub="What RSF could do, who might pay for it, and what to do first" search={false}><div className="seg">{([["ideas", `Ideas (${d.list.length})`], ["why", `Reasons to call (${d.signals.length})`], ["events", "What events earn"]] as const).map(([k, l]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>)}</div></Head>
    {view === "ideas" && <div className="desk two"><section className="panel stack" aria-label="Ideas, best first">{d.list.map((x) => <button key={x.id} className="icard" aria-pressed={x.id === o.id} onClick={() => setId(x.id)}><Score n={x.points} /><span><strong>{x.title}</strong><span className="small mute">{x.label} · {live(x)[0].funder}{live(x).length > 1 && ` and ${live(x).length - 1} more`}</span>{x.signals[0] && <span className="small hot sig"><SignalIcon kind={x.signals[0].kind} />{SIGNALS[x.signals[0].kind]}: {x.signals[0].person ?? live(x)[0].funder}</span>}</span></button>)}
      {!!d.dropped.length && <details className="fold"><summary>Looked at and dropped ({d.dropped.length})</summary><div><ul className="bul small">{d.dropped.map((x) => <li key={x.title + x.funder}><b>{x.title}</b> ({x.funder}). {x.why}</li>)}</ul></div></details>}</section>
      <One key={o.id} o={o} /></div>}
    {view === "why" && <Reasons d={d} />}
    {view === "events" && <section className="panel stack"><p>What local nonprofits kept from their own events after costs, from their tax returns. The middle result, so one huge gala does not set the bar.</p><table><thead><tr><th>Kind of event</th><th>Usually kept</th><th>Costs, share of what came in</th><th>Results counted</th><th>Best nearby</th></tr></thead><tbody>{d.events.map((e) => <tr key={e.type}><td><strong>{e.type}</strong></td><td>{usd(e.kept)}</td><td>{e.share}%</td><td>{e.count}</td><td className="small">{e.best.slice(0, 2).map((b) => <span key={b.org + b.name}><a href={b.url} target="_blank" rel="noreferrer">{b.org}</a>, {usd(b.took - b.cost)} </span>)}</td></tr>)}</tbody></table>{!d.events.length && <p>None read in this round.</p>}</section>}
  </div>;
}
function One({ o }: { o: Idea }) {
  const xs = live(o), x = xs[0], [copied, setCopied] = useState(false), [go, ...then] = o.steps;
  return <article className="panel idea"><header><Score n={o.points} /><div><h2>{o.title}</h2><p>{o.what}</p></div></header>
    {!!o.signals.length && <div className="now"><strong className="sig"><SignalIcon kind={o.signals[0].kind} size={20} />Why now</strong><p>{o.hook || o.signals[0].text}</p>{o.signals.map((s) => <p key={s.id} className="small mute">{s.quote ? `“${s.quote}”` : s.text} <a href={s.url} target="_blank" rel="noreferrer">{site(s.url)}</a></p>)}</div>}
    <dl className="facts"><div><dt>{x.size.from === "their rules" ? "They offer" : x.size.from === "past grants" ? "Past gifts" : "Gift size"}</dt><dd>{x.size.text}</dd></div><div><dt>RSF&apos;s time, our estimate</dt><dd>{hours(o.hours)}</dd></div><div><dt>Who to contact</dt><dd>{x.person ? <>{x.person.name}<span className="small mute">{x.person.title}, <a href={x.person.url} target="_blank" rel="noreferrer">source</a></span></> : "No name found yet"}</dd></div><div><dt>Builds on</dt><dd>{o.builds_on}</dd></div></dl>
    <div className="move"><strong>Do this first</strong><p>{go.text}</p></div>
    <div className="cols"><section><h3>Then</h3><ol className="bul">{then.map((s) => <li key={s.text}>{s.text}</li>)}</ol>
      {!!o.partners.length && <><h3>Possible partners</h3><ul className="bul">{o.partners.map((p) => <li key={p.name}><b>{p.name}</b>, not asked yet. {p.known ?? p.facts[0]?.text ?? ""} {p.site && <a className="small" href={p.site} target="_blank" rel="noreferrer">{site(p.site)}</a>}</li>)}</ul></>}
      {xs.length > 1 && <><h3>Who else could pay</h3><ul className="bul">{xs.slice(1).map((y) => <li key={y.cand}><Link href={y.link}>{y.funder}</Link>, {y.size.text.toLowerCase()}. {y.ask}</li>)}</ul><p className="small mute">Two funders cannot pay for the same cost. Ask each for a different part.</p></>}
      {x.habit && <><h3>How they give</h3><p>{x.habit}</p></>}</section>
    <section><h3>What has to be true</h3><ul className="conds">{x.conditions.map((c) => <li key={c.rule} className={c.state}><b>{IS[c.state]}</b><span>{c.rule}. <span className="mute">{c.text}</span>{[...new Set(c.facts.map((f) => o.src[f]?.url).filter(Boolean))].slice(0, 2).map((u) => <a key={u} className="small" href={u} target="_blank" rel="noreferrer" title={c.facts.map((f) => o.src[f]).find((s) => s?.url === u)?.said}> {site(u)}</a>)}</span></li>)}</ul></section></div>
    {o.note && <section className="paper msg"><b>{o.note.subject}</b><p className="pre">{o.note.body}</p><div className="row"><a className="btn dark" href={`mailto:${encodeURIComponent(x.person?.email ?? "").replace("%40", "@")}?subject=${encodeURIComponent(o.note.subject)}&body=${encodeURIComponent(o.note.body)}`}><Mail size={16} aria-hidden />Open in my email</a><button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(`${o.note!.subject}\n\n${o.note!.body}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {} }}><Copy size={16} aria-hidden />{copied ? "Copied" : "Copy"}</button></div></section>}
    <div className="cols"><section><h3>Why it scores {o.points}</h3><ul className="parts">{o.parts.map((p) => <li key={p.key}><span>{p.label}</span><i style={{ "--n": `${p.value}%` } as React.CSSProperties} /><span className="small mute">{p.why}</span></li>)}</ul><p className="small mute">It says what to look at first. It is not a chance of getting the money.</p>{o.beats && <p className="small">{o.beats}</p>}</section>
      <section>{!!o.similar.length && <><h3>Gifts nearby for the same kind of work</h3><ul className="bul small">{o.similar.map((s) => <li key={s.funder + s.to}><a href={s.url} target="_blank" rel="noreferrer">{s.funder}</a> gave {usd(s.amount)} to {s.to} ({s.year}){s.purpose && `: ${s.purpose}`}</li>)}</ul></>}{o.events && <><h3>Events like it nearby</h3><p>The middle one of {o.events.count} kept {usd(o.events.kept)} after costs.</p></>}{!!o.prices.length && <><h3>Still needs a price</h3><p>{o.prices.join(", ")}</p></>}</section></div>
    <p><Link className="btn" href={x.link}>See everything on {x.funder}</Link></p></article>;
}
