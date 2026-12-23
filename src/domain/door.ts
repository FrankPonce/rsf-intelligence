/** Is there really a door here, and what is the one thing to do about it? A quote can be true and still not support the conclusion, so these checks run after every verdict. No I/O. */
import type { Fact, Gate } from "./facts";
import { domainOf, entityKey } from "./research";
import { datesIn, LETTER, standing, UNREAD, wayIn } from "./settle";
import type { Link } from "./ties";

const GIVES = "Gives money to outside groups", HOME = "Home county", FAMILY = "Same rule as the organization it belongs to", LOOK = "How they take requests";
const OURS = [GIVES, HOME, FAMILY, LOOK];
export { UNREAD };
/** Everything this file adds, taken off again, so a second pass starts from the evidence and not from its own earlier answer. */
export const bare = (gates: Gate[]) => gates.filter((g) => g.id || !OURS.includes(g.rule));

/** "Submissions are accepted from January 1 to March 1" is a date to come back on, not a no. */
export function opens(text: string, today: string): { day: string; sure: boolean } | null {
  const m = text.replace(/\s+/g, " ").match(/\b(?:from|between|opens?(?: on)?|starting|beginning)\s+(.{4,60}?)\s*(?:to|through|until|and|-|–)\s+(.{4,40})/i); if (!m) return null;
  const a = datesIn(m[1], today)[0], b = datesIn(m[2], today)[0]; return a && b && a.day < b.day ? { day: a.day, sure: a.sure } : null;
}
const WHEN = /\bdates?\b|window|deadline|submission|\bopen\b|period|season/i;
export const windows = (gates: Gate[], facts: Fact[], today: string): Gate[] => gates.map((g) => {
  if (g.state !== "fail" || !WHEN.test(g.rule) || g.how === "invited") return g;
  const f = facts.find((x) => g.facts.includes(x.id) && opens(`${x.quote || x.text}`, today)), d = f && opens(f.quote || f.text, today); return d ? { ...g, state: "pass", how: "date", edge: "opens", day: d.day, sure: d.sure, reason: f!.text } : g;
});

