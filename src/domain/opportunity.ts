/**
 * What could RSF do to become a strong candidate, and is it worth the effort?
 * The model suggests, researches and argues against. This file decides what survives. No I/O.
 */
import { budget, type Budget } from "./budget";
import { HISTORY, LOOK_UP, toPrice } from "./evidence";
import { forMoney, isVisit, kindOf } from "./kinds";
import type { Correction } from "./correct";
import { alike, type Review } from "./quality";
import type { Fact, Gate, Raw } from "./facts";
import { entityKey } from "./research";
import { core, datesIn } from "./settle";
import type { EventRow, Part, Signal } from "./signals";
import { priority } from "./signals";

/** What RSF would actually be asking for. Joining somebody else's event costs a tenth of running one. */
export const HOWS = { grant: "Grant", sponsor: "Sponsorship", join: "Join their event", host: "New event", milestone: "Anniversary gift", inkind: "Goods or space", staff: "Staff giving and volunteering", invite: "Invitation" } as const;
export type How = keyof typeof HOWS;
export type Route = "now" | "adapt" | "partner" | "relationship";
/** met = true today. if = true once the plan happens. unknown = nobody has said. no = this plan cannot fix it. */
export type State = "met" | "if" | "unknown" | "no";
export type Who = "rsf" | "funder" | "partner";
export type Condition = { rule: string; state: State; text: string; facts: string[]; who: Who };
export type Partner = { name: string; city: string; site: string | null; facts: Fact[]; does: string; ran: boolean; known: string | null; unread?: string; proof?: "with RSF" | "active" | "mission" };
export type Size = { text: string; max: number | null; min?: number | null; basis: string; from: string; likely?: number | null; cap?: boolean };
/** Where the thought came from. "usual" is the request anyone would make, the others start from this funder. */
export const LENSES = ["usual", "easy", "theirs", "join", "swap", "bold"] as const;
export type Lens = (typeof LENSES)[number];
export type Host = "rsf" | "partner" | "funder" | "existing";
export type Opening = { cand: string; org: string | null; funder: string; program: string; today: string; conditions: Condition[]; size: Size; day: string | null; verdict: "pitch" | "ask" | "drop"; why: string; ask: string; mission: string; warm: "direct" | "step" | "none"; repeat: boolean; habit: string; later?: number | null; person: { name: string; title: string; email?: string; url: string; /** An office, not a person, so nobody is greeted by name. */ desk?: boolean } | null };
export type Kind = "ask" | "meet" | "agree" | "price" | "plan" | "apply" | "join" | "run" | "host";
export type Step = { kind: Kind; who: Who; text: string };
export type Similar = { funder: string; to: string; amount: number; year: string; purpose: string; url: string };
export type Idea = { title: string; what: string; builds_on: string; route: Route; partners: string[]; questions: string[]; prices: string[]; words: string[]; from: string[]; how: How; hook: string; cites: string[]; lens?: Lens; host?: Host; borrow?: string[] };
/** Things that are already there and can be used. A funder's habit or good name is not one, and runs saved before this cut long ones short. */
export const onHand = (borrow: string[] = []) => borrow.filter((b) => b.length !== 60 && b.length !== 59 && !/\b(record|preference|history|priorit\w+|interest|standing|reputation|relationship|connection)\b/i.test(b)).slice(0, 3);
export type Opportunity = { /** The day it was first found, when it came back from an earlier search. */ kept?: string; /** The second reader found the wrong contact, and this is what changed. */ fixed?: Correction; id: string; title: string; what: string; builds_on: string; route: Route; partners: Partner[]; openings: Opening[]; steps: Step[]; hours: [number, number]; prices: string[]; similar: Similar[]; verdict: "pitch" | "ask" | "drop"; why: string; stop: string; points: number; parts: Part[]; how: How; hook: string; signals: Signal[]; events: EventRow | null; note: { subject: string; body: string } | null; facts: Fact[]; trail: string[]; budget?: Budget | null; lens?: Lens; host?: Host; borrow?: string[]; review?: Review; first?: { title: string; what: string; review: Review }; /** The same work offered to several funders. Each stays its own record with its own score. */ initiative?: string; /** It holds up, but others for this funder rank higher. A person may still like it best. */ aside?: boolean };

