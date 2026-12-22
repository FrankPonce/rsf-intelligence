"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Award, CandidateRow, Claim, CycleRow, FindingRow, JobRow, PassRow, SearchRow } from "@/db/queries";
import { STRATEGIES } from "@/domain/research";
import { day } from "@/domain/format";
import { BY, ExportButton, Fold, Form, type FieldSpec } from "./form";
import { Recheck } from "./dossier";
import { send, useSend } from "./ui";

const PASS = [["Look wide", "New funders and open grants"], ["Check our facts", "Reads the pages our notes cite, eligibility first"], ["Look for disagreement", "News and filings on the top five"], ["Last open questions", "Only what could still change the next step"]];
const STATE: Record<string, [string, string]> = { running: ["Running", "sand"], paused: ["Paused", "sand"], completed: ["Done", "green"], partial: ["Done, with gaps", "sand"], cancelled: ["Stopped", ""], failed: ["Failed", "red"], queued: ["Waiting", ""] };
const Tag = ({ s }: { s: string }) => <span className={`tag ${STATE[s]?.[1] ?? ""}`}>{STATE[s]?.[0] ?? s}</span>;
const strat = (k: string) => STRATEGIES.find((s) => s.key === k)?.label ?? k, site = (u: string) => { try { return new URL(u).hostname.replace("www.", ""); } catch { return u; } };
export type SourceInfo = { label: string; what: string; terms: string; ready: boolean };