const PAYS = /\b(grants?|grantmak\w*|granted|sponsor(s|ed|ships?|ing)?|donat(e|es|ed|ions?)|philanthrop\w*|scholarships?|contribut(e|es|ed|ions?)|charitable|community (giving|investment|support)|funds? (non-?profits?|programs?|organi[sz]ations?|projects?)|fund(s|ing) (for|to)|in-kind|award(s|ed) (to|of))\b/i;
const EARN = /\b(raise (funds|money)|fund-?rais\w+|earn (a )?(profits?|money)|profits?|the more you sell|sales volume)\b/i, TAKES = /\b(was|were|been|has|received?|receives|wins?|won|secures?d?|alumni|gift to|donate to (us|the)|awarded (nearly|more|over|a|\$))/i;
/** Something on file has to show money leaving. Being given a grant, or selling a way to raise money, is not giving. */
export function gives(facts: Fact[], past: { count: number }): boolean {
  if (past.count || facts.some((f) => f.from === "return" && f.kind === "award")) return true;
  const own = facts.filter((f) => f.from === "page" && f.kind !== "sponsor" && f.kind !== "contact"), said = (f: Fact) => `${f.text} ${f.quote}`;
  if (own.some((f) => f.kind === "rule" || f.kind === "apply") && own.filter((f) => f.kind === "rule" || f.kind === "apply" || f.kind === "focus").some((f) => EARN.test(said(f))) && !own.some((f) => PAYS.test(said(f)) && !EARN.test(said(f)))) return false;
  if (facts.some((f) => f.kind === "sponsor")) return true;
  return own.some((f) => ["amount", "award"].includes(f.kind) || (PAYS.test(said(f)) && !(f.kind === "news" && TAKES.test(said(f)))));
}
const COUNTIES = "Alameda,Alpine,Amador,Butte,Calaveras,Colusa,Contra Costa,Del Norte,El Dorado,Fresno,Glenn,Humboldt,Imperial,Inyo,Kern,Kings,Lake,Lassen,Los Angeles,Madera,Marin,Mariposa,Mendocino,Merced,Modoc,Mono,Monterey,Napa,Nevada,Orange,Placer,Plumas,Riverside,Sacramento,San Benito,San Bernardino,San Diego,San Francisco,San Joaquin,San Luis Obispo,San Mateo,Santa Barbara,Santa Clara,Santa Cruz,Shasta,Sierra,Siskiyou,Solano,Sonoma,Stanislaus,Sutter,Tehama,Trinity,Tulare,Tuolumne,Ventura,Yolo,Yuba".split(",");
/** A community fund named for one county exists for that county, whoever it once paid next door. */
export function homeCounty(name: string, about: string): string | null {
  if (!/community (foundation|fund)|united way/i.test(name)) return null;
  const c = COUNTIES.find((x) => new RegExp(`\\b${x}(?: (?:County|Counties|Region)\\b|$)`, "i").test(name.trim())); return c && !new RegExp(`\\b${c}\\b`, "i").test(about) ? c : null;
}
type Org = { name: string; kind: string; site: string | null; facts: Fact[]; gates: Gate[]; past: { count: number; local: number }; unread?: string; routes?: Link[] };
/** A branch follows its parent's rule unless its own page says otherwise. Same website, or the parent's name at the front of its own. */
export function parentRule(c: Org, all: Org[]): { from: string; fact: Fact } | null {
  if (!c.site || c.past.count || c.facts.some((f) => f.from === "page" && (f.kind === "apply" || f.kind === "deadline"))) return null; const mine = entityKey(c.name).split(" ").slice(0, 2).join(" ");
  for (const o of all) if (o !== c && o.site && domainOf(o.site) === domainOf(c.site) && entityKey(o.name).startsWith(mine)) { const g = o.gates.find((x) => x.state === "fail" && x.how === "invited" && x.rule !== FAMILY), fact = g && o.facts.find((f) => g.facts.includes(f.id) && f.from === "page"); if (fact) return { from: o.name, fact }; }
  return null;
}
/** Runs last on one funder. Order matters: no money out, wrong county and a parent's closed door all end it; an unread site only changes the first move. */
export function guard(c: Org, all: Org[], about: string): Gate[] {
  const gates = bare(c.gates), no = (rule: string, reason: string, more: Partial<Gate> = {}): Gate[] => [...gates, { rule, state: "fail", how: "proof", reason, facts: [], ...more }], county = homeCounty(c.name, about), up = parentRule(c, all);
  const read = c.facts.some((f) => f.from === "page" && f.kind !== "sponsor");
  if (read && !gives(c.facts, c.past)) return no(GIVES, c.facts.some((f) => f.from === "page" && EARN.test(`${f.text} ${f.quote}`)) ? `${c.name} offers a way to raise money by selling. It is not a gift.` : `Nothing on file shows ${c.name} giving money to other groups.${c.routes?.some((r) => r.way === "direct" && r.state === "documented") ? " It is a partner, not a funder." : ""}`, { facts: c.facts.filter((f) => f.from === "page").slice(0, 2).map((f) => f.id) });
  if (county) return no(HOME, `${c.name} is there for ${county} County, and RSF does not work there.${c.past.local ? " A past grant to a group from here does not make it a local funder." : ""}`);
  if (up) return [...gates.filter((g) => g.reason !== NOWAY), { rule: FAMILY, state: "fail", how: "invited", reason: `${up.from} says: ${up.fact.text}`, facts: [], step: "Ask someone who works there who picks the local grants." }];
  // A site that would not open has told us nothing, so it must never read as "they publish nothing".
  if (c.unread && !read) return [...gates.filter((g) => g.reason !== NOWAY), ...(gates.some((g) => g.state === "fail") ? [] : [{ rule: LOOK, state: "pass" as const, how: "step" as const, reason: `Their website did not open for the app (${c.unread}), so how they take requests is not known yet.`, step: UNREAD, facts: [] }])];
  return gates;
}
const NOWAY = "They publish no way to apply, and nothing says they turn requests away.";

/** The one thing to do about a funder, in the words of whoever has to do it. */
export type Move = { kind: "apply" | "intro" | "confirm" | "revisit" | "write" | "stop"; verb: string; text: string; why: string; left: string | null;
  /** The rule that decided it, so its page can be shown beside it. */
  rule: string | null };
