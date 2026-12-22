"use client";
import Link from "next/link";
import { useState } from "react";
import type { Concept } from "@/db/queries";
import { eventMath, PURPOSES, type Funder, type Need, type Option, type Reason } from "@/domain/needs";
import { money } from "@/domain/rules";
import { day } from "@/domain/format";
import { BY, Fold, Form, type FieldSpec } from "./form";

const fields = (n?: Need): FieldSpec[] => [
  { name: "title", label: "Name", value: n?.title, hint: "For example, Spring girls' flag football season" }, { name: "purpose", label: "What is it for?", type: "select", options: PURPOSES.map((p) => [p.key, p.label]), value: n?.purpose },
  { name: "amount", label: "Amount needed", type: "number", value: n?.amount, half: true }, { name: "neededBy", label: "Needed by", type: "date", optional: true, value: n?.needed_by, half: true },
  { name: "uses", label: "What the money pays for", type: "area", value: n?.uses }, { name: "people", label: "Who it serves", optional: true, value: n?.people, half: true }, { name: "place", label: "Where", optional: true, value: n?.place, half: true },
  { name: "hours", label: "Staff hours available", type: "number", optional: true, value: n?.hours, half: true }, { name: "outcome", label: "What it should show", optional: true, value: n?.outcome, half: true }, BY];
export type Match = { f: Funder; status: "fits" | "check" | "no"; share: number | null; reasons: Reason[]; options: Option[] };
const ST = { fits: ["Fits", "green"], check: ["Worth checking", "sand"], no: ["Not for this", ""] } as const;

export function Needs({ needs, cur, matches, sel, concepts }: { needs: Need[]; cur: Need | null; matches: Match[]; sel: string | null; concepts: Concept[] }) {
  const m = matches.find((x) => x.f.id === sel) ?? matches.find((x) => x.status !== "no") ?? null, shown = matches.filter((x) => x.status !== "no"), out = matches.filter((x) => x.status === "no"), at = (f: string) => `/needs?need=${cur!.id}&funder=${f}`;
  return <div className="desk three">
    <section className="panel stack"><h2>What RSF needs money for</h2>{!!needs.length && <ul className="list">{needs.map((n) => <li key={n.id}><Link className="link" aria-current={n.id === cur?.id ? "true" : undefined} href={`/needs?need=${n.id}`}>{n.title}</Link><span className="small mute">{money(n.amount)}{n.needed_by && `, by ${day(n.needed_by)}`}{n.closed && ", closed"}</span></li>)}</ul>}
      {!needs.length && <p className="mute">Start with one real need. The list of funders then sorts itself by who could pay for it.</p>}
      <Fold label="Add a need" open={!needs.length}><Form path="needs" submit="Save need" fields={fields()} /></Fold>{cur && <Fold label={`Edit ${cur.title}`}><Form key={cur.id + cur.amount} path={`needs/${cur.id}`} submit="Save changes" keep fields={[...fields(cur), { name: "closed", label: "Status", type: "select", options: [["no", "Still needed"], ["yes", "Closed"]], value: cur.closed ? "yes" : "no" }]} /></Fold>}</section>
    <section className="panel"><h2>Who could pay for it</h2>{!cur ? <p className="mute">Add a need to see matches.</p> : <><ul className="list">{shown.map((x) => <li key={x.f.id}><div className="row between"><Link className="link" aria-current={x.f.id === m?.f.id ? "true" : undefined} href={at(x.f.id)}>{x.f.rank ? `${x.f.rank}. ` : ""}{x.f.name}</Link><span className={`tag ${ST[x.status][1]}`}>{ST[x.status][0]}</span></div><Why r={x.reasons} /></li>)}{!shown.length && <li className="mute">No funder on file could pay for this. A research round could look for some.</li>}</ul>
      {!!out.length && <Fold label={`${out.length} ruled out`}><ul className="list">{out.map((x) => <li key={x.f.id}><strong>{x.f.name}</strong><span className="small mute">{x.reasons.filter((r) => r.ok === false).map((r) => r.text).join(". ")}</span></li>)}</ul></Fold>}</>}</section>
    <section className="panel stack"><h2>{m ? `Ways to start with ${m.f.name}` : "Ways to start"}</h2>{m && cur ? <><p className="small mute">Hours are first guesses. Change them before you decide.</p>{m.options.map((o) => <Way key={m.f.id + cur.id + o.kind} o={o} n={cur} f={m.f} c={concepts.find((k) => k.org_id === m.f.id && k.need_id === cur.id && k.kind === o.kind)} />)}</> : <p className="mute">Pick a funder to compare a short meeting, an event and a pilot.</p>}</section></div>;
}
const Why = ({ r }: { r: Reason[] }) => <ul className="why">{r.map((x) => <li key={x.text} className={x.ok ? "yes" : x.ok === null ? "ask" : "no"}><span className="sr">{x.ok ? "Supports: " : x.ok === null ? "To check: " : "Rules out: "}</span>{x.text}</li>)}</ul>;