export function Round({ cur, passes, jobs, sources, orgs, geography, ownWords }: { cur: CycleRow | null; passes: PassRow[]; jobs: JobRow[]; sources: SourceInfo[]; orgs: [string, string][]; geography: string; ownWords: number }) {
  const router = useRouter(), { busy, run, status } = useSend(), last = passes.at(-1), live = last?.state === "running", id = cur?.id;
  useEffect(() => {
    if (!live || !id) return; let seen = "";
    const t = setInterval(async () => { const r = await fetch(`/api/cycles/${id}`).then((x) => x.json(), () => null), k = JSON.stringify(r); if (r && k !== seen) { seen = k; router.refresh(); } }, 1500);
    return () => clearInterval(t);
  }, [live, id, router]);
  // Asked for only when a paid source is connected.
  const money: FieldSpec[] = sources.some((s) => s.ready && s.label === "Web search") ? [{ name: "cents", label: "Most to spend, in cents", type: "number", value: cur?.cost_cap_cents ?? 0 }] : [];
  const src = <section className="panel"><h2>Where it looks</h2><p className="small mute">A round sends only plain search words and web addresses. The AI steps also see RSF&apos;s public pages, open rules, and which funders and sponsors RSF is tied to. Staff notes and contact lists stay here.</p><ul className="list">{sources.map((s) => <li key={s.label}><div className="row between"><strong>{s.label}</strong><span className={`tag ${s.ready ? "green" : ""}`}>{s.ready ? "On" : "Not connected"}</span></div><span className="small mute">{s.what}. {s.terms}</span></li>)}</ul></section>;
  if (!cur) return <div className="desk"><section className="panel stack"><h2>Start a research round</h2><p className="mute">A round has a purpose and firm limits. It works in up to four passes and stops for you between each one.</p>
    {ownWords < 7 && <p className="note">Your seven criteria are {ownWords ? `${ownWords} of 7 written` : "not written yet"}. The course wants them finished before the first search. <Link href="/coursework?doc=E07">Write them</Link></p>}
    <Form path="cycles" submit="Open the round" done="Round opened" fields={[{ name: "name", label: "Name", hint: "For example, Winter 2027" }, { name: "purpose", label: "What are you trying to find?", type: "select", options: ["New institutions", "Renewals", "Larger gifts", "Individual sponsors"].map((x) => [x, x]) }, { name: "geography", label: "Where", value: geography, half: true }, { name: "focus", label: "Subject to search for", value: "youth sports", half: true }, { name: "calls", label: "Most requests", type: "number", value: 80, half: true }, { name: "minutes", label: "Most minutes", type: "number", value: 30, half: true }, ...money]} /></section>{src}</div>;
  const n = (last?.n ?? 0) + 1, calls = passes.reduce((t, p) => t + p.calls, 0), mins = passes.reduce((t, p) => t + p.ms, 0) / 60000, dry = passes.length > 1 && passes.slice(-2).every((p) => p.candidates + p.findings === 0) && !live;
  return <div className="desk"><section className="panel stack"><header className="row between"><h2>{cur.name}</h2><span className="small mute">{cur.purpose}, {cur.geography}</span></header>
    <ol className="passes">{PASS.map(([t, d], i) => { const p = passes.find((x) => x.n === i + 1); return <li key={t} className={p ? "on" : ""}><b>{i + 1}</b><div><strong>{t}</strong><p className="small mute">{p?.stop_reason ?? d}</p>{p && <p className="small">{p.candidates} new prospects, {p.findings} things to review, {p.calls} requests</p>}</div>{p && <Tag s={p.state} />}</li>; })}</ol>
    <div className="meters"><Meter label="Requests" v={calls} max={cur.call_cap} /><Meter label="Minutes" v={mins} max={cur.minute_cap} /></div>
    <div className="row">
      {!live && last?.state !== "paused" && n <= 4 && <button className="btn red" disabled={busy} onClick={() => run(async () => { const r = await send<{ queued: number }>("POST", `cycles/${id}/passes`, { anyway: dry }); return r.queued ? `Started with ${r.queued} checks` : "Nothing left to check"; })}>{dry ? `Run pass ${n} anyway` : `Start pass ${n}`}</button>}
      {(live || last?.state === "paused") && <button className="btn" disabled={busy} onClick={() => run(async () => { await send("POST", `cycles/${id}/stop`, {}); return "Stopped. Results so far were kept."; })}>Stop this pass</button>}
      {!live && last?.state !== "paused" && <button className="btn" disabled={busy} onClick={() => run(async () => { await send("POST", `cycles/${id}/close`, {}); return "Round closed and saved for comparison"; })}>Close the round</button>}
    </div>{status}
    {dry && <p className="note">The last two passes found nothing new. More searching is unlikely to change the decision.</p>}
    <Fold label={last?.state === "paused" ? "Raise a limit to continue" : "Change the limits"} open={last?.state === "paused"}><Form key={`${cur.call_cap}-${cur.minute_cap}`} path={`cycles/${id}/limits`} submit="Save limits" done="Limits saved" red={false} keep fields={[{ name: "calls", label: "Most requests", type: "number", value: cur.call_cap, half: true }, { name: "minutes", label: "Most minutes", type: "number", value: cur.minute_cap, half: true }, ...money]} /></Fold>
    {!!last && <Fold label="Read one more page"><Form path={`cycles/${id}/read`} submit="Read it" done="Added to this pass" red={false} fields={[{ name: "orgId", label: "Which funder", type: "select", options: orgs }, { name: "url", label: "Page address", type: "url" }]} /></Fold>}
    <Fold label="Criteria frozen for this round">{cur.rubric.map((c) => <p key={c.key} className="small"><strong>{c.label}.</strong> {c.body ?? "Not written when this round opened."}</p>)}</Fold></section>
    {jobs.length ? <section className="panel"><h2>What it is doing</h2><ul className="list">{jobs.map((j) => <li key={j.id}><div className="row between"><span>{j.label}</span><Tag s={j.state} /></div>{j.result && <span className="small mute">{j.state === "queued" ? `${j.result} Trying again soon.` : j.result}</span>}</li>)}</ul></section> : src}</div>;
}
const Meter = ({ label, v, max }: { label: string; v: number; max: number }) => <div><span className="small">{label}: {v < 10 && v % 1 ? v.toFixed(1) : Math.round(v)} of {max}</span><meter min={0} max={max} value={v} aria-label={label} /></div>;