type Seen = Pick<Gate, "rule" | "state"> & { basis?: string; reason?: string; how?: string | null; step?: string | null; day?: string | null; edge?: string | null; whole?: boolean | null };
const said = (g: Seen) => (g.basis ?? g.reason ?? "").trim(), full = (d: string, whole?: boolean | null) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC", ...(whole ? {} : { day: "numeric" }) }), end = (t: string) => (t ? t.replace(/[.\s]*$/, ".") : "");
const INTRO = /\b(introduc\w*|invit(e|ed|ation)|nominat\w*)\b/i;
export function nextMove(gates: Seen[], today: string): Move {
  const pick = (m: Omit<Move, "why" | "rule">, g?: Seen): Move => ({ ...m, why: g ? said(g) : "", rule: g?.rule ?? null });
  const st = standing(gates, today), open = gates.find((g) => g.state === "unresolved"), no = gates.filter((g) => g.state === "fail"), date = gates.filter((g) => g.day && g.day >= today).sort((a, b) => a.day!.localeCompare(b.day!))[0];
  const ask = open && (/^ask rsf's staff\.?$/i.test(open.step ?? "") || !open.step ? `Ask RSF's staff: ${end(open.rule)}` : end(open.step)), left = ask ?? null, when = date ? ` ${date.edge !== "closes" ? `Look again ${date.whole ? "in" : "on"}` : "The deadline is"} ${full(date.day!, date.whole)}.` : "";
  if (st.key === "no") return pick({ kind: "stop", verb: "Leave it", text: "Do not spend time here now.", left: null }, no.find((g) => g.how !== "invited") ?? no[0]);
  // By invitation: the date only matters once somebody has opened the door.
  const door = no[0] ?? gates.find((g) => g.state === "pass" && g.how === "step" && (INTRO.test(g.step ?? "") || (/\binvit/i.test(g.rule) && !/^(check|review)\b/i.test(g.step ?? "")))) ?? (open && INTRO.test(open.step ?? "") ? open : undefined);
  if (door) return pick({ kind: "intro", verb: "Ask for an introduction", text: end(door.step || "Find someone who knows them, and ask to be introduced") + when, left: door === open ? null : left }, door);
  if (open) return pick({ kind: "confirm", verb: "Confirm RSF qualifies", text: left! + when, left: null }, open);
  const look = gates.find((g) => g.step === UNREAD); if (look) return pick({ kind: "confirm", verb: "Find out how they take requests", text: UNREAD, left: null }, look);
  if (date?.edge === "news") return pick({ kind: "revisit", verb: `Come back ${date.whole ? "in" : "on"} ${full(date.day!, date.whole)}`, text: "They say more about the next round then. No opening date is published yet.", left: null }, date);
  if (date?.edge === "opens") return pick({ kind: "revisit", verb: `Come back ${date.whole ? "in" : "on"} ${full(date.day!, date.whole)}`, text: "Applications are not open yet. Get the request ready before then.", left: null }, date);
  const letter = gates.find((g) => g.step === LETTER); if (letter && !date) return pick({ kind: "write", verb: "Write to them", text: LETTER, left: null }, letter);
  // "Apply" needs a published way in. Meeting every rule on file is not the same as knowing how to ask.
  const way = date ?? wayIn(gates); if (!way) return pick({ kind: "confirm", verb: "Find out how they take requests", text: "Ask whether they take requests, and how.", left: null }, gates.find((g) => /applic|request/i.test(g.rule)));
  const steps = gates.filter((g) => g.how === "step" && g.step && g.step !== LETTER), wait = steps.find((g) => /^(ask|call|email) .*(when|how|whether)\b/i.test(g.step!)); if (!date && wait) return pick({ kind: "write", verb: "Ask them first", text: end(wait.step!), left: null }, wait);
  const how = steps.find((g) => !/^time the request/i.test(g.step!)), timed = steps.find((g) => /^time the request/i.test(g.step!));
  return pick({ kind: "apply", verb: date ? `Apply by ${full(date.day!, date.whole)}` : "Apply now", text: timed ? `Mind the timing: ${end(timed.rule)}` : end(how?.step || gates.find((g) => g.how === "shape" && g.step)?.step || "Send the request."), left: null }, way);
}

export type Shown = Move & { src: string | null; checked: string | null };
/** A next step somebody wrote down wins on wording, but only while the rules still allow it. */
export const inWords = (m: Move, note?: { text: string; status: string } | null): Move => (note?.text && note.status === "open" && !["stop", "revisit"].includes(m.kind) ? { ...m, text: end(note.text) } : m);
/** Where a size comes from has to be said beside it: a past award is not an offer. */
/** What an amount is, in the same words on every screen. What a funder paid others is never shown as what RSF should ask for. */
export const sizeLabel = (basis: string) => (/tax return|past (award|grant)|has given|gave\b|middle half/i.test(basis) ? "Past awards" : /no amount|unknown|not an award|one past award|^$/i.test(basis) ? "Gift size" : "They offer");
