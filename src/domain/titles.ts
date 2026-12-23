/** One person, one job title. A staff page beats a story from two years ago, and every screen reads the answer from here. No I/O. */
import type { Fact } from "./facts";

const WORDS: [RegExp, string][] = [[/&/g, " and "], [/\bceo\b/g, "chief executive officer"], [/\bcfo\b/g, "chief financial officer"], [/\bcoo\b/g, "chief operating officer"], [/\bvp\b/g, "vice president"], [/\bsvp\b/g, "senior vice president"], [/\bexec\b\.?/g, "executive"], [/\bdir\b\.?/g, "director"], [/\bmgr\b\.?/g, "manager"]];
/** Two spellings of one title come out the same. */
export const plainTitle = (t: string) => WORDS.reduce((s, [r, w]) => s.replace(r, w), t.toLowerCase()).replace(/[^a-z0-9]+/g, " ").replace(/\b(of|the|for|and)\b/g, " ").replace(/\s+/g, " ").trim();
const STAFF = /[/_-](team|staff|board|people|leadership|who-?we-?are|directory|directors|trustees)([/_.?-]|$)/i, STORY = /\/(blog|news|stor(y|ies)|press|events?)\b|\/20\d\d\//i;
/** How well a page knows who works there now. */
const trust = (f: Pick<Fact, "url" | "from">) => (f.from === "return" ? 0.5 : STORY.test(f.url) ? 1 : STAFF.test(f.url) ? 3 : 2);

/** The title on the page that knows best. When that page gives two, the one more pages agree on. */
export function bestTitle(facts: Pick<Fact, "url" | "from" | "data">[]): string {
  const by = new Map<string, { n: number; seen: Set<string>; as: { t: string; w: number }[] }>();
  for (const f of facts) { const t = f.data.title ?? "", k = plainTitle(t); if (!k) continue; const g = by.get(k) ?? { n: 0, seen: new Set<string>(), as: [] }; if (!g.seen.has(f.url)) g.n += trust(f); g.seen.add(f.url); g.as.push({ t, w: trust(f) }); by.set(k, g); }
  const rank = (g: { as: { w: number }[] }) => Math.max(...g.as.map((a) => a.w)), top = [...by.values()].sort((a, b) => rank(b) - rank(a) || b.n - a.n)[0]; if (!top) return ""; const best = rank(top); return top.as.filter((a) => a.w === best).sort((a, b) => b.t.length - a.t.length)[0].t;
}

type Has = { cands: { facts: Fact[] }[] };
/** Goes through everything a search found and gives each person the same title everywhere, also inside sentences. A title from another job is left alone. */
export function oneTitle<T extends Has>(run: T): T {
  const swap = new Map<string, { best: string; old: Set<string> }>();
  for (const c of run.cands) { const who = new Map<string, Fact[]>(); for (const f of c.facts) if (f.kind === "contact" && f.data.name && f.data.title) who.set(f.data.name, [...(who.get(f.data.name) ?? []), f]);
    for (const [n, fs] of who) { const all = new Set(fs.map((f) => f.data.title!)); if (all.size < 2) continue; const best = bestTitle(fs), had = swap.get(n); if (had) continue; all.delete(best); swap.set(n, { best, old: all }); } }
  if (!swap.size) return run;
  const names = [...swap.keys()], line = (t: string) => { for (const n of names) if (t.includes(n)) { const s = swap.get(n)!; for (const o of [...s.old].sort((a, b) => b.length - a.length)) for (const j of [", ", " ("]) { const i = t.indexOf(`${n}${j}${o}`), z = i + n.length + j.length + o.length; if (i >= 0 && !/^[\w&]|^ (and|&|of|for) /.test(t.slice(z))) t = t.slice(0, i) + `${n}${j}${s.best}` + t.slice(z); } } return t; };
  const walk = (v: unknown): unknown => { if (typeof v === "string") return line(v); if (Array.isArray(v)) return v.map(walk); if (!v || typeof v !== "object") return v; const o = v as Record<string, unknown>, s = typeof o.name === "string" ? swap.get(o.name) : undefined, out: Record<string, unknown> = {};
    // Quotes and the pages behind them stay exactly as printed.
    for (const [k, x] of Object.entries(o)) out[k] = k === "quote" || k === "said" || k === "url" || k === "facts" && Array.isArray(x) && x.some((f) => f && typeof f === "object") ? x : k === "title" && s && typeof x === "string" && s.old.has(x) ? s.best : walk(x); return out; };
  return { ...(walk({ ...run, cands: [] }) as T), cands: run.cands.map((c) => ({ ...(walk(c) as typeof c), facts: c.facts.map((f) => { const s = f.kind === "contact" && f.data.name ? swap.get(f.data.name) : undefined; return s && f.data.title && s.old.has(f.data.title) ? { ...f, data: { ...f.data, title: s.best } } : f; }) })) };
}
