/** What a fact found on the open web must prove before anything is built on it. No I/O. */
import { askSize, CRITERIA, laneFor, RATINGS, type Amount, type AmountKind, type GateState, type Lane, type Rating } from "./rules";

export const KINDS = ["rule", "amount", "deadline", "apply", "contact", "focus", "award", "sponsor", "news", "filing"] as const;
export type Kind = (typeof KINDS)[number];
export type Fact = { id: string; kind: Kind; text: string; quote: string; url: string; read: string; from: "page" | "return"; data: { amount?: AmountKind; min?: number | null; max?: number | null; program?: string; who?: string; day?: string | null; name?: string; title?: string; email?: string; phone?: string; effect?: "requires" | "excludes" | "allows"; site?: string } };
export type Raw = Record<string, unknown>;

const flat = (s: string) => s.normalize("NFKC").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
const digits = (s: string) => new Set([...flat(s).matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b|m\b|million|thousand|billion)?/g)].map((m) => Number(m[1].replace(/,/g, "")) * (/^k|^thou/.test(m[2] ?? "") ? 1e3 : /^m/.test(m[2] ?? "") ? 1e6 : /^b/.test(m[2] ?? "") ? 1e9 : 1)));
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const s = (v: unknown, n = 500) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const n = (v: unknown) => { const x = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/[$,\s]/g, "")) : NaN; return Number.isFinite(x) && x > 0 ? Math.round(x) : null; };

/**
 * Turns one suggested fact into a stored one, or says why not. The quote has to be on the page word for word,
 * and every number, name and date in the fact has to be inside that quote.
 */
