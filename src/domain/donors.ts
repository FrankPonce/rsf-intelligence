/** People who give to young people here, known only from giving they made public: a family foundation, a named gift, a donor list, an event. No I/O. */
import type { Rated } from "./facts";
import type { Link } from "./ties";

export type ProofKind = "foundation" | "gift" | "list" | "event";
/** One public act of giving. `quote` is the line that says so; a tax return has no line to quote. */
export type Proof = { id: string; kind: ProofKind; text: string; quote: string; url: string; read: string; amount: number | null; year: number | null; to: string; youth: boolean };
export type Donor = { id: string; name: string; people: string[]; city: string; proofs: Proof[]; via: { name: string; ein: string | null; open: boolean; site: string | null } | null; role: string; ways: Link[]; warm: Rated; door: string; points: number; parts: { label: string; weight: number; value: number; why: string }[] };
export const PROOF: Record<ProofKind, string> = { foundation: "Family foundation", gift: "Named gift", list: "Donor list", event: "Event sponsor" };

const flat = (t: string) => t.normalize("NFKC").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim(), low = (t: string) => flat(t).toLowerCase(), usd = (n: number) => "$" + n.toLocaleString("en-US");
const GROUPS = /\b(inc|llc|llp|ltd|corp|corporation|co|company|companies|foundation|foundations|fund|trust|estate|bank|credit|union|realty|properties|insurance|construction|farms?|ranch|market|winery|vineyards?|restaurant|cafe|brewing|hotel|inn|dental|medical|clinic|law|associates|partners|partnership|group|services?|systems|school|college|university|district|center|centre|club|church|ministr\w*|association|council|society|project|program|academy|institute|league|city|county|community|youth|boys|girls|hospital|museum|library|alliance|network|coalition|team|rotary|kiwanis|lions|soroptimist|ymca|store|shop|electric|plumbing|design|studio|media|capital|ventures|management|consulting|anonymous|friends|board|staff|committee|sponsors?|donors?|california|santa cruz|monterey|bay|coast|class|memory|honor|matching|gifts?|street|avenue)\b/i;
const HONOR = /\b(dr|mr|mrs|ms|miss|prof|rev|hon|judge|sen|jr|sr|phd|ph\.d|md|m\.d|esq|cpa|dds|ii|iii|iv)\b\.?/gi, SMALL = /^(de|la|del|van|von|der|den|di|da|le|los|mac|st)$/i;
type Named = { first: string; last: string };
/** Splits "Ana & Luis Vega" or "Ana Ortiz and Luis Vega" into people. Anything that is not plainly a person's full name gives an empty list. */
export function peopleIn(raw: string): Named[] {
  const n = flat(raw).replace(/\([^)]*\)/g, " ").replace(HONOR, " ").replace(/[*†,.]+/g, " ").replace(/\s+/g, " ").trim();
  if (!n || /\d|[@/:|]/.test(n) || GROUPS.test(n) || /\bfamily\b/i.test(n) || n.length > 60) return [];
  const parts = n.split(/\s+(?:&|and|\+)\s+/i).map((p) => p.trim().split(" ").filter(Boolean)); if (!parts.length || parts.length > 2 || parts.some((p) => !p.length || p.length > 5 || p.some((w) => !/^[\p{L}][\p{L}'-]*$/u.test(w) || (!/^\p{Lu}/u.test(w) && !SMALL.test(w))))) return [];
  const last = parts.at(-1)!; if (last.length < 2) return []; const tail = (p: string[]) => { let i = p.length - 1; while (i > 1 && SMALL.test(p[i - 1])) i--; return p.slice(i).join(" "); };
  const lead = (p: string[]) => (p[0].length === 1 && p.length > 2 ? `${p[0]} ${p[1]}` : p[0]), out = parts.map((p) => ({ first: lead(p), last: p.length > 1 ? tail(p) : tail(last) })); return out.every((p) => p.last.replace(/\W/g, "").length > 1 && (p.first.length > 1 || p.first === p.first.toUpperCase())) ? out : [];
}
const cap = (s: string) => s.replace(/\bMc([a-z])/g, (_, c: string) => "Mc" + c.toUpperCase()).replace(/-([a-z])/g, (_, c: string) => "-" + c.toUpperCase());
const show = (p: Named[]) => cap(p.length < 2 ? `${p[0].first} ${p[0].last}` : p.every((x) => x.last === p[0].last) ? (p.length > 2 ? `The ${p[0].last} family` : `${p[0].first} & ${p[1].first} ${p[0].last}`) : p.slice(0, 2).map((x) => `${x.first} ${x.last}`).join(" & "));
const near = (a: string, b: string) => { const [s, l] = [low(a), low(b)].sort((x, y) => x.length - y.length); return s === l || (s.length > 2 && l.startsWith(s)); };
/** Hundreds of people share these. Two pages naming one may well mean two people. */
const COMMON = new Set("smith johnson williams brown jones garcia miller davis rodriguez martinez hernandez lopez gonzalez wilson anderson thomas taylor moore jackson martin lee perez thompson white harris sanchez clark ramirez lewis robinson walker young allen king wright scott torres nguyen hill flores green adams nelson baker hall rivera campbell mitchell carter roberts chen wang wong kim murphy cook rogers morgan peterson cooper reed bailey bell gomez kelly ward cox diaz wood watson brooks bennett gray james reyes cruz hughes price myers long foster".split(" "));
/** The same household: one surname and a first name in common. For very common names, both people of a couple have to match. */
export function sameHome(a: string[], b: string[]): boolean {
  const x = a.flatMap(peopleIn), y = b.flatMap(peopleIn), hits = x.filter((p) => y.some((q) => low(p.last) === low(q.last) && near(p.first, q.first))); if (!hits.length) return false;
  return !hits.every((p) => COMMON.has(low(p.last))) || (hits.length > 1 && x.length > 1);
}
/** A family foundation's own people: only those who carry its name. A lawyer on the board is not the donor. */
/** Returns print the bank or the lawyer who gets the mail after the name. */
export const plainName = (n: string) => cap(n.replace(/\s+(?:[Cc]\/[Oo]|co)\s+[A-Z].*$/, "").replace(/\bFound$/, "Foundation").trim());
export function founders(raw: string, people: { name: string; title: string }[]): string[] {
  const name = plainName(raw);
  const words = new Set(low(name).replace(/[^a-z' -]/g, " ").split(/[\s-]+/)), seen = new Set<string>(); if (/\b(community|memorial|employees?|hospital|school|college|university|rotary|church)\b/i.test(name)) return [];
  // With a big professional board the family no longer decides alone, and that is a foundation to apply to, not a person to meet.
  const own = people.filter((p) => !/deceased|former|estate|\bpast\b|staff|employee/i.test(p.title)).flatMap((p) => { const n = peopleIn(p.name); return n.length === 1 && low(n[0].last).split(/[\s-]+/).some((w) => w.length > 2 && words.has(w)) ? [cap(`${n[0].first} ${n[0].last}`)] : []; }).filter((n) => !seen.has(low(n)) && !!seen.add(low(n)));
  return people.length >= 6 && own.length * 3 < people.length ? [] : own;
}

/** Being thanked is public. Being ill, in mourning, in politics or in a pew is not a reason to write to anyone. */
const OFF = /\b(in (loving )?memory|memorial|in honor of|tribute|estate of|bequest|bequeath\w*|legacy society|late (mr|mrs|dr|husband|wife)|passed away|died|death|deceased|obituary|cancer|diagnos\w*|illness|church|parish|synagogue|temple|mosque|pastor|campaign for|candidate|ballot|proposition|measure [a-z]\b|election|for (mayor|supervisor|congress|assembly|senate)|republican|democrat\w*|scholarship (recipient|winner)s?|recipients?|grade|class of|student athlete|players?|lawsuit|arrest\w*)\b/i;
const YOUTH = /\b(youth|child\w*|kids?|teens?|girls?|boys|students?|schools?|scholar\w*|athlet\w*|sports?|football|soccer|basketball|baseball|softball|volleyball|swim\w*|surf\w*|young|education|college|camp|playground|gym|field|pop warner|little league|ymca|mentor\w*|after.?school|junior|4-h)\b/i;
export const forYouth = (t: string) => YOUTH.test(t);
/** "For education" alone says little: museums and animal shelters get gifts for education too. */
export const youthGift = (to: string, purpose: string) => YOUTH.test(to) || /\b(youth|child\w*|kids?|teens?|girls|boys|students?|school|scholarships?|athlet\w*|sports?|swim|young|little league)\b/i.test(purpose);
const HERE = /\b(santa cruz|watsonville|pajaro|aptos|capitola|soquel|scotts valley|felton|san lorenzo valley|monterey|salinas|seaside|marina|pacific grove|carmel|pebble beach|castroville|cabrillo|hartnell|soledad|king city)\b/i;
/** A story that says somebody died. Their family should not get a letter addressed to them. */
export function diedIn(text: string, name: string): boolean {
  const t = low(text), n = peopleIn(name)[0]; if (!n) return false; const first = low(n.first), last = low(n.last), gone = /\b(passed away|died|death of|obituary|celebration of life|memorial (service|held|for)|in (loving )?memory|survived by|the late|remembering)\b/, title = t.slice(0, t.indexOf("published") > 0 ? t.indexOf("published") : 120);
  if (gone.test(title) && title.includes(last)) return true;
  for (let i = t.indexOf(last); i >= 0; i = t.indexOf(last, i + 1)) if (t.slice(Math.max(0, i - 60), i).includes(first) && gone.test(t.slice(Math.max(0, i - 130), i + last.length + 110))) return true; return false;
}
/** "The shelter was funded by" looks back, sometimes twenty years. Who paid then may not be giving, or living, now. */
export const longAgo = (quote: string) => /\b(was|were) (originally |first )?(funded|built|founded|established|created|made possible|paid for)\b/i.test(quote);
const TIER = /^\D{0,45}\$ ?([\d,]+)(?:\.00)?(k)?(?:\s*(?:\+|-|to|and (?:up|above|over)|or more).{0,24})?\D{0,24}$/i;
/** On a donor list the amount is a heading, and it holds for every name below it until the next one. */
export function levelAbove(text: string, at: number): { label: string; amount: number } | null {
  const lines = text.slice(Math.max(0, at - 6000), at).split("\n"); for (const l of lines.slice(0, -1).reverse()) { const t = flat(l), m = t.length < 80 ? t.match(TIER) : null; if (m) { const n = Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1); return n >= 25 ? { label: t.replace(/[:\s]+$/, "").replace(/^([^(]*)\)$/, "$1").trim(), amount: n } : null; } } return null;
}
/** One suggested donor, kept only when the page itself prints the name, the gift and the group. */
export function provenGift(r: Record<string, unknown>, page: { url: string; text: string; read: string; pdf?: boolean }, o: { org: string | null; youth: boolean; skip: (name: string) => boolean; now: number }, id: string): { name: string; people: string[]; role: string; proof: Proof } | { why: string } {
  const s = (v: unknown, n = 300) => (typeof v === "string" ? flat(v).slice(0, n) : ""), name = s(r.name, 80), said = s(r.quote, 500), who = peopleIn(name), body = low(page.text),
    // A model likes to quote the heading along with the name. The name on its own line is the proof then.
    quote = r.how !== "gift" && !body.includes(low(said)) && low(said).includes(low(name)) ? page.text.split("\n").map(flat).find((l) => low(l).includes(low(name)) && l.length < 300) ?? said : said; if (!who.length) return { why: "not one named person" };
  const at = body.indexOf(low(quote)); if (quote.length < 5 || at < 0) return { why: "quote is not on the page" };
  // "Ana and Luis Vega" names both of them, so each word has to be there, not the name as one string.
  if (!who.every((p) => [p.first, p.last].every((w) => new RegExp(`(^|[^\\p{L}])${low(w).replace(/[^\p{L}' -]/gu, "")}([^\\p{L}]|$)`, "u").test(low(quote))))) return { why: "the quote does not name them" }; if (o.skip(name)) return { why: "one of RSF's own people" };
  if (OFF.test(quote) || OFF.test(body.slice(Math.max(0, at - 90), at))) return { why: "private or not a living donor" };
  const kind = (["gift", "list", "event"] as const).find((k) => k === r.how); if (!kind) return { why: "no public gift" };
  const named = s(r.to, 90), to = kind === "gift" ? (named && body.includes(low(named)) ? named : "") : (o.org ?? (named && body.includes(low(named)) ? named : "")); if (!to) return { why: "nobody named who got it" };
  if (low(to).includes(low(who[0].last)) && !o.org) return { why: "their own project" };
  // In a sentence the verb has to be there. On a list the heading does that job, and the page is the group's own.
  if (kind === "gift" && !/\b(gave|gives?|giving|donat\w*|gift(ed|s)?|contribut\w*|pledg\w*|endow\w*|fund(ed|s)|established|underw\w+|philanthrop\w*|match(ed|ing)|support(ed|s))\b/i.test(quote)) return { why: "no gift in the quote" };
  if (!o.org && longAgo(quote)) return { why: "too long ago" };
  // A paper here also prints statewide news. The gift has to be near here.
  if (!o.org && !HERE.test(`${to} ${page.text.slice(Math.max(0, at - 1500), at + 1500)}`)) return { why: "not near here" };
  // A name inside a story on a sponsor page is often somebody the group helped. Then the passage itself has to say they gave.
  const story = quote.length > 110; if (kind !== "gift" && story && !/\b(donors?|donat\w*|sponsor\w*|gave|gift|contribut\w*|underwrit\w*|philanthrop\w*|supporters?)\b/i.test(quote)) return { why: "no gift in the quote" };
  const raw = page.text.indexOf(name), tier = kind !== "gift" && !story && !page.pdf && raw >= 0 ? levelAbove(page.text, raw) : null, inline = [...quote.matchAll(/\$ ?([\d,]+(?:\.\d+)?)( ?(?:million|m\b|k\b))?/gi)].map((m) => Number(m[1].replace(/,/g, "")) * (/^ ?m/i.test(m[2] ?? "") ? 1e6 : /k/i.test(m[2] ?? "") ? 1000 : 1)).filter((n) => n >= 25);
  const own = /\b(gave|gives?|giving|donat\w*|pledg\w*|contribut\w*|gift of|match\w*)\b[^$]{0,60}\$|\$ ?[\d,.]+( (million|thousand))?( \w+)? (gift|donation|pledge|match|contribution)\b/i.test(quote), amount = kind === "gift" ? (own && inline.length === 1 ? inline[0] : null) : tier?.amount ?? (inline.length === 1 ? inline[0] : null);
  const near = page.text.slice(0, 400) + " " + quote + " " + page.url, years = (near.match(/\b20[0-3]\d\b/g) ?? []).map(Number).filter((y) => y <= o.now), dated = (quote.match(/\b20[0-3]\d\b/g) ?? []).map(Number).filter((y) => y <= o.now), year = dated.length ? Math.max(...dated) : years.length ? Math.max(...years) : null; if (year && year < o.now - 8) return { why: "too long ago" };
  const people = who.map((p) => `${p.first} ${p.last}`), role = s(r.role, 90), when = year ? `, ${year}` : "";
  const text = kind === "gift" ? `Gave ${amount ? usd(amount) : "a named gift"} to ${to}${when}.` : kind === "event" ? `Sponsored an event for ${to}${amount ? ` at the ${usd(amount)} level` : ""}${when}.` : !o.org ? `Named in the news as a donor to ${to}${when}.` : `Thanked as a donor by ${to}${tier ? `, listed at ${tier.label}` : ""}${when}.`;
  return { name: show(who), people, role: role && low(quote).includes(low(role)) && !OFF.test(role) ? role : "", proof: { id, kind, text, quote, url: page.url, read: page.read, amount, year, to, youth: kind === "gift" ? forYouth(`${to} ${quote}`) : o.youth } };
}

/** `gifts` is everything their foundation gave here, for finding who could introduce them. */
export type Seed = Pick<Donor, "people" | "city" | "proofs" | "via" | "role"> & { gifts?: { to: string; amount: number; url: string; youth: boolean }[] };
/** Everything known about one household in one place. */
export function gather(seeds: Seed[]): Seed[] {
  const out: Seed[] = []; for (const s of seeds) {
    const had = out.find((o) => sameHome(o.people, s.people)); if (!had) { out.push({ ...s, people: [...s.people], proofs: [...s.proofs] }); continue; }
    for (const p of s.people) { const n = peopleIn(p)[0]; if (n && !had.people.some((q) => { const m = peopleIn(q)[0]; return low(m.last) === low(n.last) && near(m.first, n.first); })) had.people.push(p); }
    for (const p of s.proofs) if (!had.proofs.some((q) => q.id === p.id || (q.text === p.text && q.kind === p.kind))) had.proofs.push(p); had.via ??= s.via; had.gifts ??= s.gifts; had.role ||= s.role; had.city ||= s.city;
  } return out;
}
export const homeName = (people: string[]) => show(people.flatMap(peopleIn));

const SCHOOL = /\b(school|college|university|academy)\b/i;
/** Seven plain questions. It says who to look at first, never how much somebody has. */
export function rate(d: Pick<Donor, "city" | "proofs" | "via" | "role" | "warm" | "ways">, now: number): Pick<Donor, "points" | "parts" | "door"> {
  const clip = (n: number) => Math.max(0, Math.min(100, Math.round(n))), young = d.proofs.filter((p) => p.youth), names = [...new Set(young.map((p) => low(p.to)))], groups = names.length, reach = names.reduce((a, n) => a + (SCHOOL.test(n) ? 0.5 : 1), 0), home = d.city ? (HERE.test(d.city) ? 100 : /san jose|los gatos|saratoga|gilroy|morgan hill|hollister|cupertino|palo alto|los altos|menlo park|mountain view|santa clara|sunnyvale|campbell/i.test(d.city) ? 55 : 15) : 80, top = Math.max(0, ...(young.length ? young : d.proofs).map((p) => p.amount ?? 0)), last = Math.max(0, ...d.proofs.map((p) => p.year ?? 0)), acts = new Set(d.proofs.map((p) => `${low(p.to)}${p.year ?? ""}`)).size, way = d.ways.find((w) => w.way !== "lead");
  const door = d.via ? (d.via.open ? `Through ${d.via.name}. Its tax return does not say it is closed to requests.` : `${d.via.name} picks who it funds, so it takes an introduction first.`) : d.role ? `Through their work: ${d.role}.` : d.proofs[0] ? `Ask someone at ${d.proofs[0].to} for an introduction.` : "";
  const parts: Donor["parts"] = [
    { label: "Gives to young people", weight: 20, value: clip(groups ? 40 + reach * 20 : 10), why: groups ? `${groups} youth ${groups === 1 ? "group or school" : "groups or schools"} here` : "No youth gift found yet" },
    { label: "Lives or works near here", weight: 15, value: home, why: d.city ? `Their foundation is in ${d.city}` : "They give to groups here" },
    { label: "Size of a gift", weight: 15, value: top ? clip(30 * (Math.log10(top) - 2) + 15) : 30, why: top ? `Up to ${usd(top)} on record` : "No amount is public" },
    { label: "A way in", weight: 20, value: way?.way === "direct" ? 100 : way ? 65 : 15, why: way ? way.note : "No shared contact found" },
    { label: "Gives again", weight: 10, value: [20, 40, 70, 90, 100][Math.min(4, acts)], why: `${acts} public ${acts === 1 ? "gift" : "gifts"} found` },
    { label: "Recent", weight: 10, value: last ? clip(100 - (now - last - 1) * 20) : 40, why: last ? `Last seen in ${last}` : "No date on the page" },
    { label: "Somewhere to write", weight: 10, value: d.via ? (d.via.open ? 90 : 50) : d.role ? 70 : 25, why: d.via ? "They have a foundation" : d.role ? "Their work is public" : "Only through someone who knows them" },
  ];
  return { parts, door, points: Math.round(parts.reduce((a, p) => a + p.value * p.weight, 0) / 100) };
}
