import { Present, type Slide } from "@/components/present"; import { getProspects } from "@/db/queries"; import { getIdeas } from "@/db/ideas"; import { day } from "@/domain/format"; import { sizeLabel } from "@/domain/door"; import { inBrief, photoFor } from "@/domain/slides";
// Leadership view: no contact details, staff notes or route guesses on screen.
export default async function Page() {
  const five = (await getProspects()).filter((p) => p.rank).sort((a, b) => a.rank! - b.rank!), top = (await getIdeas())?.top ?? [], today = new Date().toISOString().slice(0, 10), used: string[] = [];
  const slides: Slide[] = [{ kind: "cover", title: "Who to approach next", sub: "Recommendations for RSF leadership" },
    ...(five.length ? [{ kind: "order", title: "First, second, third", rows: five.slice(0, 3).map((p) => ({ n: p.rank!, name: p.name, need: p.move.verb })) } satisfies Slide] : []),
    ...five.map((p): Slide => { const next = p.dates.filter((d) => d.day >= today).sort((a, b) => a.day.localeCompare(b.day))[0]; return { kind: "org", n: p.rank!, title: p.name, need: p.need ?? "", place: p.place ?? "", photo: (({ file, caption, aim }) => ({ file, caption, aim }))(photoFor({ name: p.name, need: p.need ?? "", place: p.place ?? "" }, used)), verb: p.move.verb, ask: p.move.text, because: inBrief(p.move.why, 150), size: p.size.text, sized: sizeLabel(p.size.basis), next: next ? { label: next.label, day: day(next.day) } : null, why: inBrief(p.rankReason), open: p.move.left ? [`Still to find out: ${p.move.left}`] : [] }; }),
    ...(top.length ? [{ kind: "start", title: top.length === 3 ? "Start with these three" : "Start with these", rows: top.map((i) => ({ who: i.who, what: inBrief(i.why) || i.title })) } satisfies Slide] : []),
    { kind: "close", title: "What we need from you", rows: ["An owner and date for the first three", "Answers to the few questions only RSF can settle", "Which RSF outcomes we may share outside"] }];
  return <Present slides={slides} pins={five.flatMap((p) => (p.lat != null && p.lng != null ? [{ n: p.rank!, name: p.name, lng: p.lng, lat: p.lat }] : []))} record={!process.env.RSF_HOSTED} />;
}