const KIND: Record<string, string> = { conflict: "Does not match our note", gone: "Dead link", changed: "Page changed", rule: "Possible rule", date: "Possible date", amount: "Amount" };
const USE: Record<string, [string, string][]> = {
  rule: [["rule", "It is a rule"], ["fact", "Just keep it"], ["dismiss", "Not useful"]], date: [["date", "Add the date"], ["fact", "Just keep it"], ["dismiss", "Not useful"]],
  amount: [["cap", "The most RSF could ask"], ["range", "A usual range"], ["fact", "Just keep it"], ["dismiss", "Not useful"]],
};
const findFields = (f: FindingRow): FieldSpec[] => [
  { name: "use", label: "What does it mean?", type: "pick", options: USE[f.kind] ?? [["fact", "Keep as a warning"], ["dismiss", "Already handled"]] },
  { name: "label", label: "In plain words", hint: "For example, “Serves Santa Cruz County residents” or “Spring applications close”", show: (v) => v.use === "rule" || v.use === "date" },
  { name: "state", label: "Does RSF meet it?", type: "pick", options: [["pass", "Yes"], ["fail", "No"], ["unresolved", "Not sure"]], show: (v) => v.use === "rule" },
  { name: "day", label: "Date", type: "date", half: true, show: (v) => v.use === "date" }, { name: "dateKind", label: "What happens", type: "select", options: [["closes", "Closes"], ["opens", "Opens"]], half: true, show: (v) => v.use === "date" },
  { name: "min", label: "Lowest", type: "number", optional: true, half: true, show: (v) => v.use === "range" }, { name: "max", label: "Highest", type: "number", half: true, show: (v) => v.use === "range" || v.use === "cap" }, BY];

export function Review({ candidates, findings, stale, names }: { candidates: CandidateRow[]; findings: FindingRow[]; stale: (Claim & { org: string })[]; names: Record<string, string> }) {
  const [all, setAll] = useState(false), c = candidates.filter((x) => all || x.state === "new"), f = findings.filter((x) => all || x.state === "new");
  return <div className="desk even"><section className="panel"><header className="row between"><h2>Possible prospects</h2><button className="chip" aria-pressed={all} onClick={() => setAll(!all)}>Show decided</button></header><ul className="list">{c.map((x) => <li key={x.id}><div className="row between"><strong>{x.program ? `${x.name}: ${x.program}` : x.name}</strong>{x.state !== "new" && <span className={`tag ${x.state === "accepted" ? "green" : ""}`}>{{ accepted: "Added", rejected: "Passed on", duplicate: "Duplicate" }[x.state]}</span>}</div>
    <span className="small mute">{x.why} {x.place && `${x.place}. `}Found through {strat(x.strategy).toLowerCase()}. {x.url && <a href={x.url} target="_blank" rel="noreferrer">{site(x.url)}</a>}</span>
    {x.twin && x.state === "new" && <span className="tag sand">{x.reason}{names[x.twin] ? "" : ", also in this list"}</span>}{x.state !== "new" && x.reason && <span className="small">{x.reason}</span>}
    {!x.org_id && <Fold label={x.state === "new" ? "Decide" : "Change"}><Form path={`candidates/${x.id}`} submit="Save decision" fields={[{ name: "to", label: "What should happen?", type: "pick", options: [["accepted", "Add to the long list"], ["rejected", "Pass"], ["duplicate", "Already have it"]] }, { name: "kind", label: "What is it?", type: "pick", options: [["foundation", "Foundation or agency"], ["company", "Company"]], show: (v) => v.to === "accepted" }, { name: "reason", label: "Why", type: "area" }, BY]} /></Fold>}</li>)}
    {!c.length && <li className="mute">Nothing waiting. Run pass 1, or log a search you did yourself.</li>}</ul></section>
    <section className="panel">{!!stale.length && <><h2>Facts to check again</h2><p className="small mute">Their source changed. They stay out of outside drafts until you answer.</p><ul className="list">{stale.map((c) => <li key={c.id}><Link className="small" href={`/explore?view=list&sel=${c.org_id}`}>{c.org}</Link><p>{c.text}</p>{c.urls[0] && <a className="small mute" href={c.urls[0]} target="_blank" rel="noreferrer">{site(c.urls[0])}</a>}<Recheck c={c} /></li>)}</ul></>}<h2>Found on funder pages</h2><p className="small mute">Exact sentences. None of them changes a score, a rule or an ask until you say what it means.</p><ul className="list">{f.map((x) => <li key={x.id}><div className="row between"><Link className="small" href={`/explore?view=list&sel=${x.org_id}`}>{x.rank ? `${x.rank}. ` : ""}{x.org}</Link><span className={`tag ${["conflict", "gone", "changed"].includes(x.kind) ? "sand" : ""}`}>{KIND[x.kind]}</span></div><p>{x.quote}</p><a className="small mute" href={x.url} target="_blank" rel="noreferrer">{site(x.url)}</a>
      {x.state === "new" ? <Fold label="Decide"><Form path={`findings/${x.id}`} submit="Save" fields={findFields(x)} /></Fold> : <span className="small">{x.state === "accepted" ? "Kept" : "Set aside"} by {x.by_name}</span>}</li>)}{!f.length && <li className="mute">Nothing waiting. Pass 2 reads the pages our notes cite.</li>}</ul></section></div>;
}

