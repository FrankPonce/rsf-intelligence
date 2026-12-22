import Link from "next/link";
import { Changes, Log, Review, Round, Trail } from "@/components/research"; import { Head } from "@/components/ui"; import { getIntel } from "@/db/intel"; import { flow } from "@/domain/flow";
import { db } from "@/db/client"; import { getAwards, getComparables, getProspects, getResearch, getSnapshots, getWriting } from "@/db/queries";
import { diffSnap, links, STRATEGIES, type Org } from "@/domain/research";
import { kick, snap, tools } from "@/research/engine";
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; from?: string }> }) {
  const { tab = "round", from } = await searchParams, r = await getResearch(), ps = await getProspects(), inst = ps.filter((p) => p.cohort === "institution");
  if (r.jobs.some((j) => ["queued", "running"].includes(j.state))) kick(); // picks up again after a restart
  const stale = ps.flatMap((p) => p.claims.filter((c) => c.stale).map((c) => ({ ...c, org: p.name })));
  const waiting = stale.length + r.candidates.filter((c) => c.state === "new").length + r.findings.filter((f) => f.state === "new").length;
  const tabs = [["round", "This round"], ["review", `To review (${waiting})`], ["trail", "Grant trail"], ["log", `Search log (${r.searches.length})`], ["changes", "What changed"]];
  const org: Org[] = inst.map((p) => ({ id: p.id, name: p.name, rank: p.rank, lane: p.lane, kind: p.kind, website: p.website, people: p.people.length, openGates: 0, urls: [] }));
  let body;
  if (tab === "review") body = <Review stale={stale} candidates={r.candidates} findings={r.findings} names={Object.fromEntries(ps.map((p) => [p.id, p.name]))} />;
  else if (tab === "trail") body = <Trail awards={await getAwards()} peers={(await getComparables()).map((c) => c.name)} orgs={Object.fromEntries(ps.map((p) => [p.id, p.name]))} />;
  else if (tab === "log") body = <Log searches={r.searches} links={Object.fromEntries(STRATEGIES.map((s) => [s.key, links(s.key, r.cur?.geography ?? "Monterey Bay", org)]))} />;
  else if (tab === "changes") { const s = await getSnapshots(), at = s.find((x) => String(x.id) === from) ?? s[0]; body = <Changes snaps={s.map(({ id, name, day }) => ({ id, name, day }))} at={at?.id ?? null} changes={at ? diffSnap(at.data, await snap(await db(), ps)) : []} />; }
  else { const w = await getWriting(), t = await tools(); body = <Round cur={r.cur} passes={r.passes} jobs={r.jobs} orgs={inst.map((p) => [p.id, p.name])} geography="Monterey Bay and Bay Area" ownWords={Object.keys(w).filter((k) => k.startsWith("E07/") && w[k].body).length} sources={t.providers.map((p) => ({ label: p.label, what: p.what, terms: p.terms, ready: p.ready() }))} />; }
  const i = tab === "round" ? await getIntel() : null, steps = i ? flow(i.log) : [];
  return <><Head title="Research" sub="Find new funders, and check the facts we already rely on" /><nav className="filters" aria-label="Research">{tabs.map(([k, l]) => <Link key={k} className="chip" aria-current={tab === k ? "page" : undefined} href={`/research?tab=${k}`}>{l}</Link>)}</nav>{i && steps.some((x) => x.made) && <ol className="flow" aria-label="How the last research ran">{steps.map((x) => <li key={x.title}><div className="row between"><strong>{x.title}</strong><span className={`by ${x.by === "Code" ? "" : "ai"}`}>{x.by === "Code" ? "Code" : "AI + code"}</span></div><span className="small mute">{x.what}.</span><span className="small">{x.made}</span></li>)}</ol>}{body}</>;
}
