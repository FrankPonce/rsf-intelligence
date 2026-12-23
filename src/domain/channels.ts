/**
 * Places money and help come from besides charitable grants. Each one is searched in its own way and has its own limits.
 * What a public record or a page says is confirmed. What RSF might do about it is only an idea until somebody there answers. No I/O.
 */
import type { Raw } from "./facts";
import type { Help } from "./help";
import type { Gathering } from "./nearby";
import { domainOf, entityKey } from "./research";
import { sameGroup, type Tie } from "./ties";
import type { Want } from "./wants";

export const CHANNELS = {
  state: { label: "State grants", hint: "Open now on California's own list", need: "money", look: "", re: /./ },
  federal: { label: "Federal grants", hint: "Open now on the federal list", need: "money", look: "", re: /./ },
  local: { label: "City and county money", hint: "Local public grants to community groups", need: "money", look: "cities, counties, school districts and public agencies in Santa Cruz and Monterey counties that give grants or contracts to community groups: community development block grants, county social-program funding, children's and cannabis-tax funds, arts and recreation grants, youth violence prevention, summer programs", re: /grant|fund|appl|proposal|\brf[pqa]\b|nonprofit|community|contract/i },
  deliver: { label: "Paid to deliver programs", hint: "They already have public money for work like RSF's", need: "money", look: "public agencies, school districts, county offices and colleges that pay or contract outside groups to run after-school, sports, wellness, mentoring, college-access or job-readiness programs: vendor and provider lists, requests for proposals, expanded learning partners, youth workforce providers", re: /vendor|provider|proposal|\brf[pqa]\b|bid|contract|procure|partner|expanded learning|after.?school|workforce|purchas/i },
  sponsor: { label: "Event sponsors", hint: "Marketing money, not grants", need: "money", look: "companies that take requests to sponsor local charity events such as golf tournaments: sponsorship request forms and community sponsorship pages of banks, credit unions, builders, farms, hospitals, car dealers, insurers and retailers", re: /sponsor|communit|donat|request|event|support/i },
  deals: { label: "Fundraising deals with businesses", hint: "A share of sales or tickets, or prizes to auction", need: "money", look: "standing offers from businesses that raise money with a charity: restaurant fundraising nights, a share of a day's sales, rounding up at the till, token and bag programs, concession stands at stadiums, group tickets that pay a share back, and donated tickets, stays or rounds of golf for an auction", re: /fundrais|donat|percent|%|proceeds|round.?up|auction|raffle|group (ticket|sales)|concession|benefit|community/i },
  giving: { label: "Employee giving", hint: "Matches, paid volunteer hours and staff picks", need: "money", look: "company programs that pay out because an employee asks: matching gifts, money for volunteer hours, grants employees nominate, team volunteer days, giving through Benevity, YourCause or CyberGrants", re: /match|employee|volunteer|nominat|benevity|yourcause|cybergrants|giving|communit/i },
  national: { label: "National sports and education programs", hint: "Open to small groups anywhere", need: "money", look: "national programs that give grants, equipment, training or places to small local groups: youth sports access, flag football, girls in sport, former players' charities, college access, youth jobs and mental health in sport", re: /grant|apply|equipment|program|communit|youth|girls|flag|sport|eligib/i },
} as const satisfies Record<string, { label: string; hint: string; need: Want; look: string; re: RegExp }>;
export type Channel = keyof typeof CHANNELS;
/** Money somebody already holds, from the federal record of awards. */
export type Holds = { amount: number; program: string; until: string; url: string };