const PROVIDER: Record<string, string> = { filings: "Filings", federal: "Grants.gov", state: "California grants", news: "News", web: "Web", person: "By hand" };
export function Log({ searches, links }: { searches: SearchRow[]; links: Record<string, { label: string; url: string }[]> }) {
  const [s, setS] = useState<string>("employee"), own = searches.some((x) => x.strategy === "own"), cur = STRATEGIES.find((x) => x.key === s)!, ran = (k: string) => searches.filter((x) => x.strategy === k).length;
  return <div className="desk"><section className="panel stack"><h2>Six ways to look</h2><div className="opts">{STRATEGIES.map((x) => <button key={x.key} className="chip" aria-pressed={s === x.key} onClick={() => setS(x.key)}>{x.label} {ran(x.key) ? <span className="n">{ran(x.key)}</span> : null}</button>)}</div><p>{cur.hint}.</p>
    {!!links[s]?.length && <div><strong className="small">Open these, then log what you found</strong><ul className="list tight">{links[s].map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.label}</a></li>)}</ul></div>}
    {s === "own" && (own ? <div><strong className="small">Two more directions you could try</strong><ul className="list tight"><li>Contractors who partner with local school trades classes</li><li>Sponsors of scholarship events the size of RSF&apos;s, back to the person who holds that budget</li></ul></div> : <p className="note">Log one idea of your own first. Suggestions appear after that, so the idea stays yours.</p>)}
    <Form key={s} path="searches" submit="Log this search" extra={{ strategy: s }} fields={[{ name: "query", label: s === "warm" ? "Which relationship did you follow?" : "What did you search for?" }, { name: "found", label: "Did it turn anything up?", type: "pick", options: [["yes", "Yes"], ["no", "No"]] }, { name: "name", label: "New prospect it led to", optional: true, half: true, show: (v) => v.found === "yes" }, { name: "url", label: "Link", type: "url", optional: true, half: true, show: (v) => v.found === "yes" }, { name: "note", label: "What you saw", type: "area", optional: true }, BY]} /></section>
    <section className="panel"><header className="row between"><h2>Every search so far</h2><span className="small mute">Failed and empty ones stay</span></header><ul className="list">{searches.map((x) => <li key={x.id}><div className="row between"><strong>{x.query}</strong><span className={`tag ${x.state === "ok" ? "green" : x.state === "failed" ? "red" : ""}`}>{x.state === "ok" ? `${x.found} found` : x.state === "failed" ? "Could not read" : "Nothing found"}</span></div><span className="small mute">{strat(x.strategy)}, {PROVIDER[x.provider]}, {x.by_name === "App" ? "run by the app" : x.by_name}, {day(x.day)}. {x.note}</span>
      {!!x.items.length && <Fold label="See results"><ul className="list tight">{x.items.map((i) => <li key={i.url + i.title}><a href={i.url} target="_blank" rel="noreferrer">{i.title}</a><span className="small mute">{i.detail}</span></li>)}</ul></Fold>}</li>)}{!searches.length && <li className="mute">No searches yet.</li>}</ul></section></div>;
}