const s = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), xs = <T = Raw,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
/** Never stops in the middle of a word. The last whole sentence if there is one, or the last whole word. */
export const clip = (v: unknown, n: number) => { const t = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : ""; if (t.length <= n) return t; const cut = t.slice(0, n + 1), dot = cut.search(/[.?!](?=\s[^.?!]*$)/); return dot > n * 0.5 ? cut.slice(0, dot + 1) : cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:]+$|\s(a|an|the|and|or|of|to|for|with|in|on)$/i, ""); };
const plainer = (t: string) => t.replace(/\s*\[[^\]]*\]/g, "").replace(/\s*[—–]\s*/g, ", ").trim();

/** An idea has to grow out of something RSF already runs, and may only name groups that exist on the list it was given. */
/** "Community Foundation" could be anybody, so a plan that says it has not named a partner. */
const PLAIN = /^((the|of|for|and|community|youth|children|county|city|school|center|club|group|services?|sports?|education|arts?|health|family|santa cruz|monterey|salinas) ?)+$/;
export function propose(r: Raw, programs: string[], groups: string[], from: string, signals: Set<string> = new Set(), lenses: Record<number, Lens> = {}): Idea[] {
  return xs(r.ideas).flatMap((x): Idea[] => {
    const at = entityKey(s(x.builds_on)), builds_on = programs.find((p) => entityKey(p) === at) ?? programs.find((p) => at.length > 4 && (entityKey(p).includes(at) || at.includes(entityKey(p)))) ?? (/something new/.test(at) ? "Something new" : undefined), title = plainer(s(x.title, 80)), what = plainer(clip(x.what, 520)); if (!builds_on || title.length < 5 || what.length < 20) return [];
    const said = entityKey(`${title} ${what}`), partners = [...new Map([...groups.filter((g) => { const k = entityKey(g); return k.length > 8 && !PLAIN.test(k) && ` ${said} `.includes(` ${k} `); }), ...xs<string>(x.with).map((y) => groups.find((g) => entityKey(g) === entityKey(s(y)))).filter((g): g is string => !!g && !PLAIN.test(entityKey(g)))].map((g) => [entityKey(g), g])).values()].slice(0, 2), want = (["now", "adapt", "partner", "relationship"] as const).find((y) => y === x.route) ?? "adapt";
    // "With a partner" and no real partner to name is not a plan yet, so it stands or falls on what RSF can do alone.
    return [{ title, what, builds_on, ...(lenses[Number(x.n)] ? { lens: lenses[Number(x.n)] } : {}), ...((["rsf", "partner", "funder", "existing"] as const).includes(x.host as Host) ? { host: x.host as Host } : {}), ...(xs<string>(x.borrow).length ? { borrow: xs<string>(x.borrow).map((y) => plainer(s(y, 140))).filter(Boolean).slice(0, 4) } : {}), route: want === "partner" && !partners.length ? "adapt" : partners.length && want !== "relationship" ? "partner" : want, partners, questions: xs<string>(x.questions).map((y) => s(y, 200)).filter((y) => y.length > 10).slice(0, 3), prices: toPrice(xs<string>(x.prices).map((y) => plainer(s(y, 70))).filter(Boolean).slice(0, 5)), words: xs<string>(x.words).map((y) => s(y, 24).toLowerCase()).filter((y) => /^[a-z][a-z -]{3,}$/.test(y)).slice(0, 5), from: [from],
      how: isVisit(String(x.how), `${title} ${what}`, String(x.route)) ? "invite" : (Object.keys(HOWS) as How[]).find((y) => y === x.how) ?? "grant", ...((c) => ({ cites: c, hook: c.length ? plainer(clip(x.hook, 300)) : "" }))(xs<string>(x.signals).map(String).filter((y) => signals.has(y))) }];
  }).filter((i, at, all) => i.how !== "invite" || all.findIndex((y) => y.how === "invite") === at).slice(0, 5);
}
/** An idea that names one funder's own program, place or people is for that funder. Offering it to another makes no sense. */
export function tied(i: Pick<Idea, "title" | "what" | "how" | "route" | "cites">, names: string[]): boolean {
  const said = ` ${entityKey(`${i.title} ${i.what}`)} `; return ("lens" in i && !!i.lens && i.lens !== "usual") || i.route === "relationship" || i.cites.length > 0 || !["grant", "sponsor"].includes(i.how) || names.some((n, at) => { const k = entityKey(n), w = k.split(" "); return k.length > 4 && !PLAIN.test(k) && (said.includes(` ${k} `) || (at === 0 && w[0].length > 5 && !PLAIN.test(w[0]) && said.includes(` ${w[0]} `) && w.length > 1)); });
}
/** The same activity suggested for two funders is one piece of work with two ways to pay for it. */
export function merge(ideas: Idea[], groups: unknown): Idea[] {
  const used = new Set<number>(), out: Idea[] = [];
  for (const g of xs<unknown>(groups)) {
    const at = [...new Set(xs<unknown>((g as Raw)?.same ?? g).map(Number))].filter((n) => ideas[n - 1] && !used.has(n)), first = ideas[at[0] - 1]; if (!first) continue;
    const mine = at.filter((n) => ideas[n - 1].builds_on === first.builds_on && ideas[n - 1].how === first.how && !ideas[n - 1].cites.length === !first.cites.length && !(first.cites.length && n !== at[0])); mine.forEach((n) => used.add(n)); const all = mine.map((n) => ideas[n - 1]), uniq = <T,>(v: T[]) => [...new Set(v)], partners = uniq(all.flatMap((x) => x.partners)).slice(0, 3);
    out.push({ ...first, route: partners.length ? "partner" : first.route, partners, questions: uniq(all.flatMap((x) => x.questions)).slice(0, 5), prices: uniq(all.flatMap((x) => x.prices)).slice(0, 6), words: uniq(all.flatMap((x) => x.words)).slice(0, 7), from: uniq(all.flatMap((x) => x.from)) });
  }
  return [...out, ...ideas.filter((_, i) => !used.has(i + 1))];
}

