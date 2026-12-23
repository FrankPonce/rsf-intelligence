import Link from "next/link"; import { Needs, type Match } from "@/components/needs"; import { Head } from "@/components/ui";
import { getConcepts, getNeeds, getProspects } from "@/db/queries"; import { composeOptions, matchNeed, type Funder } from "@/domain/needs";
export default async function Page({ searchParams }: { searchParams: Promise<{ need?: string; funder?: string }> }) {
  const sp = await searchParams, needs = await getNeeds(), cur = needs.find((n) => n.id === sp.need) ?? needs[0] ?? null, ps = await getProspects(), today = new Date().toLocaleDateString("en-CA");
  const ev = ps.find((p) => p.cohort === "event"), next = { name: ev?.name ?? "RSF event", confirmed: ps.some((p) => p.questions.some((q) => q.kind === "event" && q.status === "answered")) }, w = { fits: 0, check: 1, no: 2 }, yes = (m: Match) => m.reasons.filter((r) => r.ok).length;
  const matches: Match[] = !cur ? [] : ps.filter((p) => ["institution", "individual"].includes(p.cohort)).map((p) => {
    const f: Funder = { id: p.id, name: p.name, kind: p.kind, need: p.need, focus: p.focus, lane: p.lane, said: p.stand.text, size: { text: p.size.text, max: p.size.max }, claims: p.claims.map((c) => ({ field: c.field, text: c.text })), dates: p.dates.map(({ label, day, kind }) => ({ label, day, kind })), suppressed: p.action?.status === "suppressed", rank: p.rank, contact: p.people[0]?.name ?? null, warm: p.edges.some((e) => ["documented", "confirmed"].includes(e.state)) };
    return { f: { ...f, claims: [] }, ...matchNeed(cur, f, today), options: composeOptions(cur, f, next) };
  }).sort((a, b) => w[a.status] - w[b.status] || yes(b) - yes(a) || (a.f.rank ?? 99) - (b.f.rank ?? 99) || (b.share ?? 0) - (a.share ?? 0));
  return <><Head title="Match a cost" sub="Start from something RSF has to pay for, then see who could help"><Link className="btn" href="/about#needs">What RSF needs</Link></Head><Needs needs={needs} cur={cur} matches={matches} sel={sp.funder ?? null} concepts={await getConcepts()} /></>;
}