export type Change = { org: string; what: string; before: string; after: string };
export function Changes({ snaps, at, changes }: { snaps: { id: number; name: string; day: string }[]; at: number | null; changes: Change[] }) {
  const router = useRouter();
  return <div className="desk"><section className="panel stack"><h2>Compare with an earlier point</h2>{snaps.length ? <ul className="list">{snaps.map((s) => <li key={s.id}><button className="link" aria-current={s.id === at} onClick={() => router.push(`/research?tab=changes&from=${s.id}`)}>{s.name}</button><span className="small mute">{day(s.day)}{s.id === at && ", shown on the right"}</span></li>)}</ul> : <p className="mute">Closing a round saves one for you. You can also save one now and compare next quarter.</p>}
    <Form path="snapshots" submit="Save where things stand" done="Saved" red={false} fields={[{ name: "name", label: "Name", hint: "For example, Before the January board meeting" }]} /><ExportButton label="Export the handoff workbook" body={{ kind: "handoff" }} /></section>
    <section className="panel"><h2>{at ? "What changed since then" : "Nothing to compare yet"}</h2>{at && (changes.length ? <div className="scrollx"><table><thead><tr><th>Who</th><th>What</th><th>Before</th><th>Now</th></tr></thead><tbody>{changes.map((c) => <tr key={c.org + c.what}><td><strong>{c.org}</strong></td><td>{c.what}</td><td className="mute">{c.before}</td><td>{c.after}</td></tr>)}</tbody></table></div> : <p className="mute">Nothing has moved.</p>)}</section></div>;
}

/** Start from money someone like RSF already got, then ask whether RSF could get it too. */
export function Trail({ awards, peers, orgs }: { awards: Award[]; peers: string[]; orgs: Record<string, string> }) {
  const link = (p: string) => "https://projects.propublica.org/nonprofits/full_text_search?q=" + encodeURIComponent(`"${p}"`);
  return <div className="desk"><section className="panel stack"><h2>Who funds nonprofits like RSF?</h2><p className="mute">Pick a similar nonprofit, open the filings that mention it, and record each grant you find. The funder then goes through the same checks as any other prospect.</p>
    {peers.length ? <ul className="list tight">{peers.map((p) => <li key={p}><a href={link(p)} target="_blank" rel="noreferrer">Filings that mention {p}</a></li>)}</ul> : <p className="note">No similar nonprofits recorded yet. <Link href="/coursework?doc=E03">Add one</Link>, or type a name below.</p>}
    <datalist id="peers">{peers.map((p) => <option key={p} value={p} />)}</datalist>
    <Form path="awards" submit="Record this grant" fields={[{ name: "recipient", label: "Who got the grant" }, { name: "funder", label: "Who gave it" }, { name: "amount", label: "Amount", type: "number", optional: true, half: true }, { name: "year", label: "Year", type: "number", optional: true, half: true }, { name: "purpose", label: "What it paid for", optional: true }, { name: "url", label: "Page that shows it", type: "url" }, BY]} /></section>
    <section className="panel"><h2>Grants on record</h2><ul className="list">{awards.map((a) => <li key={a.id}><div className="row between"><strong>{a.funder}</strong><span className="tag">{a.amount ? `$${a.amount.toLocaleString()}` : "Amount not listed"}</span></div><span className="small mute">To {a.recipient}{a.year && `, ${a.year}`}{a.purpose && `, for ${a.purpose}`}. <a href={a.url} target="_blank" rel="noreferrer">{site(a.url)}</a></span>
      {a.org_id ? <Link className="small" href={`/explore?view=list&sel=${a.org_id}`}>On file as {orgs[a.org_id] ?? "a merged record"}</Link> : a.candidate_id ? <Link className="small" href="/research?tab=review">Waiting under To review</Link> : <Fold label="Test RSF against this funder"><Form path={`awards/${a.id}`} submit="Send to review" fields={[BY]} /></Fold>}</li>)}{!awards.length && <li className="mute">Nothing recorded yet.</li>}</ul></section></div>;
}
