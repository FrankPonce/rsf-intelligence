/** Reasons to get in touch now: a birthday coming up, something they said they care about, an event that works. No I/O. */
import { WEIGHTS, type Kind } from "./kinds";
import { entityKey } from "./research";
export type SignalKind = "milestone" | "interest" | "took part" | "gives" | "change" | "event";
/** `stated` means they said it themselves or their own site did. Being seen at an event once is only "took part". */
export type Signal = { id: string; kind: SignalKind; text: string; quote: string; url: string; read: string; year: number | null; person: string | null; stated: boolean; when?: string; /** Milestones only: what they have said about marking it. Null after looking and finding nothing. */ plans?: { quote: string; url: string } | null };
export const SIGNALS: Record<SignalKind, string> = { milestone: "Anniversary", interest: "Cares about", "took part": "Took part in", gives: "Already gives", change: "What is new", event: "Their event" };

const s = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), flat = (t: string) => t.normalize("NFKC").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
/** Family, faith, health, politics and home life are nobody's business here, even when a page prints them. */
export const PRIVATE = /\b(wife|husband|spouse|partner of \d+ years|married|divorc\w*|son|sons|daughters?|children|grand(children|kids|son|daughter)|pregnan\w*|church|synagogue|mosque|temple|faith|christian|catholic|jewish|muslim|religio\w*|bible|pray\w*|cancer|diagnos\w*|illness|disease|surgery|disabilit\w*|depress\w*|addict\w*|recovery from|died|death|passed away|republican|democrat\w*|campaign for|voted|gay|lesbian|lives (in|on|with)|home address|net worth|arrest\w*|lawsuit)\b/i;
const FOUNDED = /\b(?:founded|established|started|began|incorporated|formed|created|opened|since|serving [\w ,]{0,40} since)\b[^.]{0,40}?\b(1[89]\d\d|20[012]\d)\b/i;
export const foundedIn = (t: string) => { const m = t.match(FOUNDED); return m ? Number(m[1]) : null; };
/** The next birthday people really mark: every tenth, every twenty-fifth, and the fifteenth. */
export function milestone(year: number, today: string): { n: number; year: number } | null { const y0 = Number(today.slice(0, 4)) + (today.slice(5) > "10-01" ? 1 : 0); for (let y = y0; y <= y0 + 1; y++) { const n = y - year; if (n >= 10 && (n % 10 === 0 || n % 25 === 0 || n === 15)) return { n, year: y }; } return null; }
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** One suggested signal, kept only if the page says it word for word, about this organization or this person. */
export function provenSignal(r: Record<string, unknown>, page: { url: string; text: string; read: string }, org: string, people: string[], own: boolean, id: string): Signal | { why: string } {
  const kind = (r.kind === "founded" ? "milestone" : r.kind === "took_part" ? "took part" : r.kind) as SignalKind, quote = s(r.quote, 500), text = s(r.text, 240), body = flat(page.text), at = body.indexOf(flat(quote)); if (!(kind in SIGNALS) || quote.length < 12 || text.length < 8) return { why: "incomplete" };
  if (at < 0) return { why: "quote is not on the page" }; if (PRIVATE.test(`${quote} ${text}`)) return { why: "private" };
  for (const y of text.match(/\d[\d,]*/g) ?? []) if (!flat(quote).includes(y)) return { why: "number is not in the quote" };
  const near = body.slice(Math.max(0, at - 700), at + flat(quote).length + 200), name = s(r.name, 80), known = name ? people.find((p) => flat(p) === flat(name)) ?? (body.includes(flat(name)) ? name : null) : null;
  // The passage itself has to be about them. A name somewhere else on the page is not enough.
  if (name && (!known || !near.includes(flat(name).split(" ").at(-1)!))) return { why: "the person is not named near it" };
  // "Committed to improving lives" is on every staff page. And a founder who died is not somebody to go fishing with.
  if (kind === "interest" && (/\b(improv\w* lives|better lives|strengthen\w* (the |our |local )?communit|making a difference|giving back|serving (the|our|her|his|their) communit)/i.test(quote) || (/\b(was|were|had|shared|loved|enjoyed)\b/i.test(quote) && !/\b(is|are|loves?|enjoys?|serves|plays|coaches|runs)\b/i.test(quote)))) return { why: "not a real interest" };
  if (kind === "interest" && (/\b(please contact|for (any )?(additional |more )?(questions|information)|grateful|reach out)\b/i.test(quote) || (!topics(quote).length && !/\b(lov\w+|enjoy\w*|passion\w*|avid|fan of|hobb\w+|interest\w*|volunteer\w*|coach\w*|advocat\w*|champion\w*|mentor\w*|member of|believes?)\b/i.test(quote)))) return { why: "not a real interest" };
  if (!name && ["interest", "took part"].includes(kind)) return { why: "no person" };
  // Old news is not news. A change needs to be from this year or last, when it gives a year at all.
  const out = page.text.match(/\nPublished (\d{4})/)?.[1], years = [...(`${quote} ${text}`.match(/\b(19|20)\d\d\b/g) ?? []), ...(out ? [out] : [])].map(Number); if (kind === "change" && ((years.length && Math.max(...years) < Number(page.read.slice(0, 4)) - 1) || (out && Number(out) < Number(page.read.slice(0, 4)) && /this (year|month|week|season)|upcoming/i.test(`${quote} ${text}`)))) return { why: "old news" };
  const words = entityKey(org).split(" ").filter((w) => w.length > 3).slice(0, 2); if (!own && !words.every((w) => near.includes(w))) return { why: "not about them" };
  const year = kind === "milestone" ? foundedIn(quote) : null; if (kind === "milestone" && (!year || !(own && /\b(we|our|us|the (company|foundation|organization|firm|club|bank|credit union))\b/i.test(quote)) && !words.every((w) => flat(quote).includes(w)))) return { why: "no founding year" };
  return { id, kind, text, quote, url: page.url, read: page.read, year, person: known, stated: kind !== "took part" && (own || /["“”]|\b(says?|said|loves?|enjoys?|passion\w*|avid)\b/i.test(quote)) };
}

const OPENING = /\b(launch\w*|open(s|ed|ing)?|expan(d|ds|ded|ding|sion)|new (program|grant|fund|initiative|facility|office|store|location|clinic|center|scholarship)|commit(s|ted|ment)|initiative|partner(s|ed|ship)?|accepting|applications?|scholarship|moved to)\b/i, STAFFING = /\b(new (president|ceo|chief|director|general counsel|cfo)|named|appointed|welcomed|joins|joined|hired|promoted)\b/i, PRAISE = /\b(received|won|honou?red|recogni[sz]ed|award(ed)?|top \d+|year in review|annual report|first-of-its-kind)\b/i, GONE = /\b(former|formerly|used to|previously|once (was|served|coached)|retired from)\b/i;
/** Why somebody would call this week. An old prize, a job somebody used to have or news about the building is background: true, and no reason to write. */
export function timely(g: Signal, today: string): boolean {
  const said = `${g.text} ${g.quote}`, age = g.when ? (Date.parse(today) - Date.parse(g.when)) / 864e5 : null, years = (g.text.match(/\b(19|20)\d\d\b/g) ?? []).map(Number); if (age !== null && age > 540) return false;
  if (g.kind === "milestone") return true; if (g.kind === "gives" || g.kind === "event") return false;
  if (g.kind === "interest") return !GONE.test(g.text); if (g.kind === "took part") return g.stated && !GONE.test(g.text);
  if (PRAISE.test(g.text) || (years.length && Math.max(...years) < Number(today.slice(0, 4)))) return false; if (STAFFING.test(g.text) && !OPENING.test(g.text)) return age !== null && age < 180 && /\b(president|ceo|executive director|grants?|communit|philanthrop)/i.test(g.text);
  return OPENING.test(said) && (age === null || age < 400);
}
/** A birthday is only a date. Whether they plan to mark it is a separate fact, looked for on their pages and never assumed. */
export function celebration(year: number, on: number, pages: { url: string; text: string; read: string }[]): { quote: string; url: string } | null {
  const n = on - year; for (const p of pages) for (const m of p.text.matchAll(new RegExp(`[^.!?\\n]{0,160}\\b(${n}(th|st|nd|rd)?[ -](year )?(anniversary|birthday|years?)|${n} years)\\b[^.!?\\n]{0,160}`, "gi"))) if (/\b(celebrat\w*|event|gala|party|mark(s|ing)?|join us|festivit\w*|commemorat\w*)\b/i.test(m[0])) return { quote: m[0].replace(/\s+/g, " ").trim(), url: p.url }; return null;
}

export type Held = { name: string; org: string; took: number; cost: number; year: string; url: string; size?: number | null };
const TYPES: [string, RegExp][] = [["Golf tournament", /golf/i], ["Run, walk or ride", /\b(run|walk|race|5k|10k|ride|marathon|triathlon|jog)\b/i], ["Dinner or gala", /gala|dinner|ball\b|banquet|feast|luncheon|breakfast|brunch|barbecue|bbq|crab/i], ["Auction", /auction/i], ["Food or wine festival", /wine|beer|food|chili|festival|taste|fair\b/i], ["Fishing or boating", /fish|boat|regatta|sail/i], ["Concert or show", /concert|music|show|theat|film|comedy/i], ["Tournament or games", /tournament|bowling|poker|casino|bingo|game|cup\b/i]];
export const eventType = (name: string) => TYPES.find(([, r]) => r.test(name))?.[0] ?? null;
const mid = (x: number[]) => { const a = [...x].sort((p, q) => p - q); return a[Math.floor(a.length / 2)]; };
export type EventRow = { type: string; count: number; kept: number; share: number; best: Held[]; lost?: number; small?: { count: number; kept: number } | null; worst?: Held | null };
/** What groups like RSF really kept from each kind of event. The middle one, so one huge gala does not set the bar. */
export function eventTable(held: Held[]): EventRow[] {
  const by = new Map<string, Held[]>(); for (const h of held) { const t = eventType(h.name); if (t && h.took > 0) by.set(t, [...(by.get(t) ?? []), h]); }
  return [...by].filter(([, v]) => v.length >= 3).map(([type, v]) => ({ type, count: v.length, kept: Math.round(mid(v.map((h) => h.took - h.cost)) / 100) * 100, share: Math.round(mid(v.map((h) => h.cost / h.took)) * 100), best: [...v].sort((a, b) => b.took - b.cost - (a.took - a.cost)).slice(0, 3), lost: v.filter((h) => h.took <= h.cost).length, small: ((w) => (w.length >= 3 ? { count: w.length, kept: Math.round(mid(w.map((h) => h.took - h.cost)) / 100) * 100 } : null))(v.filter((h) => h.size && h.size < 500_000)), worst: [...v].sort((a, b) => a.took - a.cost - (b.took - b.cost))[0] })).sort((a, b) => b.kept - a.kept);
}

export type Part = { key: string; label: string; weight: number; value: number; why: string };
export const PARTS: Record<string, string> = { idea: "How good the idea is", money: "What it could bring", mission: "Fits RSF's work", lasting: "Could last", fresh: "Different from the rest", doable: "RSF can do it", people: "A way to the right person", timing: "Why now", proof: "How much is known" };
const WORTH: Partial<Record<Kind, string>> = { relationship: "What it could lead to", inkind: "What it is worth", program: "What comes with it" };
/** Nine plain questions, added up. It says what to look at first. It is not a chance of getting the money. */
export function priority(x: { kind?: Kind; later?: number | null; likely: number | null; max: number | null; funders: number; mission?: string; hours: number; unasked: number; fresh: boolean; event: boolean; warm: "direct" | "step" | "none"; named: boolean; reach?: boolean; day: string | null; quick?: boolean; signal: "dated" | "soft" | null; unknown: number; conditions: number; precedents: number; own?: boolean; proven?: number; repeat: boolean; twins?: number }, today: string): { total: number; parts: Part[] } {
  const clip = (n: number) => Math.max(0, Math.min(100, Math.round(n))), days = x.day ? (Date.parse(x.day) - Date.parse(today)) / 864e5 : null, usd = (n: number) => "$" + n.toLocaleString("en-US"), t = x.twins ?? 0, kind = x.kind ?? "funding", scale = (n: number) => 28 * (Math.log10(n) - 2.4) + 20;
  const v: Record<string, [number, string]> = {
    // Filled in once the seven quality questions are answered. Until then it counts for nobody and against nobody.
    idea: [50, "Not judged yet"],
    // A first gift is rarely the published most, so the size that counts is the likely one. A second funder helps a little: two cannot pay for the same cost.
    money: kind === "relationship" ? [x.later ? clip(scale(x.later)) : 40, x.later ? `Nothing is asked for now. A first gift from them is usually around ${usd(x.later)}` : "Nothing is asked for now"] : !x.likely && (kind === "inkind" || kind === "program") ? [50, kind === "inkind" ? "Goods or help instead of money" : "It is about the place in the program, not money"] : [clip((x.likely ? scale(x.likely) : 30) + (x.funders > 1 ? 15 : 0)), x.likely ? `A first gift may be around ${usd(x.likely)}${x.max && x.max > x.likely ? `, ${usd(x.max)} at most` : ""}${x.funders > 1 ? `. ${x.funders} funders could take a part` : ""}` : "No gift size is known"],
    mission: [{ Strong: 95, Partial: 60, Unknown: 35, Weak: 15 }[x.mission ?? "Unknown"] ?? 35, { Strong: "They pay for work like RSF's", Partial: "Part of what they pay for", Unknown: "Not clear what they pay for", Weak: "Not what they usually pay for" }[x.mission ?? "Unknown"] ?? ""],
    lasting: [clip((x.repeat ? 75 : 45) + (x.event ? 0 : 15)), x.repeat ? "They give every year" : "Not known if they give again"],
    fresh: [clip(100 - t * 22), t ? `${t} more like it on the list` : "Nothing else like it on the list"],
    doable: [clip(108 - x.hours * 0.75 - x.unasked * 10 - (x.fresh ? 8 : 0) - (x.event ? 15 : 0)), `About ${x.hours} hours at most${x.unasked ? `, and ${x.unasked === 1 ? "a partner" : `${x.unasked} partners`} to ask` : ""}`],
    // A name is a start. A name with an address is a way in.
    people: [clip((x.warm === "direct" ? 70 : x.warm === "step" ? 45 : 15) + (x.named ? 10 : 0) + (x.reach ? 20 : 0)), `${x.warm === "direct" ? "RSF already knows them" : x.warm === "step" ? "Someone RSF knows can introduce them" : "No shared contact found"}${x.reach ? ", and there is an address to write to" : x.named ? ", and there is a name but no address" : ""}`],
    timing: [clip((days !== null && (days > 10 || (x.quick && days >= 1)) ? (days <= 150 ? 80 : 55) : 25) + (x.signal === "dated" ? 25 : x.signal ? 8 : 0)), days !== null && days > 10 ? (days <= 150 ? "A date in the next few months" : "A date later in the year") : days !== null && x.quick && days >= 1 ? "A date within days, and little to do" : x.signal === "dated" ? "Something is happening there now" : x.signal ? "Something they care about, at any time of year" : "No date to work toward"],
    proof: [clip(100 - (x.conditions ? (x.unknown / x.conditions) * 65 : 60) - (x.own ? 0 : x.precedents ? 10 : 22) - (x.unasked && !x.proven ? 15 : 0)), [x.unknown ? `${x.unknown} thing${x.unknown > 1 ? "s" : ""} nobody has confirmed` : "Every rule has an answer on file", x.own ? "they paid for work like it before" : ""].filter(Boolean).join(", and ")],
  };
  const parts = Object.entries(PARTS).map(([key, label], i) => ({ key, label: key === "money" ? WORTH[kind] ?? label : label, weight: WEIGHTS[kind][i], value: v[key][0], why: v[key][1] })); return { total: Math.round(parts.reduce((a, p) => a + p.value * p.weight, 0) / 100), parts };
}
const RIGHT = [/communit|philanthrop|grant|giving|charitable|social impact|foundation (director|manager)|partnership/i, /executive director|program (director|officer|manager)|contact for grant/i, /president|chief executive|\bceo\b|owner|founder/i, /director|manager|secretary|trustee|chair/i];
/** The person whose job this is, not the most famous name. When the rules or the first question name somebody, it is them. */
export const rightPerson = <T extends { title: string; email?: string; name?: string }>(xs: T[], said = ""): T | null => xs.filter((x) => x.name && x.name.length > 5 && said.includes(x.name)).sort((a, b) => said.indexOf(a.name!) - said.indexOf(b.name!))[0] ?? [...xs].map((x) => ({ x, n: RIGHT.findIndex((r) => r.test(x.title)) })).filter((y) => y.n >= 0).sort((a, b) => a.n - b.n || Number(!!b.x.email) - Number(!!a.x.email))[0]?.x ?? null;

type Gift = { to: string; amount: number };
export type Habits = { newcomers: number; of: number; first: number | null; again: number | null; trend: number | null; year: string; text: string };
/** Two years of gifts side by side: do they ever take on somebody new, what does a first gift look like, and is the total growing? */
export function habits(now: { grants: Gift[]; total: number; period: string }, before: { grants: Gift[]; total: number; period: string }): Habits | null {
  const had = new Set(before.grants.map((g) => entityKey(g.to))), sum = new Map<string, number>(); for (const g of now.grants) sum.set(entityKey(g.to), (sum.get(entityKey(g.to)) ?? 0) + g.amount); if (sum.size < 5 || had.size < 5) return null;
  const all = [...sum], fresh = all.filter(([k]) => !had.has(k)).map(([, v]) => v), old = all.filter(([k]) => had.has(k)).map(([, v]) => v), first = fresh.length >= 3 ? mid(fresh) : null, again = old.length >= 3 ? mid(old) : null, trend = before.total > 0 ? Math.round((now.total / before.total - 1) * 100) : null, usd = (n: number) => "$" + n.toLocaleString("en-US");
  return { newcomers: fresh.length, of: all.length, first, again, trend, year: now.period.slice(0, 4), text: [`${fresh.length} of the ${all.length} groups they paid in ${now.period.slice(0, 4)} were not paid the year before.`, first ? `A first gift was usually around ${usd(first)}${again && again > first * 1.2 ? `, and groups they already knew got around ${usd(again)}` : ""}.` : "", trend !== null && Math.abs(trend) >= 10 ? `Their giving ${trend > 0 ? "grew" : "fell"} ${Math.abs(trend)}% in a year.` : ""].filter(Boolean).join(" ") };
}

const TOPICS = { golf: ["Golf", /\bgolf\w*/i], chess: ["Chess", /\bchess\b/i], fishing: ["Fishing", /\bfish(ing|es|erman)\b|\bangl(er|ing)\b/i], swimming: ["Swimming", /\bswim\w*|\bsurf(s|ing|er)\b/i], hiking: ["Hiking", /\bhik(es?|ing|er)\b|\bcamping\b|\boutdoors\b/i], birds: ["Birdwatching", /\bbird(watch\w*|ing|er)\b/i], cycling: ["Cycling", /\bcycl(ing|ist)\b|\bbik(es|ing)\b/i], sailing: ["Sailing", /\bsail(s|ing|or)?\b|\bboating\b/i], running: ["Running", /\brunn(ing|er)\b|\b(half )?marathon(s|er)?\b|\brun\/walk\b|\b(5|10)k\b|\brace\b/i], football: ["Football", /\bfootball\b/i], sports: ["Sports", /\b(basketball|baseball|soccer|tennis|softball|volleyball|coaches)\b/i], travel: ["Travel", /\btravel(s|ing)?\b/i], cooking: ["Cooking", /\bbak(es|ing)\b|\bcook(s|ing)\b/i], music: ["Music", /\b(music|jazz|concerts?|choir|sings|guitar|piano)\b/i], art: ["Art", /\b(art|arts|painting|photography|museum)\b/i], animals: ["Animals", /\b(spca|humane society|animals?|dogs?|horses?)\b/i], reading: ["Reading", /\b(literacy|reading|books?|library)\b/i], law: ["Law", /\b(law school|moot court|legal aid)\b/i], service: ["Community service", /\b(community service|volunteer(s|ing)?|rotar(y|ian)|kiwanis)\b/i] } as const satisfies Record<string, readonly [string, RegExp]>;
export type Topic = keyof typeof TOPICS;
/** What somebody enjoys, in the order the page says it with general volunteering last, so each one can have its own picture. */
export const topics = (text: string): { key: Topic; label: string }[] => (Object.entries(TOPICS) as [Topic, readonly [string, RegExp]][]).map(([key, [label, r]]) => ({ key, label, at: text.search(r) })).filter((x) => x.at >= 0).sort((a, b) => Number(a.key === "service") - Number(b.key === "service") || a.at - b.at).slice(0, 5).map(({ key, label }) => ({ key, label }));
