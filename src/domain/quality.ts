/** How good a recommendation is, judged by what kind of recommendation it is. Code measures it, a different and stronger AI gives a second opinion, and the lower of the two counts. No I/O. */
import type { Opening, Opportunity } from "./opportunity";
import { forMoney, kindOf } from "./kinds";
import { entityKey } from "./research";
import type { Part } from "./signals";

export const DIMS = { specificity: "Only fits this funder", novelty: "Something RSF may not know", evidence: "Backed by sources", value: "Worth having", feasibility: "RSF can do it", action: "First step is clear", advantage: "Beats the obvious ask" } as const;
export type Dim = keyof typeof DIMS;
export type Mark = { n: 0 | 1 | 2; why: string };
export type Review = { model: string; scores: Partial<Record<Dim, Mark>>; wrong: { claim: string; why: string }[]; better: string; step?: "right" | "too much"; softer?: string };
export type Quality = { level: "Exceptional" | "Good" | "Generic"; total: number; share: number; marks: Record<Dim, Mark> };
export const GROUPS = { value: "Opportunity", ready: "Readiness", evidence: "Evidence" } as const;
export type Group = keyof typeof GROUPS;
const IN: Record<string, Group> = { money: "value", mission: "value", lasting: "value", fresh: "value", doable: "ready", people: "ready", timing: "ready", proof: "evidence" };
/** One number hides too much: a great idea with open questions is not the same as an easy, dull one. */
export const three = (parts: Part[]): Record<Group, number> => Object.fromEntries((Object.keys(GROUPS) as Group[]).map((g) => { const xs = parts.filter((p) => IN[p.key] === g), w = xs.reduce((a, p) => a + p.weight, 0); return [g, w ? Math.round(xs.reduce((a, p) => a + p.value * p.weight, 0) / w) : 0]; })) as Record<Group, number>;