function Way({ o, n, f, c }: { o: Option; n: Need; f: Funder; c?: Concept }) {
  const start = { ...o.plan, ...(c?.plan ?? {}) }, [p, setP] = useState(start), num = (k: "cost" | "hours" | "income", l: string) => <label className="f"><span>{l}</span><input inputMode="numeric" value={p[k]} onChange={(e) => setP({ ...p, [k]: Number(e.target.value.replace(/\D/g, "")) || 0 })} /></label>;
  return <article className="way"><div className="row between"><h3>{o.title}</h3>{c && <span className={`tag ${c.decision === "accept" ? "green" : ""}`}>{{ accept: "Chosen", defer: "Later", reject: "Ruled out" }[c.decision]}</span>}</div><p>{o.what}</p><p><strong>Ask:</strong> {o.ask}</p>
    {o.blocked && <p className="note">{o.blocked}</p>}
    <div className="nums">{num("cost", "Cost")}{num("hours", "Staff hours")}{num("income", "Possible income")}</div>
    <p className="small mute">Assumes: {o.assumes.join("; ")}. It has failed if: {o.fails[0].toLowerCase() + o.fails.slice(1)}</p>
    {o.kind === "event" && <Fold label="Work out an event's numbers"><Calc onUse={(x) => setP({ ...p, ...x })} /></Fold>}
    {c && <p className="small">{c.by_name}: {c.reason}</p>}
    <Fold label={c ? "Change the decision" : "Decide"}><Form path="concepts" submit="Save decision" extra={{ orgId: f.id, needId: n.id, kind: o.kind, plan: p }} fields={[{ name: "decision", label: "Decision", type: "pick", options: [["accept", "Do this"], ["defer", "Later"], ["reject", "No"]] }, { name: "reason", label: "Why", type: "area" }, BY]} /></Fold></article>;
}
const CALC = [["players", "Players"], ["price", "Price each"], ["sponsorship", "Sponsor money"], ["fixed", "Fixed costs"], ["perPlayer", "Cost per player"], ["hours", "Staff hours"]] as const;
function Calc({ onUse }: { onUse: (x: { cost: number; hours: number; income: number }) => void }) {
  const [e, setE] = useState({ players: 0, price: 0, sponsorship: 0, fixed: 0, perPlayer: 0, hours: 0 }), r = eventMath(e);
  return <div className="stack"><div className="nums">{CALC.map(([k, l]) => <label className="f" key={k}><span>{l}</span><input inputMode="numeric" value={e[k]} onChange={(x) => setE({ ...e, [k]: Number(x.target.value.replace(/\D/g, "")) || 0 })} /></label>)}</div>
    <p aria-live="polite">{r.net < 0 ? `Loses ${money(-r.net)}` : `Clears ${money(r.net)}`}{r.perHour != null && `, or ${r.perHour < 0 ? "-" : ""}${money(Math.abs(r.perHour))} for each staff hour`}. {r.breakEven == null ? "Each player costs more than they pay, so more players will not fix it." : r.breakEven === 0 ? "Sponsors already cover the fixed costs." : `Breaks even at ${r.breakEven} players.`}</p><p className="small mute">Enter figures for the next event. Past prices are not offered here because the new ones are not set.</p>
    <div><button type="button" className="btn" onClick={() => onUse({ cost: r.cost, hours: e.hours, income: r.income })}>Use these numbers</button></div></div>;
}