/**
 * One plan, one funder, one record. Two funders can share an idea and nothing else: not a contact, a gift size, a date or a score.
 * What they share is only a name, so the app can show that several doors lead to the same work.
 */
export function routed(all: Opportunity[], today: string, names: string[] = []): Opportunity[] {
  const plain = (o: Opportunity) => o.lens === "usual" && o.how === "grant" && !o.partners.length;
  const one = all.flatMap((o) => (o.openings.length < 2 ? [o] : o.openings.map((x, i) => finishOne({ ...o, /* A reason to call was found at the first funder and means nothing at the next. */ ...(i ? { hook: "", signals: [] } : {}), id: `${o.id}-${entityKey(x.funder).replace(/\W+/g, "").slice(0, 10)}`, initiative: o.title, openings: [x] }, today))));
  const named = one.map((o) => (plain(o) && o.verdict !== "drop" ? { ...o, initiative: `Support for ${o.builds_on.replace(/^RSF /, "")}` } : o)), n = new Map<string, number>(); for (const o of named) if (o.initiative && o.verdict !== "drop") n.set(o.initiative, (n.get(o.initiative) ?? 0) + 1);
  return named.map((o) => renamed(o, names)).map((o) => { if (!o.initiative || (n.get(o.initiative) ?? 0) > 1) return o; const { initiative: _, ...rest } = o; return rest; });
}
const COMMON_NAME = /^(the|of|for|and|to|inc|llc|foundation|foundations|fund|community|family|charitable|benevolent|trust|club|company|corporation|county|city|hospital|health|national|american|america|youth|football|california|santa|cruz|monterey|peninsula|salinas|watsonville|san|francisco|jose|silicon|valley|bay|area|coast|central|big|sur)$/i;
/** People shorten names: "the Harbor Foundation" can be the Port Haven Harbor Foundation. A shared plan must name the funder it is now for, not the one it was first written for. One word of a longer name is not enough: it may be a place or a sport. */
export function forFunder(text: string, funder: string, names: string[]): string {
  const safe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), split = (n: string) => n.split(/\s+/).filter(Boolean), mine = new Set(split(funder.toLowerCase())); let out = text;
  for (const n of names) { if (n === funder) continue; const w = split(n.replace(/,? (Inc|LLC)\.?$/i, "")), own = w.filter((x) => x.length > 3 && !COMMON_NAME.test(x) && !mine.has(x.toLowerCase())), any = w.map(safe).join("|"), core = [w.map(safe).join(" "), ...own.map(safe)].join("|"); if (funder.includes(w.join(" "))) continue;
    out = out.replace(new RegExp(`(?:\\b[Tt]he )?(?<![\\w-])(?:(?:${any}) )*(?:${core})(?:(?: |-)(?:${any}))*(?![\\w-])`, "g"), (hit) => (w.length === 1 || split(hit.replace(/^the /i, "")).length > 1 ? funder : hit)); }
  return out;
}
/** Only for a plan several funders share. One that names another funder as a partner means it. */
export const renamed = (o: Opportunity, names: string[]): Opportunity => { if (!o.initiative || o.openings.length !== 1) return o; const me = o.openings[0].funder, rest = names.filter((n) => !o.partners.some((p) => p.name === n) && entityKey(o.builds_on) !== entityKey(n)), t = (x: string) => forFunder(x, me, rest); return { ...o, title: t(o.title), what: t(o.what), trail: o.trail.map(t), openings: o.openings.map((x) => ({ ...x, ask: t(x.ask) })), steps: o.steps.map((s) => ({ ...s, text: t(s.text) })) }; };
export type Portfolio = { name: string; cost: number | null; routes: { id: string; funder: string; program: string; size: string; day: string | null; points: number }[] };
/** Every door to the same piece of work, side by side. Nothing is added up: two funders cannot pay for the same cost. */
export function portfolios(live: Opportunity[]): Portfolio[] {
  const by = new Map<string, Opportunity[]>(); for (const o of live) if (o.initiative) by.set(o.initiative, [...(by.get(o.initiative) ?? []), o]);
  return [...by].filter(([, v]) => v.length > 1).map(([name, v]) => ({ name, cost: Math.max(0, ...v.map((o) => o.budget?.total ?? 0)) || null, routes: v.sort((a, b) => b.points - a.points).map((o) => { const x = o.openings.find((y) => y.verdict !== "drop")!; return { id: o.id, funder: x.funder, program: x.program, size: x.size.text, day: x.day, points: o.points }; }) }));
}

