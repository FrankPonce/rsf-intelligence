/** What is going on around RSF before anybody thinks about a funder: local news that opens a door, and the events that already run here. No I/O. */
import { namesPupil } from "./evidence";
import type { Raw } from "./facts";
import { entityKey } from "./research";
import { eventType, type Held } from "./signals";
import { sameGroup, type Tie } from "./ties";

export const DOORS = { place: "A new place to play or learn", company: "A company is growing here", school: "A school or college is reaching out", money: "New public or grant money", partner: "Somebody is looking for partners", leader: "A new person in charge" } as const;
export type Door = keyof typeof DOORS;
/** One thing that happened, in the newspaper's own words. */
export type News = { id: string; kind: Door; org: string; where: string; text: string; need: string; quote: string; url: string; read: string; day: string; person: { name: string; title: string } | null; /** How somebody outside can take part or apply, in the page's words. */ way?: string };
/** Who made the first move. A group that asks, or a program anybody can use, is worth more than a door that might open. */
export const DEMANDS = { asking: "They are asking for this", standing: "Anyone can apply or join", opening: "A door may be opening", maybe: "Nobody has asked for this" } as const;
export type Demand = keyof typeof DEMANDS;
export type Payer = { cand: string; name: string; why: string; facts: string[] };
/** What RSF could do about it. The question comes first, the money after. */
export type Chance = News & { title: string; add: string; gets?: string; helps: string; ask: string; to: string; payers: Payer[]; hours: [number, number]; marks: Record<Mark, number>; doubt: string; site: string | null; tie: string | null };
export const MARKS = { real: "It is really happening", fit: "Fits what RSF already does", need: "They need something RSF has", small: "The first step is small", leads: "Could lead to money or young people" } as const;
export type Mark = keyof typeof MARKS;

const flat = (s: string) => s.normalize("NFKC").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim().toLowerCase(), s = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const nums = (t: string) => t.match(/\d[\d,.]*\d|\d/g) ?? [];
const HERE = /\b(santa cruz|watsonville|aptos|capitola|soquel|scotts valley|felton|live oak|freedom|pajaro|monterey|salinas|seaside|marina|pacific grove|carmel|hollister|san benito|castroville|gonzales|soledad|greenfield|king city|san juan bautista|central coast|cabrillo|hartnell|csumb|ucsc)\b/i;
const SAD = /\b(killed|died|death|murder\w*|shooting|stabb\w+|arrest\w*|lawsuit|sued|allegation\w*|misconduct|overdose|crash|deport\w*|immigration raid|memorial|obituary)\b/i;
/** "Visit the website" and "donate online" are not ways in. */
const JOINS = /\b(appl(y|ications?)|sign[- ]?up|regist(er|ration)|volunteer|nominat\w+|submit|proposals?|audition|enroll?|join (the|us|as|a)|partner with|host an?|attend|request)\b/i;
/** Keeps a story only when the paper says it in these words, it is about here, it is recent, and nobody's bad day is used as an opening. */
export function provenNews(r: Raw, page: { url: string; text: string; read: string; day: string }, id: string, today: string): News | { why: string } {
  const kind = r.kind as Door, quote = s(r.quote, 600), text = s(r.text, 260), need = s(r.need, 200), org = s(r.org, 90), body = flat(page.text), at = body.indexOf(flat(quote)); if (!(kind in DOORS) || quote.length < 20 || text.length < 15 || !org) return { why: "incomplete" };
  if (at < 0) return { why: "quote is not on the page" }; if (!body.includes(flat(org))) return { why: "the group is not named" };
  // A date is often one sentence over. It still has to stand right beside the quote.
  const beside = body.slice(Math.max(0, at - 500), at + flat(quote).length + 500), told = new Set(nums(beside)); for (const x of nums(text)) if (!told.has(x)) return { why: "number is not near the quote" };
  if (SAD.test(`${quote} ${text}`)) return { why: "a sad story" }; if (namesPupil(`${quote} ${text}`)) return { why: "names a pupil" };
  const age = (Date.parse(today) - Date.parse(page.day)) / 864e5; if (!(age <= 400)) return { why: "old news" };
  const where = s(r.where, 60); if (!HERE.test(`${where} ${quote}`)) return { why: "not here" };
  // A need nobody wrote down is a guess, and a guess is not a reason to knock.
  const said = s(r.need_quote, 400), way = s(r.way, 200), wayQ = s(r.way_quote, 400), name = s(r.name, 80), title = s(r.title, 100), near = body.indexOf(flat(name)), known = name.includes(" ") && title && near >= 0 && body.slice(Math.max(0, near - 200), near + 300).includes(flat(title));
  return { id, kind, org, where, text, need: need && said.length > 15 && body.includes(flat(said)) ? need : "", quote, url: page.url, read: page.read, day: page.day, ...(way && JOINS.test(wayQ) && wayQ.length > 15 && body.includes(flat(wayQ)) && nums(way).every((x) => flat(wayQ).includes(x)) ? { way } : {}), person: known ? { name, title } : null };
}
/** Five plain questions, two points each. Something not happening, or that does not fit, is out whatever else it has. */
export const total = (m: Chance["marks"]) => Object.values(m).reduce((a, b) => a + b, 0);
export const holds = (c: Chance) => c.marks.real > 0 && c.marks.fit > 0 && c.marks.small > 0 && total(c.marks) >= 6;
/** The names in a story that pick out one project, such as a school. Counties and cities do not. */
const names = (c: News) => new Set([...`${c.text} ${c.quote}`.matchAll(/\p{Lu}[\p{L}'’]+(?: \p{Lu}[\p{L}'’]+){2,}/gu)].map((m) => m[0].toLowerCase().replace(/’/g, "'").replace(/\b(santa cruz|monterey|san benito|county|unified|school district)\b/g, "").replace(/\s+/g, " ").trim()).filter((n) => n.split(" ").length > 1));
export const oneDoor = (a: News, b: News) => { if (entityKey(a.org) === entityKey(b.org)) return true; const x = names(a); return [...names(b)].some((n) => x.has(n)); };
/** A new building is not a request. Without somebody saying what they want or how to join, a place is only a maybe. */
/** The story itself can be the open door: "accepting applications", "open to students at". */
const OPENLY = /\b(accepting applications|applications are (open|being accepted)|(can|may) apply|apply by|open to (all |any |local |area |high school )?(students|youth|nonprofits|schools|teens|families))\b/i;
export const demandOf = (c: Pick<Chance, "kind" | "need" | "way" | "marks" | "quote">): Demand => (c.need && c.marks.need > 1 ? "asking" : c.way || OPENLY.test(c.quote) ? "standing" : c.kind === "place" ? "maybe" : "opening");
const worth = (c: Chance) => total(c.marks) + { asking: 3, standing: 1, opening: 0, maybe: -2 }[demandOf(c)];
/** Real demand counts for a lot, a weak fit still loses, and no group twice: two stories about one building are one door. Only a few maybes get in. */
export const pick = (xs: Chance[], n = 12, maybes = 3) => xs.filter(holds).sort((a, b) => worth(b) - worth(a) || Number(!!b.tie) - Number(!!a.tie) || b.day.localeCompare(a.day)).reduce<Chance[]>((a, x) => (a.some((y) => oneDoor(x, y)) ? a : [...a, x]), []).filter((x, i, a) => demandOf(x) !== "maybe" || a.slice(0, i).filter((y) => demandOf(y) === "maybe").length < maybes).slice(0, n);

