/** Help that already exists: programs that give people, rides, space, goods or money to groups like RSF. Kept only when the program's own page says so. No I/O. */
import type { Raw } from "./facts";
import type { Demand } from "./nearby";
import { domainOf, entityKey } from "./research";
import type { Want, Wants } from "./wants";

export const CHECKS = { real: "It is running now", open: "A group like RSF can use it", here: "It works here", worth: "It saves real money or time", small: "The first step is small" } as const;
export type Check = keyof typeof CHECKS;
export type Help = { id: string; need: Want; org: string; name: string; gives: string; who: string; how: string; when: string; asks: string; quotes: { said: string; of: "gives" | "who" | "how" | "asks" }[]; url: string; read: string; demand: Demand; person: { name: string; title: string } | null; ask: string; hours: [number, number]; doubt: string; marks: Record<Check, number>; tie: string | null };
const flat = (s: string) => s.normalize("NFKC").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim().toLowerCase(), s = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const nums = (t: string) => t.match(/\d[\d,.]*\d|\d/g) ?? [];
/** Words that only somebody who is looking would print. "Apply" and "request" are on every form and prove nothing. */
const SEEKS = /\b(seek(s|ing)?|(are|is) looking for|in search of|needed|wanted|we need|call for|invit(e|es|ing)|now accepting|accepting (applications|requests|proposals|nominations)|(become|be) an? [\w -]{0,30}(host|partner|site)|recruiting)\b/i;
/** "Organizations seeking funding should have a plan" is about whoever applies. It does not say the page's owner wants anybody. */
const APPLICANT = /\b(organizations?|nonprofits?|non-profits?|applicants?|groups?|agencies|those|anyone|individuals|students|families|you|if)( (that|who|which))?( are| is)? (seek(s|ing)?|looking for|in search of)\b|\bseek(s|ing)? (funding|funds|grants?|support|assistance|help)\b/gi;
export const asking = (quote: string) => SEEKS.test(quote.replace(APPLICANT, " "));
/** A fund built from the nonprofit's own savings gives it nothing new. */
const OWN_MONEY = /\b(endow(ed|ment)|in perpetuity)\b/i;
/** The same two checks for results saved before they existed. */
export const recheck = (hs: Help[]): Help[] => hs.filter((h) => !(h.need !== "learning" && OWN_MONEY.test(h.gives))).map((h) => (h.demand === "asking" && !h.quotes.some((q) => q.of === "asks" && asking(q.said)) ? { ...h, demand: "standing", asks: "", quotes: h.quotes.filter((q) => q.of !== "asks") } : h));
/** What it gives has to be printed there, and so does who may use it or how. An offer with neither is only a claim. */
export function provenHelp(r: Raw, page: { url: string; text: string; read: string }, need: Want, org: string, id: string): Omit<Help, "ask" | "hours" | "doubt" | "marks" | "tie"> | { why: string } {
  const body = flat(page.text), on = (v: unknown, min: number) => { const t = s(v, 500); return t.length >= min && body.includes(flat(t)) ? t : ""; }, name = s(r.name, 100), gives = s(r.gives, 260), quote = on(r.quote, 20); if (name.length < 3 || gives.length < 10) return { why: "incomplete" }; if (need !== "learning" && OWN_MONEY.test(gives)) return { why: "it is RSF's own money, put away" }; if (!quote) return { why: "quote is not on the page" };
  const whoQ = on(r.who_quote, 12), howQ = on(r.how_quote, 8), asksQ = on(r.asks_quote, 12); if (!whoQ && !howQ) return { why: "does not say who may use it or how" };
  const all = flat([quote, whoQ, howQ, asksQ, on(r.when, 3)].join(" ")), who = whoQ ? s(r.who, 200) : "", how = howQ ? s(r.how, 220) : ""; if ([gives, who, how].some((t) => nums(t).some((n) => !all.includes(n)))) return { why: "number is not in the quotes" };
  const seeks = asksQ && asking(asksQ), person = s(r.person, 80), title = s(r.title, 100);
  return { id, need, org, name, gives, who, how, when: on(r.when, 3), asks: seeks ? s(r.asks, 200) : "", quotes: [{ said: quote, of: "gives" as const }, ...(whoQ ? [{ said: whoQ, of: "who" as const }] : []), ...(howQ ? [{ said: howQ, of: "how" as const }] : []), ...(seeks ? [{ said: asksQ, of: "asks" as const }] : [])].filter((q, i, a) => a.findIndex((y) => flat(y.said) === flat(q.said)) === i), url: page.url, read: page.read, demand: seeks ? "asking" : "standing", person: person.includes(" ") && title && body.includes(flat(person)) && body.includes(flat(title)) ? { name: person, title } : null };
}
export const sum = (h: Pick<Help, "marks">) => Object.values(h.marks).reduce((a, b) => a + b, 0);
/** Easy, local and open is not enough: a campus shuttle is all three. It has to be worth real money, hours or chances. */
export const useful = (h: Pick<Help, "marks">) => h.marks.real > 0 && h.marks.open > 0 && h.marks.here > 0 && h.marks.worth > 1 && sum(h) >= 7;
/** Who is really behind a page: its web address, not the name somebody gave it. */
export const homeOf = (url: string) => { const p = (domainOf(url) ?? url).split("."); return p.slice(/^(ca|k12)$/.test(p.at(-2) ?? "") ? -4 : -2).join("."); };
const words = (t: string) => new Set(entityKey(t).split(" ").filter((w) => w.length > 2 && !/^(the|and|for|program|programs|service|services|community|nonprofits?|member|membership)$/.test(w)));
/** One program found twice, under two spellings or on two of its pages. */
export const sameHelp = (a: Pick<Help, "name" | "url">, b: Pick<Help, "name" | "url">) => { if (homeOf(a.url) !== homeOf(b.url)) return false; const x = words(a.name), y = words(b.name), n = [...x].filter((w) => y.has(w)).length; return a.url === b.url && a.name === b.name || n > 0 && n / Math.min(x.size, y.size) >= 0.6; };
/** A real saving with every other mark full. Used only for a need where nothing better turned up. */
const modest = (h: Pick<Help, "marks">) => h.marks.worth > 0 && sum(h) >= 9;
/** The best few for each need, the needs RSF put first on top. One organization gets at most two places under each need. */
export function pickHelp(xs: Help[], w: Wants, each = 6): Help[] {
  const r = { most: 0, some: 1, no: 9 }, at = (h: Help) => r[w.needs[h.need]!] ?? 2, count = new Map<Want, number>(), from = new Map<string, number>(), kept: Help[] = [];
  const strong = new Set(xs.filter(useful).map((h) => h.need));
  return xs.filter((h) => (useful(h) || !strong.has(h.need) && modest(h)) && at(h) < 9).sort((a, b) => at(a) - at(b) || sum(b) + Number(b.demand === "asking") - sum(a) - Number(a.demand === "asking")).filter((h) => { const n = count.get(h.need) ?? 0, k = `${h.need}|${homeOf(h.url)}`, top = !strong.has(h.need) ? 2 : w.needs[h.need] === "most" ? each + 2 : each; if (n >= top || (from.get(k) ?? 0) > 1 || kept.some((o) => sameHelp(o, h))) return false; count.set(h.need, n + 1); from.set(k, (from.get(k) ?? 0) + 1); kept.push(h); return true; });
}