const s = (v: unknown, n = 300) => { const t = typeof v === "string" ? v.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&[a-z]+;|&#\d+;/g, " ").replace(/\s+/g, " ").trim() : ""; return t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n)); };
const day = (v: unknown) => { const t = s(v, 30), m = t.match(/^(\d\d)\/(\d\d)\/(\d{4})/); return m ? `${m[3]}-${m[1]}-${m[2]}` : /^\d{4}-\d\d-\d\d/.test(t) ? t.slice(0, 10) : ""; };
const OURS = /\b(youth|young people|teen|after.?school|sport|athlet|recreation|physical activity|mentor|college|student|career|workforce|apprentic|mental health|wellness|violence prevention|opportunity youth)/i;
export type Listed = { id: string; via: "state" | "federal"; title: string; agency: string; purpose: string; who: string; geography: string; amount: string; closes: string; opens: string; match: string; url: string; contact: string };
/** One row of California's list. Kept only when a charity may apply, it is still open and it is about this kind of work. */
export function fromState(r: Raw, today: string): Listed | null {
  const closes = day(r.ApplicationDeadline), opens = day(r.OpenDate), text = `${r.Title} ${r.Purpose} ${r.Categories} ${s(r.Description, 1500)}`; if (!/nonprofit/i.test(String(r.ApplicantType)) || (closes && closes <= today) || !["active", "forecasted"].includes(String(r.Status)) || !OURS.test(text)) return null; const url = String(r.GrantURL ?? r.AgencyURL ?? "").match(/https?:\/\/[^\s;]+/)?.[0]; if (!url) return null;
  return { id: `ca-${r.PortalID}`, via: "state", title: s(r.Title, 140), agency: s(r.AgencyDept, 120), purpose: s(r.Purpose, 700), who: s(r.ApplicantTypeNotes, 500), geography: s(r.Geography, 300), amount: s(r.EstAmounts, 160), closes, opens, match: s(r.MatchingFunds, 60), url, contact: String(r.ContactInfo ?? "").match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] ?? "" };
}
/** One opening from Grants.gov. Code 12 is a charity, 25 is "others" and 99 is anyone. */
/** The title says it is for somebody else. "Any nonprofit may apply" is on nearly all of them. */
const NOT_US = /\b(museums?|research|laborator\w*|clinical|SBIR|STTR|postdoctoral|doctoral|nursing|tribal|veterans?|reentry)\b/i;
export function fromFederal(r: Raw, today: string): Listed | null {
  const y = (r.synopsis ?? r.forecast ?? {}) as Raw, codes = (Array.isArray(y.applicantTypes) ? y.applicantTypes : []).map((a) => String((a as Raw).id)), closes = day(new Date(String(y.responseDate ?? y.estApplicationResponseDate ?? "").replace(/ E[DS]T$/, "") || NaN).toString() === "Invalid Date" ? "" : new Date(String(y.responseDate ?? y.estApplicationResponseDate).replace(/ E[DS]T$/, "")).toISOString()), text = `${r.opportunityTitle} ${s(y.synopsisDesc ?? y.forecastDesc, 3000)}`;
  if (NOT_US.test(String(r.opportunityTitle)) || !codes.some((c) => ["12", "25", "99"].includes(c)) || (closes && closes <= today) || !OURS.test(text) || /Department of State|Mission to|Embassy/i.test(`${y.agencyName} ${(y.topAgencyDetails as Raw | undefined)?.agencyName}`)) return null; const top = Number(y.awardCeiling), low = Number(y.awardFloor), usd = (n: number) => "$" + n.toLocaleString("en-US");
  return { id: `us-${r.id}`, via: "federal", title: s(r.opportunityTitle, 140), agency: s((y.agencyDetails as Raw | undefined)?.agencyName ?? y.agencyName, 120), purpose: s(y.synopsisDesc ?? y.forecastDesc, 700), who: s(y.applicantEligibilityDesc, 500), geography: "", amount: top > 0 ? `${low > 0 ? `${usd(low)} to ` : "Up to "}${usd(top)}` : "", closes, opens: "", match: y.costSharing === true ? "Required" : "", url: `https://www.grants.gov/search-results-detail/${r.id}`, contact: s(y.agencyContactEmail, 80) };
}
type Award = { "Recipient Name"?: string; "Award Amount"?: number; Description?: string; "CFDA Number"?: string; "End Date"?: string; generated_internal_id?: string };
/** Federal programs whose money pays for work with young people. The number is the government's own. */
export const YOUTH_MONEY: Record<string, string> = { "84.334": "GEAR UP college access", "84.047": "Upward Bound", "84.044": "Talent Search", "84.287": "After-school learning centers", "17.259": "Youth job training", "17.274": "YouthBuild", "16.726": "Youth mentoring", "94.006": "AmeriCorps", "93.276": "Drug-free communities", "93.243": "Mental health and prevention", "84.184": "School safety and wellbeing", "84.215": "Community schools" };
const proper = (t: string) => t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Of|At|The|And|For|In)\b/g, (w) => w.toLowerCase()).replace(/^./, (c) => c.toUpperCase());
/** Who has the money now. Grants that already ended are left out, and several to one group for one program are shown as one. */
export function holders(rows: Award[], today: string): { org: string; holds: Holds; about: string }[] {
  const by = new Map<string, { org: string; holds: Holds; about: string }>();
  for (const r of rows) { const code = String(r["CFDA Number"] ?? ""), org = proper(s(r["Recipient Name"], 90)), until = day(r["End Date"]), amount = Math.round(Number(r["Award Amount"])); if (!YOUTH_MONEY[code] || !org || !(amount > 0) || until <= today) continue; const k = `${entityKey(org)}|${code}`, had = by.get(k), one = { org, holds: { amount, program: YOUTH_MONEY[code], until, url: `https://www.usaspending.gov/award/${r.generated_internal_id}` }, about: s(r.Description, 300) };
    if (!had) by.set(k, one); else { had.about = `${had.about}; ${one.about}`.slice(0, 500); had.holds = { ...(one.holds.amount > had.holds.amount ? one.holds : had.holds), amount: had.holds.amount + amount, until: until > had.holds.until ? until : had.holds.until }; } }
  return [...by.values()].sort((a, b) => b.holds.amount - a.holds.amount);
}