const live = (o: Opportunity) => o.openings.filter((x) => x.verdict !== "drop"), words = (o: Opportunity) => new Set(entityKey(`${o.title} ${o.builds_on} ${o.what}`).split(" ").filter((w) => w.length > 4));
/** Plans that come to the same thing: the same program and the same kind of ask, or mostly the same words. */
export const alike = (a: Opportunity, b: Opportunity) => { const x = words(a), y = words(b), both = [...x].filter((w) => y.has(w)).length; return a.builds_on === b.builds_on && a.how === b.how && !/something new/i.test(a.builds_on) && a.title.toLowerCase().split(/\W+/).filter((w) => w.length > 4 && b.title.toLowerCase().includes(w)).length >= 2 || both / Math.max(1, Math.min(x.size, y.size)) > 0.6; };
/** How strong a plan is before anybody judges the idea, so a safe request does not win only for being safe. */
const base = (o: Opportunity) => { const n = three(o.parts); return (n.value + n.ready + n.evidence) / 3; };
/** A good grant to apply for is worth having even when anybody would think of it, so being new is not counted for a request for money. */
const counted = (o: Opportunity): Dim[] => (Object.keys(DIMS) as Dim[]).filter((k) => k !== "novelty" || !forMoney(o.how) || kindOf(o.how) !== "funding");
const RARE = ["milestone", "interest", "change", "event", "took part"], PLAIN = /operating support|operational support|general (fund|operating|support)|introductory letter|invitation to|request (for|to)|donation for|introduction for|grant for/i;
/** The seven questions, answered from the records. */
export function measure(o: Opportunity, all: Opportunity[], reach: (x: Opening) => boolean = (x) => !!x.person?.email): Record<Dim, Mark> {
  const xs = live(o), x = xs[0], twins = all.filter((y) => y !== o && y.id !== o.id && alike(o, y)).length, n = three(o.parts), plain = PLAIN.test(o.title) || (!o.lens ? false : o.lens === "usual"), mark = (n: number, why: string): Mark => ({ n: Math.max(0, Math.min(2, n)) as Mark["n"], why });
  const anchors = [o.signals.some((s) => RARE.includes(s.kind)) && "a reason found in public", xs.some((y) => y.program) && "their own program", xs.some((y) => y.warm === "direct") && "a real tie to RSF", o.host === "funder" && "it happens at their place"].filter(Boolean) as string[];
  const rivals = all.filter((y) => y.id !== o.id && live(y).some((z) => xs.some((k) => k.cand === z.cand))), usual = rivals.filter((y) => y.lens === "usual" || PLAIN.test(y.title)).sort((a, b) => base(b) - base(a))[0], best = !rivals.some((y) => base(y) > base(o)), over = usual ? (() => { const u = three(usual.parts); return [n.value > u.value + 4 && "worth more", n.ready > u.ready + 4 && "easier to start", o.hours[1] < usual.hours[1] * 0.6 && "much less work", n.evidence > u.evidence + 4 && "better backed", anchors.length >= 2 && "about them and nobody else"].filter(Boolean) as string[]; })() : [], needs = o.partners.length > 0 || o.host === "partner", cash = ["grant", "sponsor", "host", "milestone"].includes(o.how);
  return {
    specificity: mark(anchors.length >= 2 ? 2 : anchors.length, anchors.length ? `Rests on ${anchors.join(" and ")}` : "It could be sent to any funder"),
    novelty: mark(plain ? 0 : twins === 0 && o.lens && o.lens !== "usual" ? 2 : twins <= 1 ? 1 : 0, plain ? "The request anyone would make" : twins ? `${twins} more like it on the list` : "Nothing else like it on the list"),
    evidence: mark(n.evidence >= 75 ? 2 : n.evidence >= 50 ? 1 : 0, o.parts.find((p) => p.key === "proof")?.why ?? ""),
    value: mark(n.value >= 68 ? 2 : n.value >= 50 ? 1 : 0, o.parts.find((p) => p.key === "money")?.why ?? ""),
    // A partner matters only to a plan that needs one, and a price only to a plan that spends money.
    feasibility: mark((o.hours[1] <= 45 ? 2 : o.hours[1] <= 90 ? 1 : 0) - (needs && !o.partners.some((p) => p.ran) ? 1 : 0) - (cash && !plain && !o.budget && (o.prices?.length ?? 0) > 2 ? 1 : 0), `About ${o.hours[1]} hours at most${needs ? o.partners.some((p) => p.ran) ? ", with a group that already does this" : ", and no proven partner" : ""}`),
    action: mark(xs.some((y) => reach(y) || y.warm === "direct") ? 2 : x?.person ? 1 : 0, xs.some(reach) ? "There is a person and a way to reach them" : x?.warm === "direct" ? "RSF already knows them" : x?.person ? "A name, but no address yet" : "Nobody to write to yet"),
    advantage: mark(plain ? (best ? 1 : 0) : usual ? (over.length >= 2 ? 2 : over.length) : best ? 2 : 1, usual && !plain ? `Next to the plain request “${usual.title}” it is ${over.length ? over.join(" and ") : "not clearly better"}` : best ? "The best one found for this funder" : "Another idea for them ranks higher"),
  };
}
/** True facts and real fit are not up for a trade. After that a zero anywhere keeps it from being exceptional. */
export function quality(o: Opportunity, all: Opportunity[], reach?: (x: Opening) => boolean): Quality {
  const mine = measure(o, all, reach), marks = Object.fromEntries((Object.keys(DIMS) as Dim[]).map((k) => { const r = o.review?.scores[k]; return [k, r && r.n < mine[k].n ? r : mine[k]]; })) as Record<Dim, Mark>, ns = Object.values(marks).map((m) => m.n), total = ns.reduce<number>((a, n) => a + n, 0), only = counted(o), share = only.reduce((a, k) => a + marks[k].n, 0) / (only.length * 2), fits = live(o).some((x) => ["Strong", "Partial"].includes(x.mission)), sound = marks.evidence.n > 0 && fits;
  // Nobody is called exceptional without a second opinion.
  return { level: sound && o.review && !ns.includes(0) && total >= 11 ? "Exceptional" : sound && marks.specificity.n > 0 && share >= 8 / 14 ? "Good" : "Generic", total, share, marks };
}
/** Puts the quality of the idea into its score, then orders the list. */
export function judged(all: Opportunity[], reach?: (x: Opening) => boolean): Opportunity[] {
  const q = new Map(all.map((o) => [o, quality(o, all, reach)]));
  for (const o of all) { const p = o.parts.find((y) => y.key === "idea"), r = q.get(o)!; if (!p) continue; p.value = Math.round(r.share * 100); p.why = `${r.total} of 14 on the seven questions below${counted(o).length < 7 ? ", without the one about being new" : ""}${o.review ? ", after a second opinion" : ""}`; o.points = Math.round(o.parts.reduce((a, y) => a + y.value * y.weight, 0) / 100); }
  return all.sort((a, b) => b.points - a.points);
}
/** A short list beats a long one: the best few for each funder, no two alike, never more than one plain request or one visit. A sound request for money always keeps its place, because visits pay no bills. */
export function best(all: Opportunity[], n: number): { keep: Opportunity[]; rest: Opportunity[] } {
  const count = new Map<string, number>(), keep: Opportunity[] = [], rest: Opportunity[] = [], plain = (o: Opportunity) => (o.lens ? o.lens === "usual" : PLAIN.test(o.title));
  // The best of each kind for a funder goes first: a visit and a grant are not rivals. Then the next best of any kind.
  const seen = new Set<string>(), lead: Opportunity[] = [], later: Opportunity[] = []; for (const o of all) { const at = live(o).map((x) => `${x.cand}|${kindOf(o.how)}`); if (at.some((k) => !seen.has(k))) { lead.push(o); at.forEach((k) => seen.add(k)); } else later.push(o); }
  const money = (o: Opportunity) => kindOf(o.how) === "funding", visit = (o: Opportunity) => kindOf(o.how) === "relationship";
  for (const o of [...lead.filter(money), ...lead.filter((o) => !money(o)), ...later]) { const at = live(o).map((x) => x.cand), full = at.every((c) => (count.get(c) ?? 0) >= n), twin = keep.some((k) => live(k).some((x) => at.includes(x.cand)) && (alike(k, o) || (plain(k) && plain(o)) || (visit(k) && visit(o)))); if (full || twin) rest.push(o); else { keep.push(o); for (const c of at) count.set(c, (count.get(c) ?? 0) + 1); } }
  return { keep, rest };
}
/** What to do with it today, in one line. */
export function advice(o: Pick<Opportunity, "parts" | "steps">): string { const n = three(o.parts), first = o.steps[0]?.text ?? ""; return n.ready >= 65 && n.evidence >= 65 ? `Ready to start. ${first}` : n.value >= 60 ? `Worth the effort, not ready for a formal ask. ${first}` : `Small but simple. ${first}`; }
