/** The last look before anything is saved. Whatever a page already said has to show up in the idea, and an offer belongs to whoever's page it is on. New finds and returning ones both go through it. No I/O. */
import type { Cand } from "@/intel/run";
import { capOf, sameProgram } from "./evidence";
import { sizeOf, type Fact } from "./facts";
import { homeOf, plainShut, sameHelp, twice, type Help } from "./help";
import { forMoney } from "./kinds";
import { finishOne, spread, type Condition, type Opening, type Opportunity, type Size } from "./opportunity";
import { entityKey } from "./research";

const OTHERS = /\b(schools?|districts?|clubs?|club foundations?|cities|students?|graduates?|individuals?|winners?|nominees?|recipients?|host communit\w*)\b/i, SMALL = /sponsor|scholar|volunteer|mini/i;
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
/** One program's amount says nothing about another one's. Only what is written for this program, or for the whole funder, counts. */
export function sizeFor(c: Pick<Cand, "facts" | "shut" | "past" | "pick">, program: string, cited: string[] = []): Size {
  const amounts = c.facts.filter((f) => f.kind === "amount"), own = program ? amounts.filter((f) => f.data.program && sameProgram(f.data.program, program) && !(OTHERS.test(f.data.who ?? "") && !/nonprofit|organi[sz]ation|charit/i.test(f.data.who ?? "")) && (!c.shut.includes(f.id) || cited.includes(f.id))) : [], small = SMALL.test(program), fair = program ? c.facts.filter((f) => f.kind !== "amount" || !f.data.program && !small || own.includes(f)) : c.facts;
  // What they gave over a whole year is a grant. It says nothing about a small sponsorship.
  const past = SMALL.test(program) ? { count: 0, median: null, low: null, high: null } : c.past, z: Size = sizeOf(fair, new Set(c.shut), past, c.pick), usual = past.median, likely = usual && z.max ? Math.min(usual, z.max) : usual ?? (z.max ? Math.round(z.max * 0.4) : null);
  const cap = capOf([...cited, ...(SMALL.test(program) || z.max === null ? own.map((f) => f.id) : [])], fair); if (!cap || z.max !== null && cap.max >= z.max) return { ...z, likely };
  return { text: cap.min && cap.min < cap.max ? `${usd(cap.min)} to ${usd(cap.max)}` : `Up to ${usd(cap.max)}`, max: cap.max, basis: cap.basis, from: "their rules", likely: Math.min(likely ?? cap.max, cap.max), ...(cap.min ? { min: cap.min } : {}), cap: true };
}

const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10 }, YEARS = /\b(established|existence|operation|operating|incorporated|exist(ed)?)\b[^.]{0,40}?\b(one|two|three|four|five|ten|\d{1,2}) (full |consecutive )?years?\b/i;
/** A rule about who the applicant is. No plan can change it, so it is the first thing to look up. */
const STANDING = /\b(eligible|qualify|apply|considered)\b[^.]{0,30}\bonly (if|when)\b|\bonly\b[^.]{0,40}\b(are eligible|may apply|can apply)\b|\bmust be vested\b/i;
/** Rules on file for this very program that the plan never answered. */
export function leftOut(x: Pick<Opening, "program" | "conditions">, facts: Fact[], since: number | null, today: string): Condition[] {
  const cited = new Set(x.conditions.flatMap((c) => c.facts)), told = x.conditions.map((c) => `${c.rule} ${c.text}`).join(" "), out: Condition[] = [];
  const rules = facts.filter((f) => f.kind === "rule" && f.data.effect !== "allows" && !cited.has(f.id) && (f.data.program ? !!x.program && sameProgram(f.data.program, x.program) : true));
  const old = rules.find((f) => YEARS.test(f.text) && !/board|report|grant(ee)?s?\b[^.]*\bagain/i.test(f.text)), n = old?.text.match(YEARS)?.[3].toLowerCase() ?? "", years = NUM[n] ?? Number(n);
  if (old && years && !/\byears?\b/i.test(told)) out.push(since ? { rule: `Running for ${years} years or more`, state: Number(today.slice(0, 4)) - since > years ? "met" : "unknown", text: `RSF has been a registered charity since ${since}.`, facts: [old.id], who: "rsf" } : { rule: `Running for ${years} years or more`, state: "unknown", text: old.text, facts: [old.id], who: "rsf" });
  for (const f of rules.filter((y) => y.data.program && STANDING.test(y.text) && !/501|tax-exempt/i.test(y.text)).slice(0, 2)) out.push({ rule: "Who may apply", state: "unknown", text: `${f.text} Check this first.`, facts: [f.id], who: "rsf" });
  return out;
}