export type Prospect = { name: string; events: { name: string; org: string; from: number | null }[]; golf: boolean; tie: string | null };
/** Companies that already pay to be seen at local charity events. A logo shows they did it. What they paid is only known as the cheapest package on that page. */
export function prospects(gs: Pick<Gathering, "org" | "name" | "type" | "sponsors" | "levels">[], ties: Tie[], n = 24): Prospect[] {
  const by = new Map<string, Prospect>(); for (const g of gs) for (const name of g.sponsors) { const k = entityKey(name); if (k.length < 3 || sameGroup(name, g.org)) continue; const p = by.get(k) ?? { name, events: [], golf: false, tie: ties.find((t) => t.kind === "org" && t.sure && sameGroup(t.name, name))?.text ?? null }; if (!p.events.some((e) => e.org === g.org)) p.events.push({ name: g.name, org: g.org, from: g.levels?.length ? Math.min(...g.levels.map((l) => l.price)) : null }); p.golf ||= /golf/i.test(`${g.name} ${g.type}`); by.set(k, p); }
  const score = (p: Prospect) => p.events.length * 2 + (p.golf ? 3 : 0) + (p.tie ? 4 : 0); return [...by.values()].filter((p) => score(p) > 2).sort((a, b) => score(b) - score(a)).slice(0, n);
}
export type Bench = { ours: Price[]; events: number; low: number; mid: number; top: number; packages: { event: string; org: string; name: string; price: number; url: string }[] };
/** What sponsor packages cost at golf tournaments here, to set next to RSF's own. */
export function packages(gs: Pick<Gathering, "org" | "name" | "type" | "levels">[], read: Price[] = [], kind = /golf/i): Bench | null {
  const xs = gs.filter((g) => kind.test(`${g.name} ${g.type}`) && g.levels?.length), all = xs.flatMap((g) => g.levels!.map((l) => ({ event: g.name, org: g.org, name: l.name, price: l.price, url: l.url }))).concat(read.filter((p) => !p.mine).map((p) => ({ event: p.event, org: "", name: p.name, price: p.price, url: p.url }))).filter((p, i, a) => a.findIndex((q) => q.price === p.price && entityKey(q.name) === entityKey(p.name) && domainOf(q.url) === domainOf(p.url)) === i).sort((a, b) => a.price - b.price); if (all.length < 4) return null;
  return { ours: read.filter((p) => p.mine), events: new Set(all.map((p) => domainOf(p.url))).size, low: all[0].price, mid: all[Math.floor(all.length / 2)].price, top: all.at(-1)!.price, packages: all };
}
export const HERE = /\b(santa cruz|monterey|watsonville|salinas|aptos|capitola|scotts valley|seaside|marina|carmel|pebble beach|hollister|san benito|gilroy|morgan hill)\b/i;
const NAME = "([A-Z][A-Za-z0-9&'’/ -]{2,42}?(?:Sponsor(?:ship)?|Foursome|Package|Level|Partner))", COST = "\\$\\s?(\\d{1,3}(?:,\\d{3})+|\\d{3,6})";
export type Price = { event: string; name: string; price: number; url: string; mine: boolean };
/** Sponsor packages as printed: a price next to a package name, either way round. Read by code, so no price is ever guessed. */
export function priced(page: { url: string; text: string }, event: string, mine: boolean, today: string): Price[] {
  if (!/golf/i.test(page.text) || !(mine || HERE.test(page.text))) return []; const years = (`${event} ${page.text}`.match(/\b20[12]\d\b/g) ?? []).map(Number); if (!mine && years.length && Math.max(...years) < Number(today.slice(0, 4)) - 1) return []; const text = page.text.replace(/[*_#|]+/g, " ").replace(/[ \t]+/g, " "), first = new RegExp(`${COST}[ :–-]{0,4}\\n?[ ]?${NAME}`, "g"), last = new RegExp(`${NAME}[ :–-]{0,4}\\n?[ ]?${COST}`, "g"), read = (r: RegExp, flip: boolean) => [...text.matchAll(r)].map((m) => ({ name: (flip ? m[1] : m[2]).trim(), price: Number((flip ? m[2] : m[1]).replace(/,/g, "")) })), a = read(first, false), b = read(last, true);
  // One page writes them all the same way round. The way that reads more of them is the right one.
  return (a.length > b.length ? a : b).filter((x, i, all) => x.price >= 100 && x.price <= 100_000 && all.findIndex((y) => entityKey(y.name) === entityKey(x.name)) === i).slice(0, 12).map((x) => ({ event, ...x, url: page.url, mine }));
}
/** Something they have said, or only something RSF could try. */
export const sure = (h: Pick<Help, "demand">) => h.demand === "asking" || h.demand === "standing";
