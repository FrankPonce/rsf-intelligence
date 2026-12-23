/** What RSF said about earlier finds moves the next ones a little. Simple counting, so anybody can see why. It never hides anything and never touches the score on the page. No I/O. */
import type { Item, Opinion } from "./lanes";
import { entityKey } from "./research";

/** What sort of thing a find is, kept with the rating so it still counts after the list has changed. */
export const tagsOf = (i: Pick<Item, "lane" | "who" | "sort">): string[] => [...(i.sort ? [`sort:${i.sort}`] : []), `lane:${i.lane}`, ...(entityKey(i.who) ? [`org:${entityKey(i.who)}`] : [])];
/** From minus 2 to 2. What came of it counts more than what somebody thought of it. */
export function verdict(o: Pick<Opinion, "marks" | "result">): number {
  const m = o.marks, yes = (v: boolean | undefined, n: number) => (v === undefined ? 0 : v ? n : -n), came = o.result ? { asked: 0, replied: 0.5, met: 1, partner: 2, funded: 2, no: -1 }[o.result] : 0;
  return Math.max(-2, Math.min(2, yes(m.act, 1) + yes(m.useful, 0.6) + yes(m.doable, 0.4) + came));
}
export type Nudge = { n: number; why: string };
const MOST = 12, SHARE = { sort: 1, lane: 0.4, org: 1 } as const, NEED = { sort: 2, lane: 3, org: 1 } as const;
/** One rating says little about a whole sort, so it takes two before a sort moves and three before a lane does. One bad answer from a group does count for that group. */
export function lean(said: Opinion[], tags: Record<string, string[]>): (id: string, mine: string[]) => Nudge | null {
  const by = new Map<string, { n: number; sum: number; up: number; ids: Set<string> }>();
  for (const o of said) { const v = verdict(o); if (!Object.keys(o.marks).length && !o.result) continue; for (const t of new Set(o.tags?.length ? o.tags : tags[o.id] ?? [])) { const x = by.get(t) ?? { n: 0, sum: 0, up: 0, ids: new Set<string>() }; x.n++; x.sum += v; if (v > 0) x.up++; x.ids.add(o.id); by.set(t, x); } }
  return (id, mine) => {
    const parts = mine.flatMap((t) => { const x = by.get(t), k = t.split(":")[0] as keyof typeof NEED; return !x || x.ids.has(id) || x.n < NEED[k] ? [] : [{ k, x, n: (x.sum / (x.n + 2)) * 9 * SHARE[k] }]; }), n = Math.round(Math.max(-MOST, Math.min(MOST, parts.reduce((a, p) => a + p.n, 0)))); if (Math.abs(n) < 2) return null;
    const top = parts.sort((a, b) => Math.abs(b.n) - Math.abs(a.n))[0], like = top.k === "org" ? "from this group" : top.k === "sort" ? "of this sort" : "like this";
    return { n, why: n > 0 ? `Moved up. RSF liked ${top.x.up} of ${top.x.n} ${like}.` : `Moved down. RSF did not get far with ${top.x.n - top.x.up} of ${top.x.n} ${like}.` };
  };
}
