/** Help that already exists: programs that give people, rides, space, goods or money to groups like RSF. Kept only when the program's own page says so. No I/O. */
import type { Channel, Holds } from "./channels";
import type { Raw } from "./facts";
import type { Demand } from "./nearby";
import { domainOf, entityKey } from "./research";
import type { Want, Wants } from "./wants";

export const CHECKS = { real: "It is running now", open: "A group like RSF can use it", here: "It works here", worth: "It saves real money or time", small: "The first step is small" } as const;
export type Check = keyof typeof CHECKS;
export type Help = { id: string; /** The day it was first found, when it came back from an earlier search. */ kept?: string; need: Want; org: string; name: string; gives: string; who: string; how: string; when: string; asks: string; quotes: { said: string; of: "gives" | "who" | "how" | "asks" }[]; url: string; read: string; demand: Demand; person: { name: string; title: string } | null; ask: string; hours: [number, number]; /** Found by one of the searches beyond charitable grants. */ via?: Channel; /** The way of solving a need it was searched under. */ way?: string; /** The problem RSF wrote that started this search. */ for?: string; /** Events it already sponsors, for a business that prints no way to ask. */ seen?: { event: string; url: string }[]; holds?: Holds; closes?: string; amount?: string; /** Their page says the window is shut for now, in its own words. */ shut?: string; doubt: string; marks: Record<Check, number>; tie: string | null };
const flat = (s: string) => s.normalize("NFKC").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim().toLowerCase(), s = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const nums = (t: string) => t.match(/\d[\d,.]*\d|\d/g) ?? [];
/** Words that only somebody who is looking would print. "Apply" and "request" are on every form and prove nothing. */
const SEEKS = /\b(seek(s|ing)?|(are|is) looking for|in search of|needed|wanted|we need|call for|invit(e|es|ing)|now accepting|accepting (applications|requests|proposals|nominations)|(become|be) an? [\w -]{0,30}(host|partner|site)|recruiting)\b/i;
/** "Organizations seeking funding should have a plan" is about whoever applies. It does not say the page's owner wants anybody. */
const APPLICANT = /\b(organizations?|nonprofits?|non-profits?|applicants?|groups?|agencies|those|anyone|individuals|students|families|you|if)( (that|who|which))?( are| is)? (seek(s|ing)?|looking for|in search of)\b|\bseek(s|ing)? (funding|funds|grants?|support|assistance|help)\b/gi;
export const asking = (quote: string) => SEEKS.test(quote.replace(APPLICANT, " "));
/** A fund built from the nonprofit's own savings gives it nothing new. */
const OWN_MONEY = /\b(endow(ed|ment)|in perpetuity)\b/i;
/** "Paid to deliver programs" is public money. A community foundation named after its county is still a foundation. */
const PRIVATE = /.*\b(foundation|rotary|club|fund|inc|llc)\b.*/i, STAFF = /\b(employees?|staff|match(es|ing|ed)?|volunteer\w*|payroll|benevity|yourcause|cybergrants)\b/i, /** Money that comes from selling something, or a prize to sell. A plain grant is not a deal. */ DEAL = /\b(fundrais\w*|proceeds|percent(age)?|round.?up|auctions?|raffles?|gift (cards?|certificates?)|tickets?|sales|concessions?|vouchers?|spirit (night|day))\b|%/i, PUBLIC = /\b(city|county|district|schools?|college|university|board|department|agency|commission|office|state|authority|parks)\b/i;
const MONEY = /\$|\b(grants?|fund(s|ing|raiser\w*)?|cash|dollars|sponsor\w*|scholarships?|stipends?)\b/i, ROOMS = /\b(rent|rental|reserve|lease|book)\b[^.]{0,80}\b(rooms?|classrooms?|fields?|gyms?|facilit(y|ies)|complex|courts?|spaces?|pool)\b/i, KIDS = /\b(workshops?|courses?|training|poetry|clinics?|scholarships?|outings?)\b/i, GOODS = /\b(bicycles?|equipment|apparel|footwear|uniforms?|kits?)\b/i, HANDS = /\b(fellows|interns?|volunteers?|coaching|pro.?bono|professionals|service members|service.learning students|host [^.]{0,30}students)\b/i;
/** A search for money also turns up gear and people. Each find goes under what it gives, whatever search it came from. */
const CLUB = /rotary|kiwanis|lions|soroptimist|elks|women who|giving circle|impact 100/i, plainGrant = (h: Help) => !h.via && !h.for && (h.need === "intros" || h.need === "learning") && /\b(grants?|funding)\b/i.test(h.gives) && !/\b(scholarships?|students?|young (people|person|adults?)|athletes?|teens?|famil(y|ies))\b/i.test(h.gives) && !CLUB.test(`${h.org} ${h.name}`);
const BUS = /\b(free|no charge)\b[^.]{0,60}\b(bus(es)?|transit|rides?)\b|\b(bus(es)?|transit)\b[^.]{0,40}\b(for )?free\b/i;
const under = (h: Help): Help => (!h.via && !h.for && h.need === "learning" && BUS.test(h.gives) ? { ...h, need: "rides", way: undefined } : plainGrant(h) ? { ...h, need: "money", way: undefined } : !h.via || h.need !== "money" || h.holds || MONEY.test(h.gives) ? h : ROOMS.test(h.gives) ? { ...h, need: "places", ...(h.via === "local" || h.via === "deliver" ? { via: undefined } : {}) } : GOODS.test(h.gives) ? { ...h, need: "gear" } : HANDS.test(h.gives) ? { ...h, need: "people", ...(h.via === "local" ? { via: undefined } : {}) } : KIDS.test(h.gives) ? { ...h, need: "learning" } : h);
/** A chance for a young person is help only when it costs them nothing or pays them. */
const PAYS = /\b(free|no.cost|at no|paid|pays?|earn|scholarships?|awards?|stipends?|covers?|covered|waive[ds]?|tickets?|wages?)\b|\$/i, costly = (h: Help) => h.need === "learning" && !h.for && !PAYS.test(`${h.name} ${h.gives} ${h.quotes.map((q) => q.said).join(" ")}`);
/** Puts each find in the right place before the best are picked, so a private fund never takes a public one's slot. Run again on results saved before a check existed. */
export const recheck = (hs: Help[]): Help[] => hs.filter((h) => !costly(h)).map(under).map((h) => (h.via === "deliver" && !h.holds && !PUBLIC.test(h.org.replace(PRIVATE, "")) || h.via === "local" && !PUBLIC.test(h.org.replace(PRIVATE, "")) || h.via === "deals" && !DEAL.test(`${h.name} ${h.gives} ${h.quotes.map((q) => q.said).join(" ")}`) || h.via === "giving" && !STAFF.test(`${h.name} ${h.gives} ${h.who} ${h.how} ${h.quotes.map((q) => q.said).join(" ")}`) ? { ...h, via: undefined } : h)).filter((h) => !agencyOnly([h.gives, h.who, ...h.quotes.map((q) => q.said)].join("\n")) && !(h.need !== "learning" && OWN_MONEY.test(h.gives))).map((h) => (h.demand === "asking" && !h.quotes.some((q) => q.of === "asks" && asking(q.said)) ? { ...h, demand: "standing", asks: "", quotes: h.quotes.filter((q) => q.of !== "asks") } : h));
/** What it gives has to be printed there, and so does who may use it or how. An offer with neither is only a claim. */
export function provenHelp(r: Raw, page: { url: string; text: string; read: string }, need: Want, org: string, id: string): Omit<Help, "ask" | "hours" | "doubt" | "marks" | "tie" | "via" | "way" | "for" | "seen" | "holds" | "closes" | "amount"> | { why: string } {
  const body = flat(page.text), on = (v: unknown, min: number) => { const t = s(v, 500); return t.length >= min && body.includes(flat(t)) ? t : ""; }, name = s(r.name, 100), gives = s(r.gives, 260), quote = on(r.quote, 20); if (name.length < 3 || gives.length < 10) return { why: "incomplete" }; if (need !== "learning" && OWN_MONEY.test(gives)) return { why: "it is RSF's own money, put away" }; if (!quote) return { why: "quote is not on the page" };
  const whoQ = on(r.who_quote, 12), howQ = on(r.how_quote, 8), asksQ = on(r.asks_quote, 12); if (!whoQ && !howQ) return { why: "does not say who may use it or how" };
  const all = flat([quote, whoQ, howQ, asksQ, on(r.when, 3)].join(" ")), who = whoQ ? s(r.who, 200) : "", how = howQ ? s(r.how, 220) : ""; if ([gives, who, how].some((t) => nums(t).some((n) => !all.includes(n)))) return { why: "number is not in the quotes" };
  const seeks = asksQ && asking(asksQ), person = s(r.person, 80), title = s(r.title, 100);
  return { id, need, org, name, gives, who, how, when: on(r.when, 3), asks: seeks ? s(r.asks, 200) : "", quotes: [{ said: quote, of: "gives" as const }, ...(whoQ ? [{ said: whoQ, of: "who" as const }] : []), ...(howQ ? [{ said: howQ, of: "how" as const }] : []), ...(seeks ? [{ said: asksQ, of: "asks" as const }] : [])].filter((q, i, a) => a.findIndex((y) => flat(y.said) === flat(q.said)) === i), url: page.url, read: page.read, demand: seeks ? "asking" : "standing", person: person.includes(" ") && title && body.includes(flat(person)) && body.includes(flat(title)) ? { name: person, title } : null };
}
const SHUT = /[^.!?\n]{0,120}\b(applications?( period| window| portal)?|grant (cycle|window|period)|submissions?|nominations?|requests?)\b[^.!?\n]{0,40}\b((is|are|has|have|now|currently)( now| currently| been)? closed|closed (for|on|as of)|no longer (being )?accept\w*|not (currently |now )?(being )?accept\w*)\b[^.!?\n]{0,120}|[^.!?\n]{0,60}\b(no longer|not currently) accepting (applications|submissions|requests|nominations)\b[^.!?\n]{0,120}/i;
const OPENS = /\bapplications? (will )?(open|opens|open up|be available|reopen)( up)? (?:in |on |again in )?((?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*)\b(?: \d{1,2}(?!\d),?)?(?: (20\d\d))?/i, MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** The menu above a line often comes along with it. */
export const plainShut = (t: string) => t.replace(/^.*\s(?=(The|Our|This) [^.]*\b(closed|accept))/, "").slice(0, 220);
const DATED = /\b(deadline|due|closes?|closed|submitted by|apply by|through|until)\b[^.\n]{0,50}?\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2},? 20\d\d)/gi;
/** "Open 02/13-03/13/26": the last day is the second one. */
const SPAN = /\bopen\b[^\n]{0,30}?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*[-\u2013]\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/gi;
/** Money for park departments or other public bodies, and nobody else is named. "Organizations" alone does not open the door, because the agencies are organizations too. */
export const agencyOnly = (t: string) => /\b(participating|eligible|public|government|municipal|(park|parks) and recreation|recreation) agencies\b[^.\n]{0,60}\b(receive|get|will|must|may|to implement)\b|\b(support|funding|grants?)\b[^.\n]{0,40}\bto\b[^.\n]{0,20}\b(park and recreation|public|government|municipal) agencies\b/i.test(t) && !/\bnon-?profits?\b|501\s?\(?c|charit(y|ies|able)|community[- ]based|community (groups|organizations)/i.test(t);
/** Closed for now, going by the page: it says so, or every closing day it prints has passed. A yearly window opens again, so the find stays and only the first step changes. */
export function shutNow(text: string, today: string): string {
  const said = text.match(SHUT)?.[0].replace(/\s+/g, " ").trim(); if (said) return plainShut(said);
  // "Applications open in April" is closed until then, and for two months after that it is worth a look.
  const next = text.match(OPENS), m = next ? MONTHS.indexOf(next[4].slice(0, 3).toLowerCase()) : -1; if (next && m >= 0) { const now = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1, at = next[5] ? Number(next[5]) * 12 + m : now + ((m - (now % 12) + 12) % 12); if (at > now && !(!next[5] && at - now > 9)) return next[0].replace(/\s+/g, " ").trim(); }
  const days = [...[...text.matchAll(DATED)].map((m) => ({ said: m[0], at: Date.parse(m[2].replace(/(\d) (20\d\d)$/, "$1, $2")) })), ...[...text.matchAll(SPAN)].map((m) => ({ said: m[0], at: Date.parse(`${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`) }))].filter((d) => d.at); return days.length && days.every((d) => d.at < Date.parse(today)) ? days.sort((a, b) => b.at - a.at)[0].said.replace(/\s+/g, " ").trim() : "";
}
export const sum = (h: Pick<Help, "marks">) => Object.values(h.marks).reduce((a, b) => a + b, 0);
/** Easy, local and open is not enough: a campus shuttle is all three. It has to be worth real money, hours or chances. */
export const useful = (h: Pick<Help, "marks">) => h.marks.real > 0 && h.marks.open > 0 && h.marks.here > 0 && h.marks.worth > 1 && sum(h) >= 7;
/** Who is really behind a page: its web address, not the name somebody gave it. */
export const homeOf = (url: string) => domainOf(url) ?? url;
const words = (t: string) => new Set(entityKey(t).split(" ").filter((w) => w.length > 2 && !/^(the|and|for|program|programs|service|services|community|nonprofits?|member|membership)$/.test(w)));
/** One program found twice, under two spellings or on two of its pages. */
export const sameHelp = (a: Pick<Help, "name" | "url">, b: Pick<Help, "name" | "url">) => { if (homeOf(a.url) !== homeOf(b.url)) return false; const x = words(a.name), y = words(b.name), n = [...x].filter((w) => y.has(w)).length; return a.url === b.url && a.name === b.name || n > 0 && n / Math.min(x.size, y.size) >= 0.6; };
/** A real saving with every other mark full. Used only for a need where nothing better turned up. */
const modest = (h: Pick<Help, "marks">) => h.marks.worth > 0 && sum(h) >= 9;
/** Small but sure: every other mark is full, and it is money or goods that do not have to be paid back. */
export const easy = (h: Pick<Help, "marks" | "gives" | "via">) => modest(h) && (/* An agency that takes proposals is the find itself, though its page rarely names a sum. */ h.via === "deliver" || /\$|\b(grants?|sponsor\w*|donat\w*|cash|fund(s|ing|raiser\w*)?|equipment|gift\w*|match\w*|tickets?|kits?)\b/i.test(h.gives)) && !/\b(loans?|repaid|repay\w*|underwrit\w*|interest rate|rent|rentals?|renters?|reasonable rates)\b/i.test(h.gives);
/** The same offer told twice on one site: most of the words that say what it gives are shared. */
export const twice = (a: Pick<Help, "gives" | "url">, b: Pick<Help, "gives" | "url">) => homeOf(a.url) === homeOf(b.url) && alike(a.gives, b.gives);
const alike = (a: string, b: string) => { const x = words(a), y = words(b), n = [...x].filter((w) => y.has(w)).length; return n >= 4 && n / Math.min(x.size, y.size) >= 0.6; };
/** Two places at most for one organization in the whole list, on two different needs when it has them. What RSF asked for in its own words is never cut. */
export function spread(hs: Help[], same: (a: string, b: string) => boolean): Help[] {
  const kept = new Set<Help>(), theirs = (h: Help) => [...kept].filter((k) => !k.for && !k.holds && (same(k.org, h.org) || homeOf(k.url) === homeOf(h.url))), order = [...hs].sort((a, b) => Number(!!a.shut) - Number(!!b.shut) || sum(b) - sum(a));
  for (const fresh of [true, false]) for (const h of order) { if (kept.has(h)) continue; if (h.for || h.holds) { kept.add(h); continue; } const t = theirs(h); if (t.some((k) => alike(k.gives, h.gives))) continue; if (!t.length || t.length < 2 && (!fresh || t.every((k) => k.need !== h.need))) kept.add(h); }
  return hs.filter((h) => kept.has(h));
}
const LOAN = /\b(loans?|repaid|repay\w*|underwrit\w*|interest rate|lines? of credit)\b/i;
/** Proven, open and usable here, but small: a free bus ride, a case of wine to raffle. Too many to put forward and too good to hide. */
export const handy = (h: Help) => !h.shut && !h.holds && h.demand !== "opening" && h.marks.real > 0 && h.marks.open > 0 && h.marks.here > 0 && sum(h) >= 8 && !LOAN.test(`${h.name} ${h.gives}`);
/** What checked out and did not fit on the main list. One program once, two for one organization. */
export function spares(xs: Help[], shown: Help[], same: (a: string, b: string) => boolean): Help[] {
  const out: Help[] = []; for (const fresh of [true, false]) for (const h of recheck(xs).filter(handy).sort((a, b) => sum(b) - sum(a))) { if (shown.some((k) => k.id === h.id || sameHelp(k, h) || same(k.org, h.org) && alike(k.gives, h.gives))) continue; if (out.includes(h) || out.some((k) => k.id === h.id)) continue; const t = out.filter((k) => same(k.org, h.org) || homeOf(k.url) === homeOf(h.url)); if (t.length < 2 && !(fresh && t.some((k) => k.need === h.need)) && t.length + shown.filter((k) => same(k.org, h.org) || homeOf(k.url) === homeOf(h.url)).length < 3 && !t.some((k) => sameHelp(k, h) || alike(k.gives, h.gives))) out.push(h); } return out;
}
/** The best of one channel. Strong finds first, then small sure ones if there is room. A second one from the same place has to be nearly perfect. */
export function best(xs: Help[], taken: Help[], same: (a: string, b: string) => boolean, most = 7, fill = 6): Help[] {
  const rank = (h: Help) => sum(h) + (h.demand === "asking" ? 1 : 0) + (h.tie ? 1 : 0) - (h.shut ? 1 : 0), out: Help[] = [], put = (h: Help, one: boolean) => { const theirs = [...taken, ...out].filter((k) => same(k.org, h.org) || homeOf(k.url) === homeOf(h.url) && !h.holds); if (theirs.some((k) => sameHelp(k, h) || twice(k, h)) || !h.holds && (theirs.length > 1 || theirs.length > 0 && (one || sum(h) < 9))) return; out.push(h); };
  for (const h of xs.filter(useful).sort((a, b) => rank(b) - rank(a))) if (out.length < most) put(h, false);
  for (const h of xs.filter((h) => !useful(h) && !h.shut && easy(h)).sort((a, b) => rank(b) - rank(a))) if (out.length < fill) put(h, true); return out;
}
/** The lines on a page that tell outsiders how to ask, with the ones around them. A long menu can bury a single short offer, so these are read again on their own. */
const DOOR = /\b(submit|appl(y|ication)|request|propos(e|al)|rfp|rfq|nominat\w+)\b[^\n]{0,140}\b(donation|grant|sponsor\w*|proposal|partner\w*|funding|vendor|provider|community (group|organization)s?|nonprofits?)\b|\b(donation|grant|sponsorship|partnership|funding) (request|application|proposal)s?\b|\b(supports?|partners? with|contracts? with)\b[^\n]{0,60}\b(nonprofits?|community[- ]based|community (groups|organizations|partners)|agencies)\b/i;
export function doorway(text: string, most = 3500): string {
  const lines = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean), keep = new Set<number>(); lines.forEach((l, i) => { if (l.split(" ").length > 6 && DOOR.test(l)) for (let k = i - 2; k <= i + 4; k++) if (lines[k]) keep.add(k); });
  return [...keep].sort((a, b) => a - b).map((i) => lines[i]).join("\n").slice(0, most);
}
/** News from years ago about a program is not the program. */
export const oldNews = (url: string, today: string) => { const p = url.toLowerCase(), y = Number(p.match(/\/(20\d\d)(?=[/-])/)?.[1]); return !!y && y < Number(today.slice(0, 4)) - 1 && /news|press|blog|stor(y|ies)|article/.test(p); };
/** The same page written for another country. */
export const abroad = (url: string) => /\/([a-z]{2,3})[_-]([a-z]{2})\//i.test(url) && !/\/[a-z]{2}[_-]us\//i.test(url) || /^https?:\/\/[^/]+\/(uk|au|ca|in|de|fr|jp|sg|nz|ie)\//i.test(url);
/** The best few for each need, the needs RSF put first on top. One organization gets at most two places under each need. */
export function pickHelp(xs: Help[], w: Wants, each = 6, way: (h: Help) => string = () => ""): Help[] {
  const r = { most: 0, some: 1, no: 9 }, on = (h: Help) => h.for ?? h.need, at = (h: Help) => (h.for ? -1 : r[w.needs[h.need]!] ?? 2), count = new Map<string, number>(), from = new Map<string, number>(), kept: Help[] = [];
  const strong = new Set(xs.filter(useful).map(on)), fit = xs.filter((h) => (useful(h) || !strong.has(on(h)) && modest(h)) && at(h) < 9).sort((a, b) => at(a) - at(b) || sum(b) + Number(b.demand === "asking") - sum(a) - Number(a.demand === "asking"));
  // The best of each way first. Six internships would hide the one group that pays for a worker.
  const ways = new Set<string>(), lead = fit.filter((h) => { const k = `${on(h)}|${way(h)}`; if (!way(h) || ways.has(k)) return false; ways.add(k); return true; }), order = [...lead, ...fit.filter((h) => !lead.includes(h))].sort((a, b) => at(a) - at(b));
  return order.filter((h) => { const n = count.get(on(h)) ?? 0, k = `${on(h)}|${homeOf(h.url)}`, top = !strong.has(on(h)) ? 2 : w.needs[h.need] === "most" || h.for ? each + 2 : each; if (n >= top || (from.get(k) ?? 0) > 1 || kept.some((o) => on(o) === on(h) && sameHelp(o, h) || !h.for && !o.for && sameHelp(o, h))) return false; count.set(on(h), n + 1); from.set(k, (from.get(k) ?? 0) + 1); kept.push(h); return true; });
}