/** One event over the years, with who runs it, where, who pays for it and how somebody can take part. */
export type Gathering = { org: string; name: string; type: string | null; years: { year: string; took: number; cost: number; url: string }[]; page: string | null; venue: string; when: string; sponsors: string[]; ways: { text: string; quote: string; url: string }[]; contact: { name: string; title: string } | null; /** What a sponsor pays and gets. */ levels?: { name: string; price: number; quote: string; url: string }[]; /** Who gets the money, and how they are chosen when the page says so. */ helps?: { text: string; quote: string; url: string; open: boolean } | null; /** Another group doing the work, when it is named. */ by?: string };
export type Backer = { name: string; events: string[]; tie: string | null };
const words = (t: string) => new Set(entityKey(t).split(" ").filter((w) => w.length > 2 && !/^(annual|event|gala|dinner|tournament|\d+(st|nd|rd|th)?)$/.test(w)));
/** "Annual Golf Classic" and "Golf Classic 2025" are one event. The kind has to match, and so does a word, unless the group runs only one of that kind. */
const same = (a: Held, b: Held) => { if (entityKey(a.org) !== entityKey(b.org)) return false; const x = entityKey(a.name), y = entityKey(b.name); if (x === y) return true; const w = words(a.name), t = eventType(a.name); return [...words(b.name)].some((k) => w.has(k)) || (!!t && t === eventType(b.name)); };
export function overYears(held: Held[]): Gathering[] {
  const out: { g: Gathering; h: Held }[] = []; for (const h of [...held].sort((a, b) => b.year.localeCompare(a.year))) { const hit = out.find((o) => same(o.h, h)), y = { year: h.year, took: h.took, cost: h.cost, url: h.url }; if (!hit) out.push({ h, g: { org: h.org, name: h.name, type: eventType(h.name), years: [y], page: null, venue: "", when: "", sponsors: [], ways: [], contact: null } }); else if (!hit.g.years.some((z) => z.year === h.year)) hit.g.years.push(y); }
  return out.map((o) => o.g);
}
/** The newest result of each event. Counting three years of one gala as three galas would tilt the middle. */
export const newest = (held: Held[]) => { const top = new Map<string, string>(); for (const h of held) if ((top.get(h.org) ?? "") < h.year) top.set(h.org, h.year); return held.filter((h) => top.get(h.org) === h.year); };
/** Reads one event page. Every sponsor, place and way in has to be printed there. */
/** A place that is already taken is not a way to take part. */
export const taken = (quote: string) => /\bsold[\s-]?out\b|\bno longer available\b|\b(sponsorships?|registration|spots?|tables?) (is|are|has|have)?\s*(now )?(closed|filled|full)\b|\bwait(ing)?[\s-]?list/i.test(quote);
/** The printed date of an event is behind us, so its page tells how it was done last time. No year printed, no claim. */
export const past = (when: string, today: string) => { const m = when.match(/([A-Z][a-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?,? (20\d\d)/), t = m ? Date.parse(`${m[1]} ${m[2]}, ${m[3]} UTC`) : NaN; return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) < today; };
/** Other charities can only hope for a share when the page says they may ask for one. */
const CHOSEN = /\b(appl(y|ies|ication)|nominat|select(s|ed|ion)?|chosen|choose|request|proposals?|beneficiar(y|ies) (are|is|will|must|can)|local (charities|nonprofits|organizations|groups))\b/i;
export function provenEvent(r: Raw, page: { url: string; text: string }): Pick<Gathering, "venue" | "when" | "sponsors" | "ways" | "contact" | "levels" | "helps" | "by"> {
  const body = flat(page.text), on = (v: unknown, n = 90) => { const t = s(v, n); return t.length > 2 && body.includes(flat(t)) ? t : ""; }, list = (v: unknown) => (Array.isArray(v) ? v : []), name = on(r.name), title = on(r.title);
  const sponsors = [...new Set(list(r.sponsors).map((x) => on(x, 70)).filter((x) => x && !/^(sponsors?|anonymous|title sponsor|presenting sponsor|your logo.*)$/i.test(x)))].slice(0, 30);
  return { venue: on(r.venue), when: on(r.when), sponsors, ways: list(r.ways).flatMap((w) => { const q = s((w as Raw)?.quote, 300), t = s((w as Raw)?.text, 160); return q.length > 12 && t.length > 8 && !taken(q) && body.includes(flat(q)) && nums(t).every((x) => flat(q).includes(x)) ? [{ text: t, quote: q, url: page.url }] : []; }).slice(0, 4), levels: list(r.levels).flatMap((l) => { const x = l as Raw, q = s(x?.quote, 240), n = on(x?.name, 60), price = Number(String(x?.price ?? "").replace(/[$,]/g, "")); return n && q && price >= 25 && body.includes(flat(q)) && flat(q).replace(/,/g, "").includes(String(price)) ? [{ name: n, price, quote: q, url: page.url }] : []; }).slice(0, 8), by: on(r.by, 80), helps: ((x) => { const q = s(x?.quote, 300), t = s(x?.text, 200); return q.length > 15 && t.length > 8 && body.includes(flat(q)) && nums(t).every((y) => flat(q).includes(y)) ? { text: t, quote: q, url: page.url, open: x?.open === true && CHOSEN.test(q) } : null; })((r.helps ?? null) as Raw | null), contact: name.includes(" ") && title ? { name, title } : null };
}
/** Companies that pay for more than one event here say yes to this kind of thing. Someone RSF knows comes first. */
export function backers(gs: Pick<Gathering, "org" | "name" | "sponsors">[], ties: Tie[]): Backer[] {
  const by = new Map<string, { name: string; events: Set<string>; orgs: Set<string> }>();
  for (const g of gs) for (const n of g.sponsors) { const k = entityKey(n); if (k.length < 3 || sameGroup(n, g.org)) continue; const b = by.get(k) ?? { name: n, events: new Set(), orgs: new Set() }; b.events.add(g.name ? `${g.name}, ${g.org}` : g.org); b.orgs.add(entityKey(g.org)); by.set(k, b); }
  return [...by.values()].map((b) => ({ name: b.name, events: [...b.events], tie: ties.find((t) => t.kind === "org" && sameGroup(t.name, b.name))?.text ?? null, n: b.orgs.size })).filter((b) => b.n > 1 || b.tie).sort((a, b) => Number(!!b.tie) - Number(!!a.tie) || b.n - a.n).slice(0, 24).map(({ name, events, tie }) => ({ name, events, tie }));
}
