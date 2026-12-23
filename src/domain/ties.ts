/** Warm links, traced from who RSF really knows to each funder. Every hop rests on something published or on RSF's own records. No I/O. */
import type { Rated } from "./facts";
import { entityKey } from "./research";

/** Somebody or some group RSF has a real tie to, and where that is written down. */
export type Tie = { name: string; kind: "org" | "person"; text: string; url: string | null; from: "site" | "return" | "records"; sure: boolean };
/** direct: RSF and the funder know each other. step: one group or person stands between them. lead: nobody RSF knows, but they have been funded by it. */
export type Way = "direct" | "step" | "lead";
export type Link = { path: string[]; state: "documented" | "possible"; way: Way; note: string; urls: string[] };
export type Near = { name: string; people: { name: string; title: string; url: string }[]; grants: { to: string; amount: number; url: string; youth: boolean }[]; namedBy: { who: string; url: string }[] };

export const personKey = (n: string) => { const w = n.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(dr|mr|mrs|ms|jr|sr|phd|md|esq|cpa|ii|iii)\b\.?/g, " ").replace(/[^a-z' -]/g, " ").trim().split(/\s+/); return `${w[0]} ${w[w.length - 1]}`; };
/** Names shared by hundreds of separate groups. These only match in full. */
const CHAINS = /^(boys and girls|girls inc|ymca|ywca|rotary|kiwanis|lions|pop warner|little league|police activities|big brothers|united way|salvation army|community|city|county|school|high school|university|college|santa cruz( county)?|monterey( county| bay)?|central coast)\b/;
/** A town, or a word like "community", names nobody in particular. */
const VAGUE = new Set("san francisco jose santa cruz clara mateo barbara monterey bay area county city of north south east west central coast valley scotts watsonville salinas aptos soquel capitola felton hollister marina seaside carmel oakland los angeles california silicon community school schools high college university church team".split(" ")), vague = (k: string) => { const w = k.split(" "); return w.every((x) => VAGUE.has(x)) && !(w.length > 2 && /\b(high|college|university)\b/.test(k)); };
const full = (n: string) => n.toLowerCase().replace(/&/g, " and ").replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter((w) => w && !["the", "inc", "of", "for", "and", "llc", "co", "corp"].includes(w)).join(" ").replace(/(?<= \w+ .*) county$/, "");
export function sameGroup(a: string, b: string) {
  const x = entityKey(a), y = entityKey(b), f = full(a); if (f === full(b)) return f.length > 3 && !vague(f) && f !== "community foundation";
  if (x.length < 4 || y.length < 4 || vague(x) || vague(y)) return false; if (x === y) return true;
  const [s, l] = x.length < y.length ? [x, y] : [y, x]; return !CHAINS.test(s) && (s.includes(" ") || s.length > 7) && l.startsWith(s + " ");
}
/** Being written about is not knowing someone. A story counts only when it names who could make the introduction. */
const PRESS = /\b(news(paper| outlet| site| station)?|article|featured|interview(ed)?|profiled?|reporter|magazine|podcast|press|story (on|about)|covered)\b/i;
const usd = (n: number) => "$" + n.toLocaleString("en-US"), end = (t: string) => t.replace(/[.\s]*$/, ".");

/** Every way from RSF to one funder, best first. Boards say which groups a person sits on. */
export function trace(f: Near, net: Tie[], boards: Map<string, { org: string; title: string; url: string }[]>): Link[] {
  const out: Link[] = [], src = (...u: (string | null | undefined)[]) => [...new Set(u.filter((x): x is string => !!x))], groups = net.filter((t) => t.kind === "org" && !(t.from === "site" && PRESS.test(t.text))), mine = net.filter((t) => t.kind === "person"), find = (n: string) => groups.filter((t) => sameGroup(t.name, n)).sort((a, b) => Number(b.sure) - Number(a.sure))[0];
  const add = (l: Link) => { if (!out.some((x) => x.path.join() === l.path.join())) out.push(l); }, us = (t: Tie) => (t.sure ? "documented" : "possible") as Link["state"];
  const d = find(f.name); if (d) add({ path: ["RSF", f.name], state: us(d), way: "direct", note: end(d.text), urls: src(d.url) });
  const people = f.people.filter((p, i, a) => p.name.trim().includes(" ") && a.findIndex((y) => personKey(y.name) === personKey(p.name)) === i);
  for (const p of people) {
    const k = personKey(p.name), who = `${p.name}${p.title ? `, ${p.title} at ${f.name},` : ` at ${f.name}`}`, own = mine.find((t) => personKey(t.name) === k);
    if (own) add({ path: ["RSF", p.name, f.name], state: "possible", way: "direct", note: `${who} is named by RSF too. ${end(own.text)}`, urls: src(p.url, own.url) });
    for (const b of boards.get(k) ?? []) { const t = sameGroup(b.org, f.name) ? undefined : find(b.org); if (t) add({ path: ["RSF", t.name, p.name, f.name], state: "possible", way: "step", note: `${who} is also listed at ${t.name}. ${end(t.text)}`, urls: src(p.url, b.url, t.url) }); }
  }
  for (const g of [...f.grants].sort((a, b) => b.amount - a.amount)) { const t = sameGroup(g.to, f.name) ? undefined : find(g.to); if (t) add({ path: ["RSF", t.name, f.name], state: us(t), way: "step", note: `${f.name} gave ${usd(g.amount)} to ${t.name}. ${end(t.text)}`, urls: src(g.url, t.url) }); }
  for (const s of f.namedBy) { const t = sameGroup(s.who, f.name) ? undefined : find(s.who); if (t) add({ path: ["RSF", t.name, f.name], state: us(t), way: "step", note: `${t.name} names ${f.name} as a supporter. ${end(t.text)}`, urls: src(s.url, t.url) }); }
  const rank = (l: Link) => (l.way === "direct" ? 0 : 2) + (l.state === "documented" ? 0 : 1), real = out.sort((a, b) => rank(a) - rank(b)).slice(0, 5);
  if (real.length) return real;
  // Nobody in between. The best a cold start gets is someone this funder has already paid.
  const paid = f.grants.filter((g) => g.youth && !sameGroup(g.to, f.name)).sort((a, b) => b.amount - a.amount).filter((g, i, a) => a.findIndex((y) => sameGroup(y.to, g.to)) === i).slice(0, 2);
  return paid.map((g) => ({ path: [g.to, f.name], state: "possible", way: "lead", note: `${g.to} got ${usd(g.amount)} from ${f.name}, so they know how the process works.`, urls: src(g.url) }));
}

const PLAIN_NAME = /^(the|of|for|and|inc|llc|foundation|fund|trust|company|corporation|community|family|charitable|center|association|league|national|american|youth|football|county|city|san|santa|new|california)$/i;
/** Where the founder played, studied or worked, in RSF's own published words. A funder with that name in it is not a stranger, and nobody there is claimed to know RSF. */
export function past(funder: string, deep: { text: string; url: string }[], founder: string): Link | null {
  const own = funder.split(/[\s,]+/).filter((w) => w.length > 2 && !PLAIN_NAME.test(w)), name = own.length && /^\p{Lu}{3,}$/u.test(own[0]) ? own[0] : own.length > 1 ? own.slice(0, 2).join(" ") : ""; if (!name) return null;
  const last = founder.replace(/,.*/, "").trim().split(/\s+/).at(-1)!, re = new RegExp(`\\b${name.replace(/[^\p{L}\p{N} ]/gu, ".")}\\b`), hit = deep.find((f) => f.text.includes(last) && re.test(f.text) && /\b(former|played|player|worked|graduat\w+|studied|attended|degree|coached|career)\b/i.test(f.text));
  return hit ? { path: ["RSF", founder.replace(/,.*/, ""), funder], state: "possible", way: "step", note: `${end(hit.text)} That is a real reason to write to ${funder}. No one there is known to RSF yet.`, urls: [hit.url] } : null;
}

/** Always an answer. Looking and finding nothing means a cold start, which is worth knowing. */
export function warmth(links: Link[], looked: number): Rated {
  const a = links.find((l) => l.way !== "lead");
  if (!a) return { value: "Weak", reason: `No tie found between them and the ${looked} people and groups RSF is connected to. This is a cold start.${links[0] ? ` ${links[0].note}` : ""}`, facts: [] };
  return { value: a.way === "direct" && a.state === "documented" ? "Strong" : "Partial", reason: a.note, facts: [] };
}
export const WARM = { Strong: "Knows RSF", Partial: "A way in", Weak: "Cold start", Unknown: "Not checked" } as const;

type Hop = { from_node: string; to_node: string; state: string };
/** One line to draw per funder: the best-proven way from RSF, never more than two stops in between. */
export function chain<T extends Hop>(edges: T[]): T[] {
  const ok = (e: Hop) => e.state === "documented" || e.state === "confirmed", all: T[][] = [], walk = (p: T[]) => { const more = p.length < 3 ? edges.filter((e) => e.from_node === p[p.length - 1].to_node && !p.includes(e)) : []; if (!more.length) all.push(p); for (const e of more) walk([...p, e]); };
  for (const e of edges.filter((e) => e.from_node === "RSF" && e.state !== "declined")) walk([e]);
  const share = (p: T[]) => p.filter(ok).length / p.length; return all.sort((a, b) => share(b) - share(a) || a.length - b.length)[0] ?? edges.slice(0, 3);
}