/** Rules a new plan can never change: where RSF is, and doors that only open from the inside. */
export const fixed = (g: Gate) => g.state === "fail" && g.how !== "invited" && /\b(based|located|headquarter|office|home county|same rule as|gives money to outside)\b/i.test(`${g.rule} ${g.reason}`);
/**
 * One plan against one funder's rules. A claim needs a citation. What RSF does not do yet, or what rests on a partner
 * who has not been asked, can never read as already true.
 */
export function weigh(r: Raw, ids: { funder: Set<string>; mine: Set<string>; partner: Set<string> }, gates: Gate[], partnered: boolean): Condition[] {
  const has = (x: string) => ids.funder.has(x) || ids.mine.has(x) || ids.partner.has(x);
  const out = xs(r.conditions).flatMap((c): Condition[] => {
    const rule = plainer(s(c.rule, 160)), facts = xs<string>(c.facts).map(String).filter(has), text = plainer(clip(c.text, 320)); if (rule.length < 4 || !text) return [];
    let state = (["met", "if", "unknown", "no"] as const).find((x) => x === c.state) ?? "unknown"; const who = (["rsf", "funder", "partner"] as const).find((x) => x === c.who) ?? "funder";
    if (state !== "unknown" && !facts.length) state = "unknown";
    if (state === "met" && (facts.some((x) => ids.partner.has(x)) || who === "partner")) state = "if";
    // "Met" means RSF's own facts show it. The funder's rule alone only says what is being asked.
    if (state === "met" && !facts.some((x) => ids.mine.has(x))) state = "if";
    // Only RSF's own files can say whether it had a grant there before. A page that does not mention it is no answer.
    if (state !== "no" && HISTORY.test(rule) && !facts.some((x) => ids.mine.has(x))) return [{ rule, state: "unknown", text: "Nobody has checked whether RSF was paid or turned down here before.", facts, who: "rsf" }];
    if (state !== "no" && NOTHING.test(text) && !CHORE.test(rule)) state = "unknown";
    // Sending the letter and minding the date are jobs on the list, not doubts about whether RSF fits.
    if (state === "unknown" && CHORE.test(rule)) state = "if";
    return [{ rule, state, text, facts, who: who === "partner" && !partnered ? "rsf" : who }];
  }).slice(0, 7);
  // What the engine already proved wrong stays wrong, whatever the plan says about it.
  for (const g of gates.filter(fixed)) if (!out.some((c) => c.state === "no")) out.unshift({ rule: g.rule, state: "no", text: g.reason, facts: g.facts, who: "funder" });
  // An open rule nobody mentioned is still open.
  for (const g of gates.filter((x) => x.state !== "pass" && !fixed(x))) if (!out.some((c) => c.facts.some((f) => g.facts.includes(f)) || near(c.rule, g.rule))) out.push({ rule: g.rule, state: "unknown", text: g.reason, facts: g.facts, who: g.how === "invited" ? "funder" : /^RSF\b/.test(g.rule) ? "rsf" : "funder" });
  return out;
}
const NOTHING = /\b(no fact (says|shows|states)|nothing (on file |here )?(says|shows|states)|not stated|no record)\b/i;
const CHORE = /how to ask|letter first|pre-?application|deadline|when to apply|application (window|timing|date)|open dates|complete submission|submit|proposal (format|with)|register for|conversation with|commitment/i;
const near = (a: string, b: string) => { const w = (t: string) => new Set(entityKey(t).split(" ").filter((x) => x.length > 3)), x = w(a), y = w(b), n = [...x].filter((k) => y.has(k)).length; return n > 0 && n / Math.min(x.size, y.size) >= 0.5; };

