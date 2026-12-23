import { LOOK } from "@/db/client";
import Link from "next/link";
import { ListOrdered, Mail, Play, Search } from "lucide-react";
import { ActionForm, Answer } from "@/components/answer";
import { Deep } from "@/components/deep";
import { Head, Lane } from "@/components/ui";
import { getIdeas } from "@/db/ideas";
import { getIntel } from "@/db/intel";
import { getReady } from "@/db/letters";
import { getDates, getProspects, getQuestions, sortQuestions } from "@/db/queries";
import { sizeLabel } from "@/domain/door";
import { day } from "@/domain/format";
import { photoFor } from "@/domain/slides";

/** Today: the same five, in the same order and with the same first move, as the slides and the emails. */
export default async function Today() {
  const hosted = LOOK, ps = await getProspects(), five = await getReady(), qs = sortQuestions(await getQuestions(), ps), today = new Date().toLocaleDateString("en-CA"), soon = (await getDates()).filter((d) => d.day >= today && d.org_id), used: string[] = [];
  const ideas = await getIdeas(), idea = ideas?.list.find((i) => !i.rests.length) ?? ideas?.list[0], chance = ideas?.top.find((i) => i.who !== five[0]?.p.name), finds = ((await getIntel())?.finds ?? []).filter((f) => !f.orgId && f.state === "new" && f.lane === "eligible").length, [first, ...rest] = five, shots = five.map((x) => photoFor({ name: x.p.name, need: x.p.need ?? "", place: x.p.place ?? "" }, used).file);
  return <>
    <Head title="Today" sub="Who to talk to next, and what to do about each">{!hosted && <Link className="btn wide" href="/find"><Search size={16} aria-hidden />Find new opportunities</Link>}<Link className="btn wide" href="/pipeline"><ListOrdered size={16} aria-hidden />Shortlist</Link><Link className="btn wide" href="/present"><Play size={16} aria-hidden />Present</Link></Head>
    <div className="firsts">
      {first && <section className="hero lead"><p className="small">Your next conversation</p><h2>{first.p.name}</h2><p className="verb">{first.p.move.verb}</p><p>{first.p.move.text}</p><Link className="btn red" href={`/start?org=${first.p.id}`}><Mail size={17} aria-hidden />{first.letter ? "Read the email" : "Write the email"}</Link>
        <Deep label="Why them"><p>{first.p.move.why}{first.p.move.checked && ` Checked ${day(first.p.move.checked)}.`}</p>{first.p.move.left && <p>Still to find out: {first.p.move.left}</p>}<p className="small mute">{first.p.stand.text}. {sizeLabel(first.p.size.basis)}: {first.p.size.text}.</p><Link className="btn" href={`/explore?view=list&sel=${first.p.id}`}>See the evidence</Link></Deep></section>}
      {chance && <section className="panel stack"><p className="small mute">New opportunity</p><h2>{chance.title}</h2><p className="mute">{chance.who}</p><p>{chance.ask}</p><div><Link className="btn" href={`/ideas?i=${encodeURIComponent(chance.id)}`}>View opportunity</Link></div></section>}
      {!!qs[0] && <section className="panel stack"><p className="small mute">Needs your answer: {qs[0].org}</p><Answer q={qs[0]} />{qs.length > 1 && <Link className="small" href="/relationships#questions">{qs.length - 1} more questions</Link>}</section>}
      <nav className="onward" aria-label="More on Today"><Link href="/pipeline"><b>Shortlist</b><span className="mute">The {five.length} to approach, in order</span></Link><Link href="/calendar"><b>Calendar</b><span className="mute">{soon[0] ? `Next: ${soon[0].label}, ${day(soon[0].day)}` : "Nothing dated ahead"}</span></Link></nav>
    </div>
    <div className="board today">
      {first ? <section className="hero lead"><p className="verb">{first.p.move.verb}</p><h2>{first.p.name}</h2><p>{first.p.move.text}</p>
        <dl className="facts"><div><dt>Would support</dt><dd>{first.p.need ?? "Not set yet"}</dd></div><div><dt>{sizeLabel(first.p.size.basis)}</dt><dd>{first.p.size.text}</dd></div><div><dt>Status</dt><dd>{first.p.stand.text}</dd></div></dl>
        <p className="small mute">{first.p.move.why} {first.p.move.src && <a href={first.p.move.src} target="_blank" rel="noreferrer">{new URL(first.p.move.src).hostname.replace("www.", "")}</a>}{first.p.move.checked && `, checked ${day(first.p.move.checked)}`}{first.p.move.left && ` Still to find out: ${first.p.move.left}`}</p>
        {!hosted && first.p.action && <ActionForm key={first.p.id + first.p.action.owner + first.p.action.due} {...first.p.action} />}
        <div className="row"><Link className="btn red" href={`/start?org=${first.p.id}`}><Mail size={17} aria-hidden />{first.letter ? "Read the email" : "Write the email"}</Link><Link className="btn" href={`/explore?sel=${first.p.id}`}>See the evidence</Link></div></section>
        : <section className="hero lead"><h2>No shortlist yet</h2><p>Pick five in Explore, and what to do about each shows here.</p><div><Link className="btn red" href="/pipeline">Open the shortlist</Link></div></section>}
      <section className="tiles" aria-label="Next in line">{rest.map((x, i) => <Link key={x.p.id} href={`/start?org=${x.p.id}`} className="tile" style={{ backgroundImage: `linear-gradient(180deg,#0b0b0c30 0,#0b0b0cc8 48%,#0b0b0cf5),url(/photos/${shots[i + 1]}.jpg)` }}><span className="row between"><b className="rank">{x.p.rank}</b><Lane s={x.p.stand} /></span><strong>{x.p.name}</strong><span className="do">{x.p.move.verb}</span><span className="small mute">{x.p.move.text}</span></Link>)}</section>
      <section className="panel waiting">{idea && <Link className="pick" href={`/ideas?i=${idea.id}`}><b className="score" style={{ "--n": `${idea.points}%` } as React.CSSProperties}><span>{idea.points}</span></b><span><span className="small hot">Best idea right now</span><strong>{idea.title}</strong><span className="small mute">{idea.label}, {idea.openings.find((x) => x.verdict !== "drop")!.funder}</span></span></Link>}<header><h2>Waiting on a person</h2><Link href="/relationships#questions">All {qs.length} questions</Link></header><p className="small mute">The ones that could change the top five come first.</p><ul className="list">{qs.slice(0, 5).map((q) => <li key={q.id}><Link className="small mute" href={`/explore?view=list&sel=${q.org_id}`}>{q.org}</Link><Answer q={q} /></li>)}</ul></section>
      <section className="panel soon"><header><h2>Coming up</h2><Link href="/calendar">Calendar</Link></header><ul className="list">{soon.slice(0, 4).map((d) => <li key={d.id}><strong>{day(d.day)}</strong><span className="small">{d.label}</span></li>)}{!soon.length && <li className="mute">No dates ahead.</li>}</ul>{!!finds && <Link className="small" href="/explore?view=list&type=found&lane=eligible">{finds} new finds ready to look at</Link>}</section>
    </div>
  </>;
}