const PLACE = /\b(rooms?|space|gym|hall|court|fields?|facilit(y|ies)|venue|theat(er|re)|auditorium)\b/i, RATE = /\$\s?[\d,.]+\s?(\/\s?|per |an? )(hr|hour|day)\b/i, LATE = /\b(evenings?|weekends?|saturdays?|sundays?|after[- ]hours)\b/i;
const NOCOST = /\s*,?\s*\b(without|with no|at no) (any )?(new |extra |added |additional )?(\w+ )?(costs?|expenses?|fees?)\b/gi;
/** What borrowing the place costs, when the owner's page has a price for it. */
export function priceOf(o: Pick<Opportunity, "title" | "what" | "how">, facts: Fact[]): Fact | null { const t = `${o.title} ${o.what}`; return forMoney(o.how) || !PLACE.test(t) ? null : facts.find((f) => RATE.test(f.text) && PLACE.test(f.text) && (!LATE.test(f.text) || LATE.test(t))) ?? null; }

/** "Reggie Stephens would use Reggie Stephens's contact" reads like a machine. He is the one person here whose pronoun is on file. */
export const once = (t: string) => t.replace(/[^.!?]+[.!?]*/g, (s) => { const i = s.indexOf("Reggie Stephens"); return i < 0 ? s : s.slice(0, i + 15) + s.slice(i + 15).replace(/\bReggie Stephens['’]s\b/g, "his"); });

/** An old limit cut some lines in the middle of a word. They end at the last whole thought instead. */
export const whole = (t: string) => { const s = t.trim(); if (s.length < 200 || /[.!?…”"')]$/.test(s)) return s; const end = Math.max(s.lastIndexOf(". "), s.lastIndexOf("! "), s.lastIndexOf("? ")); if (end > 60) return s.slice(0, end + 1); const c = s.lastIndexOf(", "); return c > s.length * 0.6 ? `${s.slice(0, c)}.` : `${s.slice(0, s.lastIndexOf(" "))}…`; };

/** Holds each idea to everything its funder's pages say. */
export function square(opps: Opportunity[], cands: Cand[], since: number | null, today: string): { opps: Opportunity[]; sizes: number; rules: number; prices: number } {
  const n = { sizes: 0, rules: 0, prices: 0 }, at = new Map(cands.map((c) => [c.id, c])), smooth = (o: Opportunity): Opportunity => ({ ...o, what: whole(once(o.what)), hook: whole(once(o.hook ?? "")), openings: o.openings.map((x) => ({ ...x, ask: once(x.ask), why: once(x.why) })) });
  const out = opps.map((o0) => { const o = smooth(o0); if (o.verdict === "drop") return o; let hit = false, priced = false;
    const openings = o.openings.map((x) => { const c = at.get(x.cand); if (!c || x.verdict === "drop") return x; let y = x;
      if (forMoney(o.how) && x.program) { const z = sizeFor(c, x.program, x.conditions.flatMap((k) => k.facts)); if (z.text !== x.size.text) { y = { ...y, size: z, later: z.likely ?? null }; n.sizes++; hit = true; } }
      if (forMoney(o.how)) { const more = leftOut(y, c.facts, since, today); if (more.length) { y = { ...y, conditions: [...y.conditions, ...more], ...(more.some((k) => k.state === "unknown") && y.verdict === "pitch" ? { verdict: "ask" as const } : {}) }; n.rules += more.length; hit = true; } }
      const p = priceOf(o, c.facts); if (p && !y.conditions.some((k) => k.facts.includes(p.id))) { y = { ...y, conditions: [...y.conditions, { rule: "What the space costs", state: "unknown", text: p.text, facts: [p.id], who: "funder" }] }; n.prices++; hit = priced = true; }
      return y; });
    if (!hit) return o; const { steps, hours, verdict, why, stop, points, parts, ...rest } = o; void [steps, hours, verdict, why, stop, points, parts];
    return { ...o, ...finishOne({ ...rest, openings, ...(priced ? { title: o.title.replace(/^Free (\w)/, (_, a: string) => a.toUpperCase()), what: o.what.replace(NOCOST, "") } : {}) }, today) }; });
  const live = out.filter((o) => o.verdict !== "drop"); if (n.sizes + n.rules + n.prices) spread(live); return { opps: [...live.sort((a, b) => b.points - a.points), ...out.filter((o) => o.verdict === "drop")], ...n };
}

const DAY = "((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?) (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?", MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WINDOW = new RegExp(`\\b(?:applications?|form|portal|window|submissions?|requests?)\\b[^.!?]{0,45}?\\b(?:live|open|opens|accepted|available|window|period|cycle)\\b[^.!?\\d]{0,20}?${DAY}\\s*(?:[-\\u2013\\u2014]|to|through|until|and closes?(?: on)?)\\s*${DAY}`, "gi");
/** An application window printed with its first and last day. The next one that has not closed, in the page's own words. */
export function windowOn(text: string, today: string): { opens: string; closes: string; quote: string } | null {
  const t = text.replace(/\s+/g, " "), iso = (m: string, d: string, y: number) => `${y}-${String(MON.indexOf(m.slice(0, 3).toLowerCase()) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
  return [...t.matchAll(WINDOW)].flatMap((m) => { if (!m[6] || /scholar|nominat|vendor|volunteer|registration/i.test(t.slice(Math.max(0, m.index - 80), m.index) + m[0])) return []; const y = Number(m[6]), closes = iso(m[4], m[5], y), a = iso(m[1], m[2], Number(m[3] ?? y)), opens = !m[3] && a > closes ? iso(m[1], m[2], y - 1) : a; return closes >= today && opens <= closes ? [{ opens, closes, quote: m[0].trim() }] : []; }).sort((a, b) => a.closes.localeCompare(b.closes))[0] ?? null;
}
const said = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
/** Plans for money that still have no date, and the pages where their program is described. */
export const undated = (opps: Opportunity[], cands: Cand[]) => opps.filter((o) => o.verdict !== "drop" && forMoney(o.how)).flatMap((o) => o.openings.filter((x) => x.verdict !== "drop" && !x.day && x.program).map((x) => ({ o, x, c: cands.find((c) => c.id === x.cand)! }))).filter((y) => y.c).map((y) => ({ ...y, urls: [...new Set(y.c.facts.filter((f) => f.from === "page" && f.kind !== "contact" && f.data.program && sameProgram(f.data.program, y.x.program)).map((f) => f.url))].slice(0, 3) }));
/** Puts a window that was found on the page into the plan and into the funder's own rules. */
export function dated(o: Opportunity, x: Opening, c: Cand, w: { opens: string; closes: string; quote: string }, url: string, today: string): Opportunity {
  const id = "fw" + flat(c.id + x.program + w.closes).slice(-14), text = `Applications for ${x.program} ${w.opens > today ? "open" : "opened"} ${said(w.opens)} and close ${said(w.closes)}.`;
  if (!c.facts.some((f) => f.id === id)) { c.facts.push({ id, kind: "deadline", text, quote: w.quote, url, read: today, from: "page", data: { day: w.closes, program: x.program } }); c.gates.push({ rule: "When to apply", state: "pass", how: "date", reason: text, facts: [id], day: w.closes, edge: "closes", sure: true }); }
  const { steps, hours, verdict, why, stop, points, parts, ...rest } = o; void [steps, hours, verdict, why, stop, points, parts];
  return { ...o, ...finishOne({ ...rest, openings: o.openings.map((y) => (y.cand === x.cand && y.program === x.program ? { ...y, day: w.closes, today: `Due ${new Date(`${w.closes}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`, conditions: [...y.conditions.filter((k) => !/^when to apply/i.test(k.rule)), { rule: "When to apply", state: "if", text, facts: [id], who: "rsf" }] } : y)) }, today) };
}

const flat = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, ""), host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
/** "NFL Players Association" is nflpa and "U.S. Department of Labor" is dol. */
const initials = (org: string, small: boolean) => org.replace(/\b(?:[A-Z]\.){2,}/g, (m) => m.replace(/\./g, "")).split(/[\s-]+/).filter((w) => /^\p{Lu}/u.test(w) || small && /^(of|the|and|for)$/.test(w)).map((w) => (/^\p{Lu}{2,}$/u.test(w) ? w : w[0])).join("").toLowerCase();
/** Whether a web address looks like this organization's own. */
export const itsOwn = (org: string, url: string) => { const h = flat(host(url)), label = homeOf(url).split(".")[0]; return entityKey(org).split(" ").some((w) => w.length > 3 && h.includes(w.slice(0, 6))) || org.split(/[^\p{L}]+/u).some((w) => /^\p{Lu}{3,}$/u.test(w) && h.includes(w.toLowerCase())) || h.includes(flat(org)) || [true, false].some((b) => { const x = initials(org, b); return x.length > 2 && h.includes(x) || label.length > 2 && x.endsWith(label); }); };
const BODY = /\b(Department|Office|Bureau|University|College|Foundation|Association|Council|Commission|District|Agency|Center|Authority)\b/, kin = (a: string, b: string) => { const x = new Set(flatWords(a)); return flatWords(b).some((w) => x.has(w)); }, flatWords = (t: string) => t.toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 && !/^(the|and|for|of|usa|inc)$/.test(w));
/** Whose page it is. A page headed with somebody's name on another group's site is an entry about them, and a page that never names them is not theirs at all. */
export function ownerOf(org: string, url: string, text: string): string {
  if (itsOwn(org, url)) return org; const label = homeOf(url).split(".")[0], t = text.replace(/\s+/g, " "), first = t.slice(0, 260).split(" "), low = org.toLowerCase(), named = t.toLowerCase().includes(low);
  for (let i = 0; i < first.length; i++) for (let n = 2; n < 7; n++) { const p = first.slice(i, i + n).join(" "); if (flat(p) !== flat(label)) continue; const name = p.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ""); return !kin(name, org) && (!named || first.slice(0, i).join(" ").toLowerCase().includes(low)) ? name : org; }
  if (named) return org;
  if (label.length > 2 && label.length < 7) for (const m of t.matchAll(/\p{Lu}[\p{L}'’]+(?: (?:of|the|and|for|&|\p{Lu}[\p{L}'’]+)){1,7}/gu)) { const ws = m[0].split(" "); for (let i = 0; i < ws.length; i++) for (let j = i + 2; j <= ws.length; j++) { const p = ws.slice(i, j).join(" "); if (/^\p{Lu}/u.test(ws[i]) && /^\p{Lu}/u.test(ws[j - 1]) && BODY.test(p) && initials(p, false) === label) return kin(p, org) ? org : p; } }
  return /\.gov$/.test(host(url)) ? host(url) : org;
}
/** A page on somebody else's site that lists a program we already have from the people who run it. */
export const listing = (h: Help, all: Help[]) => !h.holds && all.find((k) => k !== h && k.org !== h.org && itsOwn(k.org, k.url) && homeOf(k.url) !== homeOf(h.url) && entityKey(k.org).split(" ").length > 1 && (h.name.toLowerCase().includes(k.org.toLowerCase()) || h.quotes[0]?.said.toLowerCase().startsWith(k.org.toLowerCase())));
/** One page says the window is closed. The other pages of the same offer rarely repeat it. */
export const closedToo = (hs: Help[]) => hs.map((h) => { const t = h.shut ? null : hs.find((y) => y.shut && y !== h && (sameHelp(y, h) || twice(y, h))); return t ? { ...h, shut: plainShut(t.shut!) } : h; });