/** Hours come from this table and the steps, never from the model. They are our estimate and are always shown as one. */
export const HOURS: Record<Kind, [number, number]> = { ask: [0.5, 1], meet: [1, 3], agree: [2, 5], price: [1, 2], plan: [3, 6], apply: [6, 14], join: [8, 16], run: [10, 24], host: [70, 140] };
export const total = (steps: Step[]): [number, number] => { const t = steps.reduce(([a, b], x) => [a + HOURS[x.kind][0], b + HOURS[x.kind][1]], [0, 0]); return [Math.max(1, Math.round(t[0])), Math.max(1, Math.round(t[1]))]; };
/** The cheapest question that could end it comes first, then partners, then prices, then writing. */
export function sequence(o: { openings: Opening[]; partners: Partner[]; prices: string[]; how?: How; route?: Route; host?: Host }): Step[] {
  const live = o.openings.filter((x) => x.verdict !== "drop"), out: Step[] = [];
  for (const x of live.filter((y) => y.verdict === "ask").slice(0, 3)) out.push({ kind: "ask", who: "funder", text: x.ask.replace(/[.\s]*$/, x.ask.trim().endsWith("?") ? "" : ".") });
  for (const p of o.partners.slice(0, 2)) out.push({ kind: "agree", who: "partner", text: `Ask ${p.name} whether they would run it with RSF. Nobody has asked them yet.` });
  if (live.some((x) => x.conditions.some((c) => c.state === "unknown" && c.who === "rsf" && HISTORY.test(c.rule)))) out.push({ kind: "ask", who: "rsf", text: LOOK_UP });
  const buy = toPrice(o.prices), visit = o.how === "invite";
  if (buy.length && !visit) out.push({ kind: "price", who: "rsf", text: `Get prices for ${listed(buy.slice(0, 4).map((x) => x.replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase())))}.` });
  if (live.length && !visit) out.push({ kind: "plan", who: "rsf", text: "Write one page: who it serves, where, when, and what it costs." });
  for (const x of [...live].sort((a, b) => (a.day ?? "9").localeCompare(b.day ?? "9")).slice(0, 3)) out.push({ kind: o.how && o.how !== "grant" ? "meet" : "apply", who: "rsf", text: `Send ${visit ? "the invitation" : "it"} to ${x.person && !x.person.desk ? `${x.person.name}, ${x.person.title}, at ` : x.person?.url ? `${x.person.name} at ` : ""}${x.funder}${x.day && (o.how ?? "grant") === "grant" ? ` by ${new Date(x.day + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}` : ""}.` });
  if (live.length && visit) out.push({ kind: "meet", who: "rsf", text: "Have one person meet them on the day, show them round and thank them after." }); else if (live.length && o.how === "join") out.push({ kind: "join", who: "rsf", text: "Bring players and a table to their event." }); else if (live.length && o.how === "inkind") out.push({ kind: "ask", who: "rsf", text: "Collect it, thank them and show them what it was used for." }); else if (live.length && (o.host === "funder" || o.host === "existing")) out.push({ kind: "join", who: "rsf", text: o.host === "funder" ? "Bring players, families and coaches to their place on the day." : "Take part in the event that is already planned." }); else if (live.length && o.how === "host" && o.host !== "partner") out.push({ kind: "host", who: "rsf", text: "Run the event: venue, insurance, sign-ups, volunteers and the day itself." }); else if (live.length && o.route && ["adapt", "partner"].includes(o.route)) out.push({ kind: "run", who: "rsf", text: "Set up and run the new part of the program." });
  return out;
}
const listed = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`);

/** A question for one funder must not be addressed to another one on the list. If it is, it becomes the plain question for the right one. */
export function aim(ask: string, funder: string, names: string[]): string {
  const to = ask.match(/^(?:ask|call|email|write(?: to)?|check with|confirm with)\s+(.{0,140})/i)?.[1].toLowerCase(), me = funder.toLowerCase(); if (!to || ask.toLowerCase().includes(me)) return ask;
  return names.some((n) => { const x = n.toLowerCase(); return x.length > 8 && !me.includes(x) && to.replace(/^the /, "").startsWith(x.replace(/^the /, "")); }) ? `Ask ${funder} how it takes requests like this one.` : ask;
}
/** The same check for results that were saved before it existed. */
export const aimed = (opps: Opportunity[], names: string[]): Opportunity[] => opps.map((y) => { const o = renamed(y, names); const now = o.openings.map((x) => ({ ...x, ask: aim(x.ask, x.funder, names) })), swap = new Map(o.openings.flatMap((x, i) => (x.ask !== now[i].ask ? [[x.ask, now[i].ask] as const] : []))); return swap.size ? { ...o, openings: now, steps: o.steps.map((s) => ({ ...s, text: swap.get(s.text) ?? s.text })) } : o; });

/** What one opening comes to: a rule it cannot meet ends it, an unanswered one makes it a question, and small money for a lot of work is a no. */
export function verdict(c: Condition[], size: Size, funder: string, fresh: boolean, r: Raw = {}, goods = false): Pick<Opening, "verdict" | "why" | "ask"> {
  const no = c.find((x) => x.state === "no"), open = [...c.filter((x) => x.state === "unknown"), ...c.filter((x) => x.state === "if")], first = open.find((x) => x.who === "funder" && core(x.rule)) ?? open.find((x) => x.who === "funder") ?? open[0];
  if (no) return { verdict: "drop", why: no.text, ask: "" };
  if (!c.length) return { verdict: "drop", why: "Nothing on file shows this funder would pay for it.", ask: "" };
  if (!goods && size.max !== null && size.max < (fresh ? 3000 : 1000)) return { verdict: "drop", why: `At most ${size.text.replace(/^Up to /, "")}, which is too little for ${fresh ? "starting something new" : "the work of asking"}.`, ask: "" };
  // A funder is never asked what RSF can look up at home.
  const said = plainer(clip(r.ask, 360)), q = /\bwhether RSF (has|had|ever|already|received|previously)\b/i.test(said) ? `Ask ${funder} whether this plan fits what they pay for now.` : said;
  if (first) return { verdict: "ask", why: first.text, ask: q.length > 15 && /^(ask|call|email|write|check|confirm)\b/i.test(q) ? q : `Ask ${first.who === "funder" ? funder : "RSF's staff"}: ${first.rule.replace(/[.?\s]*$/, "")}?` };
  return { verdict: "pitch", why: "Every rule on file is met today.", ask: "" };
}
/** Gifts already made nearby for the same kind of work, from tax returns. This is what the money really looks like. */
export function similar(all: (Similar & { here: boolean })[], words: string[]): Similar[] {
  const w = words.filter((x) => !/^(youth|sports?|kids|children|program|training|school|community|education|students?|girls|boys|general|support)$/.test(x)); if (!w.length) return [];
  const re = new RegExp(`\\b(${w.map((x) => x.replace(/[-\s]+/g, "[- ]?")).join("|")})`, "i"), seen = new Set<string>();
  return all.filter((x) => x.here && re.test(`${x.to} ${x.purpose}`) && x.amount >= 500).sort((a, b) => b.year.localeCompare(a.year) || b.amount - a.amount).filter((x) => { const k = entityKey(x.funder) + entityKey(x.to); return !seen.has(k) && !!seen.add(k); }).slice(0, 5).map(({ funder, to, amount, year, purpose, url }) => ({ funder, to, amount, year, purpose, url }));
}
/** One line about all of it. A partner nobody has asked is never called a partner. */
const GOODS: Partial<Record<How, string>> = { inkind: "Goods or space, not money", staff: "Depends on who takes part", join: "Depends on the event", invite: "No money asked for" };
/** How often a text says he or she. */
export const guessed = (t: string) => (t.match(/\b(he|she|him|her|his|hers|himself|herself)\b/gi) ?? []).length;
/** The same names and numbers, about the same length. */
export const keeps = (a: string, b: string) => { const bits = (t: string) => (t.match(/\d[\d,.]*\d|\d|\b[A-Z][\w’'-]+/g) ?? []).map((w) => w.toLowerCase()).filter((w) => !/^(he|she|his|her|they|their|the|if)$/.test(w)), y = new Set(bits(b)); return b.length > a.length * 0.7 && b.length < a.length * 1.4 && bits(a).every((w) => y.has(w)); };
/** A shorter telling of the same plan: every name and number in it was already there, and most of it is left. */
export const trims = (a: string, b: string) => { const bits = (t: string) => (t.match(/\d[\d,.]*\d|\d|(?<=[a-z,;] )[A-Z][\w’'-]+/g) ?? []).map((w) => w.toLowerCase()), low = a.toLowerCase(); return b.length > a.length * 0.45 && b.length < a.length * 1.15 && bits(b).every((w) => low.includes(w)); };
const FLOOR = "Big enough for this grant", southOnly = (cs: Condition[]) => cs.some((c) => /monterey/i.test(c.rule) && !/santa cruz/i.test(c.rule) && core(c.rule));
/** Something is only "coming up" when a page gave a day that is still ahead. That an event exists says nothing about when. */
export const coming = (signals: Signal[], today: string) => signals.flatMap((g) => datesIn(`${g.quote} ${g.text}`, today).filter((d) => d.sure && !d.whole && d.day > today).map((d) => d.day)).sort()[0] ?? null;
export function finishOne(o: Omit<Opportunity, "steps" | "hours" | "verdict" | "why" | "stop" | "points" | "parts">, today: string): Opportunity {
  const dead = o.partners.length > 0 && (!o.host || o.host === "partner") && o.partners.every((p) => !p.ran && p.proof !== "mission"), openings = o.openings.map((x) => (GOODS[o.how] ? { ...x, later: x.later ?? x.size.likely ?? null, ...(x.size.cap ? {} : { size: { text: GOODS[o.how]!, max: null, basis: "", from: "unknown" as const } }) } : { ...x })).map((x) => (dead && x.verdict !== "drop" ? { ...x, verdict: "drop" as const, why: `It needs ${o.partners.map((p) => p.name).join(" or ")}, and nothing the app could read shows them running anything like it.` } : x));
  // A grant with a floor needs a plan that costs at least that much. Saying so beats finding out on the form.
  if (forMoney(o.how)) for (const x of openings) { const b = budget(o, southOnly(x.conditions) ? "Monterey" : ""); x.conditions = x.conditions.filter((c) => c.rule !== FLOOR); if (b && x.size.min && b.total < x.size.min) x.conditions.push({ rule: FLOOR, state: "unknown", text: `The starting budget is about $${b.total.toLocaleString("en-US")}, and this grant starts at $${x.size.min.toLocaleString("en-US")}. It needs a bigger plan, such as a full year, or a smaller program.`, facts: [], who: "rsf" }); }
  const live = openings.filter((x) => x.verdict !== "drop"), steps = sequence({ ...o, openings }), hours = total(steps), quick = ["join", "staff", "inkind", "invite"].includes(o.how), when = coming(o.signals, today), best = live.find((x) => x.verdict === "ask") ?? live[0], cost = budget(o, live.filter((x) => southOnly(x.conditions)).length ? "Monterey" : ""), top = Math.max(0, ...live.map((x) => x.size.max ?? 0));
  // An event has to beat what groups nearby really kept from one. Everything else has to beat the hours.
  const small = o.events?.small, kept = small?.kept ?? o.events?.kept ?? 0, poor = o.how === "host" && o.events && kept / hours[1] < 150 ? `${small ? "Small groups" : "Groups"} nearby kept about $${kept.toLocaleString("en-US")} from ${/^[aeiou]/i.test(o.events.type) ? "an" : "a"} ${o.events.type.toLowerCase()}, for roughly ${hours[1]} hours of RSF's time.` : "", thin = !poor && forMoney(o.how) && live.length > 0 && live.every((x) => x.size.max !== null) && live.reduce((a, x) => a + x.size.max!, 0) / hours[1] < 100 ? `About ${hours[1]} hours of work for $${top.toLocaleString("en-US")} at most.` : "";
  const verdict = !live.length || poor || thin ? "drop" : live.every((x) => x.verdict === "pitch") && !o.partners.length ? "pitch" : "ask", c = live.flatMap((x) => x.conditions), rank = ["Strong", "Partial", "Unknown", "Weak"], first = <T,>(f: (x: Opening) => T) => live.map(f);
  const likely = Math.max(0, ...live.map((x) => Math.max(x.size.likely ?? x.size.max ?? 0, x.size.min ?? 0))), p = priority({ kind: kindOf(o.how), later: Math.max(0, ...live.map((x) => x.later ?? 0)) || null, likely: likely || null, quick, max: top || null, funders: live.length, mission: first((x) => x.mission).sort((a, b) => rank.indexOf(a) - rank.indexOf(b))[0], hours: hours[1], unasked: o.partners.length, fresh: ["adapt", "partner"].includes(o.route), event: o.how === "host", warm: first((x) => x.warm).includes("direct") ? "direct" : first((x) => x.warm).includes("step") ? "step" : "none", named: live.some((x) => x.person), reach: live.some((x) => x.person?.email), own: o.similar.some((g) => live.some((x) => x.funder === g.funder)), proven: o.partners.filter((y) => y.ran).length, day: [...first((x) => x.day), when].filter((d): d is string => !!d && d >= today).sort()[0] ?? null, signal: when || o.signals.some((y) => y.kind === "milestone" || (y.kind === "change" && !!y.when && Date.parse(today) - Date.parse(y.when) < 270 * 864e5)) ? "dated" : o.signals.length ? "soft" : null, unknown: c.filter((x) => x.state === "unknown").length, conditions: c.length, precedents: o.similar.length + (o.events ? 1 : 0), repeat: live.some((x) => x.repeat) }, today);
  return { ...o, budget: cost, openings, steps, hours, verdict, why: poor || thin || (verdict === "drop" ? openings[0]?.why ?? "No funder fits it." : best.why), stop: verdict === "ask" ? best.why : "", points: verdict === "drop" ? 0 : p.total, parts: p.parts };
}
/** How much each idea stands out can only be seen with the whole list in front of you. */
export function spread(live: Opportunity[]): Opportunity[] {
  for (const o of live) { const t = live.filter((y) => y !== o && alike(o, y) && !(o.initiative && o.initiative === y.initiative)).length, p = o.parts.find((y) => y.key === "fresh"); if (!p) continue; p.value = Math.max(0, 100 - t * 22); p.why = t ? `${t} more like it on the list` : "Nothing else like it on the list"; o.points = Math.round(o.parts.reduce((a, y) => a + y.value * y.weight, 0) / 100); }
  return live.sort((a, b) => b.points - a.points);
}
/** Why this one and not the next best for the same funder, from the same seven numbers. */
export function beats(o: Opportunity, all: Opportunity[]): string {
  const at = new Set(o.openings.filter((x) => x.verdict !== "drop").map((x) => x.cand)), next = all.filter((x) => x !== o && x.id !== o.id && x.openings.some((y) => at.has(y.cand))).sort((a, b) => b.points - a.points)[0]; if (!next) return "";
  if (next.verdict === "drop") return `“${next.title}” was looked at too and dropped: ${next.why}`; if (next.points > o.points) return `“${next.title}” scores higher for them (${next.points}).`;
  const gap = o.parts.map((p) => ({ p, d: (p.value - (next.parts.find((q) => q.key === p.key)?.value ?? 0)) * p.weight })).sort((a, b) => b.d - a.d)[0]; return `Ahead of “${next.title}” (${next.points})${gap && gap.d > 0 ? `, mostly on “${gap.p.label.toLowerCase()}”: ${gap.p.why.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}` : ""}.`;
}
