import Link from "next/link";
import { ActionForm, Answer } from "@/components/answer";
import { day } from "@/domain/format"; import { Head } from "@/components/ui";
import { photoRow } from "@/domain/media";
import { getIntel, winners } from "@/db/intel";
import { getCounts, getDates, getProspects, getQuestions, sortQuestions } from "@/db/queries";

const bare = (t: string) => t.replace(/\s*\[[^\]]*\]/g, "");
export default async function Overview() {
  const ps = await getProspects(), counts = await getCounts(), dates = await getDates(), qs = sortQuestions(await getQuestions(), ps);
  const today = new Date().toLocaleDateString("en-CA"), soon = dates.filter((d) => d.day >= today && (d.org_id || !process.env.RSF_HOSTED));
  const queue = ps.filter((p) => p.action?.status === "open" && (p.rank || p.cohort === "sponsor")).sort((a, b) => (a.rank ?? 50) - (b.rank ?? 50));
  const [first, ...rest] = queue, active = ps.filter((p) => p.action?.owner && p.action.status === "open").length;
  const intel = await getIntel(), won = winners(intel), top = won[0], topOrg = ps.find((p) => p.id === top?.orgId), fresh = won.slice(1, 4), shots = photoRow(fresh);
  const next = first?.dates.find((d) => d.day >= today);
  return <>
    <Head title="Overview" sub="Who to talk to next, and what is in the way"><Link className="btn" href="/present">Present</Link></Head>
    <div className="stats"><Link href="/explore?view=list"><b>{counts.longlist}</b>prospects</Link><Link href="/pipeline"><b>{counts.shortlist}</b>shortlisted</Link><Link href="/relationships"><b>{active}</b>with an owner</Link>{intel ? <Link href="/explore?view=list&type=found"><b>{intel.finds.filter((f) => !f.orgId && f.state === "new").length}</b>new finds</Link> : <Link href="/calendar"><b>{soon.length}</b>dates ahead</Link>}</div>
    <div className="board">
      {top ? <section className="hero lead"><h2>{bare(top.dossier!.actions[0] ?? `Write to ${top.name}`)}</h2><p>{bare(top.dossier!.ask.first)}</p>
        <dl className="facts"><div><dt>Who</dt><dd>{top.name}</dd></div><div><dt>Would support</dt><dd>{top.dossier!.need}</dd></div><div><dt>Typical gift</dt><dd>{top.size.text}</dd></div><div><dt>Timing</dt><dd>{top.stand.text}</dd></div></dl>
        <p className="small mute">{top.case}</p>
        {topOrg?.action && <ActionForm key={topOrg.id + topOrg.action.owner + topOrg.action.due} {...topOrg.action} />}
        <div className="row"><Link className="btn red" href={`/explore?sel=${topOrg ? topOrg.id : `find:${encodeURIComponent(top.key)}`}`}>See the whole plan</Link>{topOrg && <Link className="btn" href={`/studio?org=${topOrg.id}`}>Prepare outreach</Link>}<Link className="btn" href="/pipeline">Shortlist</Link></div></section>
        : first ? <section className="hero lead"><h2>{first.action!.text}</h2><p>{first.action!.ask}</p>
        <dl className="facts"><div><dt>Who</dt><dd>{first.name}</dd></div><div><dt>Would support</dt><dd>{first.need}</dd></div><div><dt>Timing</dt><dd>{first.action!.due ? `Due ${day(first.action!.due)}` : next ? `${next.label}, ${day(next.day)}` : "No deadline found"}</dd></div></dl>
        <p className="small mute">{first.rank ? `First because it holds priority ${first.rank} on the shortlist.` : "First because staff confirmed the sponsor would welcome a follow-up."}{first.action!.caution && ` ${first.action!.caution}`}</p>
        <ActionForm key={first.id + first.action!.owner + first.action!.due} {...first.action!} />
        <div className="row"><Link className="btn red" href={`/studio?org=${first.id}`}>Prepare outreach</Link><Link className="btn" href={`/explore?view=list&sel=${first.id}`}>Open evidence</Link></div></section>
        : <section className="hero lead"><h2>No open next steps</h2><p>Rank the shortlist or answer a staff question to create one.</p></section>}
      <section className="tiles" aria-label="Next in line">{fresh.map((f, i) => <Link key={f.key} href={`/explore?sel=${f.orgId ?? `find:${encodeURIComponent(f.key)}`}`} className="tile" style={{ backgroundImage: `linear-gradient(180deg,#0b0b0c00 8%,#0b0b0cb8 60%,#0b0b0cf0),url(/photos/${shots[i]}.jpg)` }}><span className="tag fresh">{f.stand.text}</span><strong>{f.name}</strong><span className="small">{f.past.fitting ? `${f.past.fitting} local youth and school gifts on its tax return` : f.found}</span><span className="small mute">Typical gift: {f.size.text.toLowerCase()}</span></Link>)}
        {!fresh.length && rest.slice(0, 3).map((p, n) => <Link key={p.id} href={`/explore?view=list&sel=${p.id}`} className="tile" style={{ backgroundImage: `linear-gradient(180deg,#0b0b0c00 8%,#0b0b0cb8 60%,#0b0b0cf0),url(/photos/${["training", "flag", "coaching"][n]}.jpg)` }}><strong>{p.action!.text}</strong><span className="small mute">{p.name}. {p.action!.owner ?? "No owner yet"}</span></Link>)}</section>
      <section className="panel soon"><header><h2>Coming up</h2><Link href="/calendar">Calendar</Link></header><ul className="list">{soon.slice(0, 4).map((d) => <li key={d.id}><strong>{day(d.day)}</strong><span className="small">{d.label}</span></li>)}{!soon.length && <li className="mute">No dates ahead.</li>}</ul></section>
      <section className="panel waiting"><header><h2>Waiting on a person</h2><Link href="/relationships">All {qs.length} questions</Link></header><p className="small mute">The ones that could change the top five come first.</p><ul className="list">{qs.slice(0, 5).map((q) => <li key={q.id}><Link className="small mute" href={`/explore?view=list&sel=${q.org_id}`}>{q.org}</Link><Answer q={q} /></li>)}</ul></section>
    </div>
  </>;
}
