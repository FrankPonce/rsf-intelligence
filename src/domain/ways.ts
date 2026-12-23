/** One need, every way to solve it. Each way is searched on its own, then the finds are set side by side and the one that asks the least of RSF comes first. No I/O. */
import type { Help } from "./help";
import { sum } from "./help";
import type { Want } from "./wants";

/** `after` and `load` are what this way usually takes once it is running. They are our own estimate for a small group and never come from a page. */
export type Way = { key: string; label: string; re: RegExp; q: string[]; lasts: string; after: string; load: 0 | 1 | 2 | 3 };
const way = (key: string, label: string, re: RegExp, lasts: string, after: string, load: Way["load"], ...q: string[]): Way => ({ key, label, re, q, lasts, after, load });
export const WAYS: Record<Want, Way[]> = {
  people: [
    way("placed", "Workers a job program pays for", /work experience|job training|workforce|subsidi[sz]ed (job|wage|employment)|on.the.job|transitional (job|employment)|older worker|senior community service/i, "A few months", "Somebody to supervise them each shift", 2, "work experience program county pays wages nonprofit worksite Santa Cruz Monterey youth", "senior community service employment program host agency nonprofit California", "subsidized employment host employer nonprofit Santa Cruz County"),
    way("probono", "Professionals who help for free", /pro.?bono|skills?.based|skilled (professional|volunteer)|consult(ant|ing)|expert(s|ise)?\b|executives?\b|mentor(s|ing)? for nonprofit|legal help|account(ant|ing)/i, "One project", "A clear task and a few calls", 1, "free pro bono accounting legal marketing help small nonprofit apply California", "free website design volunteer professionals nonprofits apply"),
    way("interns", "Student interns", /\bintern(s|ships?)?\b|service.?learning|work.?study|field (study|placement)|college corps|student (assistant|placement)/i, "A school term", "An hour or two a week to guide them", 1, "paid internship program covers wages nonprofit host site college Santa Cruz Monterey", "federal work study community service off campus employer nonprofit California college"),
    way("members", "National service members", /americorps|vista\b|service (year|member|corps)|\bcorps\b|fellow(s|ship)?\b/i, "Up to a year", "An application, a supervisor and regular reports", 3, "AmeriCorps VISTA host site nonprofit capacity building California apply"),
    way("teams", "Company volunteer days", /volunteer (team|day|group|event)|team volunteer|corporate volunteer|employee volunteer|volunteer(s)? (from|for)/i, "One day", "A job for them and a person to run the day", 1, "volunteer center post volunteer opportunity nonprofit Santa Cruz Monterey County"),
    way("shared", "Back-office work done by another group", /fiscal sponsor|back.?office|shared (staff|services)|bookkeeping|human resources|payroll/i, "As long as RSF wants it", "A fee, and one person to keep in touch", 2, "back office services small nonprofits shared staff bookkeeping California", "fiscal sponsorship administrative support youth nonprofit California"),
    way("capacity", "Grants that pay for staff", /capacity.?building|organizational development|general operat|unrestricted|core support|operating (support|grant)/i, "One grant", "An application and a report", 2, "capacity building grant small nonprofit Santa Cruz Monterey County apply staff"),
  ],
  money: [
    way("operating", "Grants for running costs", /operating|unrestricted|flexible|core (support|funding)|capacity/i, "One grant", "An application and a report", 2, "general operating support grant small nonprofit Central Coast California apply"),
    way("deals", "A share of what a business sells", /percent|%|proceeds|round.?up|restaurant|spirit night|sales|concession/i, "One night to one season", "Getting people to turn up", 1, "restaurant fundraiser night share of sales nonprofit Santa Cruz County"),
    way("days", "Giving days", /giv(e|ing) (day|tuesday)|day of giving|\bgives\b.*(platform|matching)|giving platform/i, "Once a year", "Messages to supporters before the day", 1, "community giving day nonprofit register Santa Cruz Monterey County"),
    way("picked", "Being chosen by members or shoppers", /nominat|vote|members? (choose|pick)|benefici|token|bag program/i, "One month to one year", "Very little", 0, "nominate local nonprofit beneficiary customers vote donation California"),
    way("free", "Skilled help instead of money", /pro.?bono|free (consult|train|service)|consultant/i, "One project", "A clear task and a few calls", 1),
    way("project", "Grants for one project", /grant|funding|award/i, "One project", "An application and a report", 2),
  ],
  rides: [
    way("passes", "Free or cheap transit", /transit|metro|pass(es)?\b|ride(s)? free|fare/i, "All year", "Handing out passes", 0, "free transit passes youth nonprofit Monterey Salinas Transit Santa Cruz METRO group"),
    way("bus", "A bus for the day", /\bbus(es)?\b|charter|field trip/i, "One trip", "One booking for each trip", 1, "field trip bus grant nonprofit youth California transportation funds"),
    way("lend", "A van to borrow", /\bvans?\b.*(lend|loan|borrow|share|use)|(lend|loan|borrow|share|use).*\bvans?\b|vehicle shar|car.?shar/i, "Each time it is booked", "A driver and insurance", 2, "vehicle sharing program nonprofits borrow van Santa Cruz Monterey County"),
    way("give", "A van of its own", /donat\w* (vehicle|van|car)|(new|electric|zero.emission)\b[^.]{0,30}\bvehicles?|\butvs?\b|vehicle incentive|vehicle (grant|donation)|van grant|surplus/i, "Years", "Insurance, fuel, repairs and drivers", 3, "vehicle grant nonprofit youth van donation program apply California surplus vans nonprofits"),
    way("trips", "Trips somebody else pays for", /travel (grant|stipend|scholarship)|transportation (grant|cost|provided|reimburs)|trip/i, "One trip", "An application for each trip", 1, "college visit transportation grant high school students nonprofit California bus reimbursement"),
  ],
  places: [
    way("rooms", "Free rooms and offices", /library|meeting room|community room|conference|office|nonprofit center|co.?working/i, "Each time it is booked", "Very little", 0, "free community room nonprofit groups library bank Santa Cruz Monterey County", "free or low cost office space nonprofit center Monterey Bay"),
    way("school", "School fields and gyms", /school|unified|district|campus/i, "Each time it is booked", "A form, and proof of insurance", 1, "school district civic center act nonprofit youth free use fields gym Monterey Santa Cruz County"),
    way("parks", "City and county parks", /park|recreation|\bcity\b|county/i, "A season", "A form, and proof of insurance", 1, "city parks recreation field allocation nonprofit youth group fee waiver Watsonville Salinas Seaside"),
    way("college", "College gyms and rooms", /college|university|csu/i, "Each time it is booked", "A staff contact on campus", 1, "college athletic facilities community youth nonprofit use Cabrillo Hartnell Monterey Bay"),
  ],
  gear: [
    way("tech", "Computers and software", /computer|laptop|software|technology|device|web services|\bcloud\b|azure|microsoft/i, "Years", "Very little", 0, "discounted donated software laptops nonprofits eligibility request"),
    way("grants", "Equipment grants", /grant|award/i, "One season", "An application and photos", 1, "youth sports equipment grant nonprofit apply 2027"),
    way("goods", "New gear given away", /donat|free|kit|surplus|product/i, "One season", "An application", 1, "donated new sports equipment apparel youth nonprofits apply"),
    way("cost", "Buying at cost", /discount|at cost|wholesale|team pric/i, "Each order", "Very little", 0, "nonprofit youth team discount equipment uniforms program"),
  ],
  intros: [
    way("circles", "Groups that hear a pitch", /giving circle|pitch|women.*(give|fund)|impact 100|100 (people|women|men)/i, "One evening", "A short talk", 1, "100 women who care giving circle Santa Cruz Monterey Salinas nominate nonprofit"),
    way("clubs", "Service clubs", /rotary|kiwanis|lions|soroptimist|elks|exchange club/i, "One lunch", "A short talk", 0, "Rotary Kiwanis Soroptimist club speaker program nonprofit grant application Watsonville Salinas Monterey"),
    way("boards", "Board members", /board (match|member|service|bank)|on board/i, "Years", "Time to bring them in", 2, "nonprofit board member recruitment matching event Santa Cruz Monterey Silicon Valley"),
    way("networks", "Donor lists and business groups", /chamber|network|donors?\b|profile|directory|member/i, "All year", "Keeping a page up to date", 1, "chamber of commerce nonprofit membership rate Santa Cruz County"),
  ],
  learning: [
    way("money", "Scholarships", /scholarship|stipend/i, "One award", "Telling families, and help with the form", 1, "local scholarship high school athletes Monterey Santa Cruz County 2027"),
    way("jobs", "Paid work", /job|employ|apprentic|intern|work experience|wage/i, "A season", "Referring young people", 1, "paid summer jobs youth 16 Santa Cruz Monterey County apply"),
    way("college", "College visits and advice", /college|university|campus|admission/i, "A visit or a year", "Referring young people", 1, "free college advising high school students Watsonville Salinas program apply"),
    way("fun", "Tickets and trips", /ticket|game|trip|museum|aquarium/i, "One day", "Getting them there", 1, "free tickets youth nonprofit groups community ticket program Bay Area Monterey"),
    way("tutor", "Tutoring and training", /tutor|train|class|workshop|mentor/i, "A term", "Referring young people", 0),
  ],
};
const said = (h: Pick<Help, "name" | "gives">) => `${h.name} ${h.gives}`;
/** Which way a find belongs to. The way it was searched for only decides when its own words do not. */
export const wayOf = (h: Pick<Help, "name" | "gives" | "way" | "via" | "org">, need: Want): Way | null => (h.via === "deals" ? WAYS[need].find((w) => w.key === "deals") : undefined) ?? WAYS[need].find((w) => w.re.test(said(h))) ?? (need === "intros" ? WAYS[need].find((w) => w.re.test(h.org)) : undefined) ?? WAYS[need].find((w) => w.key === h.way) ?? null;
/** Finds from the money searches that really bring people or gear. */
const ALSO: Partial<Record<Want, RegExp>> = { people: /pro.?bono|volunteer support|consult|fellowship/i, gear: /\b(equipment|apparel|uniforms?|footwear|kits?|gear)\b/i };
export const solves = (h: Help, need: Want) => !h.for && (h.need === need && (!h.via || need !== "money" || h.via === "deals") || !!h.via && !!ALSO[need]?.test(said(h)));