export function proven(r: Raw, page: { url: string; text: string; read: string }, id: string): { fact: Fact } | { why: string } {
  const kind = (r.kind === "program" ? "focus" : r.kind) as Kind, quote = s(r.quote, 600), text = s(r.text, 400); if (!KINDS.includes(kind) || kind === "filing") return { why: "unknown kind" };
  if (quote.length < 8 || text.length < 8) return { why: "no quote" };
  if (!flat(page.text).includes(flat(quote))) return { why: "quote is not on the page" };
  const q = digits(quote); for (const x of digits(text)) if (!q.has(x)) return { why: `number ${x} is not in the quote` };
  const f: Fact = { id, kind, text, quote, url: page.url, read: page.read, from: "page", data: {} };
  if (kind === "amount") {
    const k = r.amount as AmountKind; if (!["range", "program_cap", "award", "cohort_total", "program_total", "match_cap"].includes(k)) return { why: "amount type missing" };
    const min = n(r.min), max = n(r.max); if (max === null || [min, max].some((x) => x !== null && !q.has(x))) return { why: "amount is not in the quote" };
    f.data = { amount: k, min, max, program: s(r.program, 120), who: s(r.who, 160) };
  }
  if (kind === "contact") {
    const name = s(r.name, 80), title = s(r.title, 120), email = s(r.email, 120), low = flat(page.text); if (!/^\p{Lu}[\p{L}.'’-]+(?: [\p{L}.'’“”"()-]+){1,4}$/u.test(name) || !title) return { why: "no named person with a title" };
    const at = low.indexOf(flat(name)); if (at < 0 || !flat(quote).includes(flat(name))) return { why: "name is not in the quote" };
    if (!low.slice(Math.max(0, at - 300), at + 500).includes(flat(title))) return { why: "title is not next to the name" };
    f.data = { name, title, ...(/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(email) && low.includes(email.toLowerCase()) ? { email } : {}) };
  }
  if (kind === "deadline") {
    const d = s(r.day, 10), m = d.match(/^(\d{4})-(\d\d)-(\d\d)$/), low = flat(quote);
    if (m && !((low.includes(MONTHS[Number(m[2]) - 1]) || new RegExp(`\\b0?${Number(m[2])}/0?${Number(m[3])}\\b`).test(low)) && new RegExp(`\\b0?${Number(m[3])}\\b|\\b${Number(m[3])}(?:st|nd|rd|th)\\b`).test(low))) return { why: "date is not in the quote" };
    // A page that gives no year has not said which year it means.
    f.data = { day: m && flat(page.text).includes(m[1]) ? d : null, program: s(r.program, 120) };
  }
  if (kind === "rule") f.data = { effect: (["requires", "excludes", "allows"] as const).find((x) => x === r.effect) ?? "requires", program: s(r.program, 120) };
  if (kind === "award") { const max = n(r.max), who = s(r.who, 120); if (who && !flat(quote).includes(flat(who))) return { why: "name is not in the quote" }; f.data = { who, max: max !== null && q.has(max) ? max : null }; }
  if (kind === "sponsor") { const name = s(r.name, 80); if (!name || !flat(quote).includes(flat(name))) return { why: "name is not in the quote" }; f.data = { name, who: s(r.who, 80) }; }
  return { fact: f };
}

/** how: what settled it. proof = evidence, shape = met by asking for the right thing, date = a window, step = something to do first. id ties it to a rule already in the records. */
export type Gate = { rule: string; state: GateState; reason: string; facts: string[]; id?: string; how?: "proof" | "shape" | "date" | "step" | "invited" | "ask"; day?: string; edge?: "opens" | "closes" | "news"; sure?: boolean; whole?: boolean; step?: string };
export type Rated = { value: Rating; reason: string; facts: string[] };
/** An average is not a limit. */
const AVERAGE = /\baverage|\bmedian/i;
/** Small side programs. Their limits say nothing about what a normal grant is. */
const SIDE = /sponsor|\bevent|audit|\bmatch|emergency|grad night|raffle|ticket/i;
/** An amount only sizes the ask if RSF could apply to that program. Everything else stays visible but does not count. */
export function sizeOf(facts: Fact[], shut: Set<string>, past: { count: number; median: number | null; low: number | null; high: number | null }, pick: string[] = []) {
  // A community foundation can run a dozen programs. The one RSF would apply to decides, when somebody has said which.
  // Ten dollars is the price of a license or a race entry, never the size of a gift.
  facts = facts.filter((f) => f.kind !== "amount" || (f.data.max ?? 250) >= 250);
  const chosen = facts.find((f) => pick.includes(f.id) && f.kind === "amount" && ["range", "program_cap"].includes(f.data.amount!) && f.data.max && !shut.has(f.id) && !AVERAGE.test(f.text) && !(f.data.min && f.data.max / f.data.min > 20));
  if (chosen) { const { min, max, program } = chosen.data; return { text: min && min < max! ? `${money(min)} to ${money(max!)}` : `Up to ${money(max!)}`, max: max!, min: min ?? null, basis: `${program ? `${program}. ` : ""}${chosen.text}`, from: "their rules" as const }; }
  const own = facts.filter((f) => f.kind === "amount" && !shut.has(f.id) && !AVERAGE.test(f.text)), main = own.filter((f) => !(f.data.amount === "program_cap" && SIDE.test(`${f.data.program} ${f.data.who}`))), range = main.find((f) => f.data.amount === "range" && f.data.max);
  const seen = past.count >= 3 && past.median ? { text: past.low === past.high ? `About ${money(past.median)}` : `${money(past.low!)} to ${money(past.high!)}`, max: past.high, min: null, basis: `Middle half of ${past.count} grants on their tax return. Half were ${money(past.median)} or less.`, from: "past grants" as const } : null;
  // "$5,000 to $500,000" helps nobody choose a number, so what they really gave says more.
  if (seen && range?.data.min && range.data.max! / range.data.min > 20 && !main.some((f) => f.data.amount === "program_cap")) return { ...seen, basis: `${seen.basis} They say grants run ${money(range.data.min)} to ${money(range.data.max!)}.` };
  const usable: Amount[] = main.map((f) => ({ kind: f.data.amount!, label: f.text, min: f.data.min ?? null, max: f.data.max ?? null }));
  const a = askSize(usable), min = usable.some((u) => u.kind === "program_cap" && u.max !== null) ? null : usable.find((u) => u.kind === "range")?.min ?? null; if (a.max !== null) return { ...a, min, from: "their rules" as const };
  if (seen) return seen;
  return { ...a, min: null, from: "unknown" as const };
}
const money = (x: number) => "$" + x.toLocaleString("en-US");
export const middle = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return { count: a.length, median: a.length ? a[Math.floor(a.length / 2)] : null, low: a.length ? a[Math.floor(a.length / 4)] : null, high: a.length ? a[Math.floor((a.length * 3) / 4)] : null }; };

/** Ratings and gates suggested by the model, kept only where they cite facts on file. */
export function checked(o: Raw, ids: Set<string>): { ratings: Record<string, Rated>; gates: Gate[]; dropped: number } {
  let dropped = 0; const cite = (v: unknown) => (Array.isArray(v) ? v.map(String).filter((x) => ids.has(x)) : []), rs = (o.ratings ?? {}) as Record<string, Raw>, ratings: Record<string, Rated> = {};
  for (const c of CRITERIA) {
    const r = rs[c.key] ?? {}, facts = cite(r.facts); let value = (RATINGS as readonly unknown[]).includes(r.value) ? (r.value as Rating) : "Unknown";
    if (value !== "Unknown" && !facts.length) { value = "Unknown"; dropped++; }
    ratings[c.key] = { value, reason: s(r.reason, 400) || "Nothing found yet.", facts };
  }
  const gates = (Array.isArray(o.gates) ? (o.gates as Raw[]) : []).flatMap((g): Gate[] => { const facts = cite(g.facts), rule = s(g.rule, 200); if (!rule || !facts.length) { dropped++; return []; } return [{ rule, state: (["pass", "fail", "unresolved"] as const).find((x) => x === g.state) ?? "unresolved", reason: s(g.reason, 300), facts }]; });
  return { ratings, gates, dropped };
}
const POINTS: Record<Rating, number> = { Strong: 3, Partial: 1.5, Unknown: 0.5, Weak: 0 }, WEIGHT: Record<string, number> = { mission: 3, geography: 3, size: 2, warm: 1.5, flag: 0.8, corporate: 0.4, trades: 0.4 };
/** Order for today's outreach. It is not a chance of winning. */
export function score(c: { ratings: Record<string, Rated>; gates: Gate[]; contact: boolean; howToApply: boolean; dated: boolean; gifts?: number; soon?: boolean }): { lane: Lane; points: number } {
  const lane = laneFor(c.gates), base = Object.entries(WEIGHT).reduce((a, [k, w]) => a + w * POINTS[c.ratings[k]?.value ?? "Unknown"], 0), open = c.gates.filter((g) => g.state === "unresolved").length;
  return { lane, points: Math.round((base + (c.contact ? 2 : 0) + (c.howToApply ? 2 : 0) + (c.dated ? 1 : 0) + Math.min(c.gifts ?? 0, 8) * 0.25 + (c.soon ? 1.5 : 0) + (lane === "eligible" ? 2 : 0) - Math.min(open, 3) * 0.6 - (lane === "blocked" ? 100 : 0)) * 10) / 10 };
}

/** Takes out the sentences a second reader could not find in the evidence. */
export const without = (text: string, wrong: string[]) => wrong.reduce((t, w) => (w.length > 15 ? t.replace(w, "") : t), text).replace(/\s{2,}/g, " ").trim();

export type Topic = "rules" | "size" | "when" | "who" | "history" | "ask";
export type Objective = { id: string; org: string; topic: Topic; question: string; why: string; value: number; tries: number; state: "open" | "answered" | "stuck"; origin: "gap" | "challenge" | "conflict" };
const DECIDES: Record<Topic, number> = { rules: 5, size: 3, who: 3, history: 2, when: 2, ask: 4 };
/** Work goes where an answer could still change who is called first: rules before money, leaders before the rest, less each time it fails. */
export const worth = (o: Pick<Objective, "topic" | "tries" | "origin">, place: number) => Math.round(DECIDES[o.topic] * (place < 8 ? 1 : place < 16 ? 0.6 : 0.3) * (o.origin === "gap" ? 1 : 1.4) * 0.55 ** o.tries * 100) / 100;
/** Two sources that give different ceilings for the same program need a closer look, not an average. */
export const conflicts = (facts: Fact[]) => { const a = facts.filter((f) => f.kind === "amount" && ["range", "program_cap"].includes(f.data.amount!) && f.data.program); return a.flatMap((x, i) => a.slice(i + 1).filter((y) => x.url !== y.url && flat(x.data.program!) === flat(y.data.program!) && x.data.max !== y.data.max).map((y) => ({ a: x, b: y }))); };