export type Cost = "Free" | "Pays RSF" | "Pays part of it" | "Costs something" | "They do not say";
/** Going only by their own words. A price nobody printed stays unknown. */
export function costOf(h: Pick<Help, "gives" | "how" | "who" | "need" | "quotes" | "via">): Cost {
  const t = `${h.gives} ${h.who} ${h.how} ${h.quotes.map((q) => q.said).join(" ")}`;
  if (/\b(per (mile|hour|day|ticket|person)|starting at \$|discounted (group )?tickets?|rental (rate|fee|cost)s?|for rent|can rent|fees? (apply|schedule|of|is|are)|charged|at cost|membership fee|cost.?share)\b/i.test(t) && !/\b(fees? (are )?waived|no fees?|free of charge)\b/i.test(t)) return "Costs something";
  if (h.need !== "money" && /\$/.test(h.gives) && /\b(to|toward|towards) (buy|purchase|the (cost|purchase))\b|\bfor each (vehicle|purchase)\b/i.test(h.gives)) return "Pays part of it";
  if (h.need === "money" && /\$|\b(grants?|funding|sponsor\w*|donation|cash|proceeds|percent)\b|%/i.test(h.gives)) return "Pays RSF";
  return /\b(free(ly)?|no (cost|charge|fee)|at no cost|donated|without charge|pro.?bono|scholarships?)\b/i.test(t) || /\b(covers?|pays?|paid|funds?)\b[^.]{0,40}\b(wages?|salar(y|ies)|stipends?)\b|\bpaid by the\b/i.test(t) ? "Free" : /\$\s?\d/.test(h.gives) ? "Pays RSF" : "They do not say";
}
export type Row = { label: string; help: Help | null; cost: Cost | ""; lasts: string; after: string };
export type Plan = { key: string; label: string; own: boolean; first: Help | null; why: string; rows: Row[]; none: string[] };
/** How much it asks of two busy people. Lower is better. A shut window or an unclear rule costs more than an hour of work. */
const burden = (h: Help, w: Way | null) => h.hours[1] + (w?.load ?? 1) * 6 + ({ Free: 0, "Pays RSF": 0, "They do not say": 4, "Pays part of it": 8, "Costs something": 8 }[costOf(h)]) + (2 - h.marks.open) * 6 + (2 - h.marks.here) * 6 + (2 - h.marks.worth) * 9 + (h.shut ? 24 : 0) - (h.demand === "asking" ? 4 : 0) - (h.tie ? 4 : 0) + (10 - sum(h));
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** Sets the finds for one need side by side: the best of each way, the least trouble first. */
export function compare(key: string, label: string, helps: Help[], ways: Way[], find: (h: Help) => Way | null, own = false): Plan {
  const fit = helps.filter((h) => h.demand === "asking" || h.demand === "standing").map((h) => ({ h, w: find(h), n: 0 })).map((x) => ({ ...x, n: burden(x.h, x.w) })).sort((a, b) => a.n - b.n), /* A find that is none of the ways is shown only when there is little else. */ named = fit.filter((x) => x.w), all = new Set(named.map((x) => x.w!.key)).size > 1 ? named : fit, seen = new Set<string>(), rows: Row[] = [];
  for (const { h, w } of all) { const k = w?.key ?? "other"; if (seen.has(k)) continue; seen.add(k); rows.push({ label: w?.label ?? "Something else", help: h, cost: costOf(h), lasts: w?.lasts ?? "", after: w?.after ?? "" }); }
  const top = all[0]?.h.shut ? null : (all[0] ?? null), cost = top ? costOf(top.h) : "";
  return { key, label, own, first: top?.h ?? null, why: top ? `${cost === "They do not say" ? "They print no price" : cost}. About ${top.h.hours[1]} ${top.h.hours[1] === 1 ? "hour" : "hours"} to get an answer.${top.w?.lasts ? ` Lasts: ${lower(top.w.lasts)}.` : ""}` : "", rows, none: ways.filter((w) => !seen.has(w.key)).map((w) => w.label) };
}
/** A need RSF wrote itself comes before the ones on our list. */
export function plans(helps: Help[], problems: { text: string; ways: string[] }[], label: (w: Want) => string, needs: Want[]): Plan[] {
  const free = (l: string): Way => ({ key: l, label: l, re: /$^/, q: [], lasts: "", after: "", load: 1 });
  return [...problems.map((p) => compare(p.text, p.text, helps.filter((h) => h.for === p.text), p.ways.map(free), (h) => (h.way ? free(h.way) : null), true)),
    ...needs.map((k) => compare(k, label(k), helps.filter((h) => solves(h, k)), WAYS[k], (h) => wayOf(h, k)))].filter((p) => p.rows.length || p.own);
}
