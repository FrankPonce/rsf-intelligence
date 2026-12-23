/** Who a page is really about, which program a rule belongs to, and what a date is a date for. No I/O. */
import type { Fact, Gate } from "./facts";
import { entityKey } from "./research";

const ORG = /\b(foundation|fund|trust|inc|llc|clinics?|hospital|school|college|university|academy|club|league|center|centre|association|society|council|alliance|company|corp\w*|bank|church|ministr\w*|coalition|institute|museum|festival|theatre|theater|partners|services|network|project|program|team|scholars|district|county|city|rotary|ymca|ywca|initiative)\b/i;
/** Words for a part of an organization. "Director, Scholarships" is a desk and not another employer. */
const DESK = /program|impact|strateg|communicat|scholarship|philanthrop|grant|giving|communit|external|affairs|marketing|operation|development|sustainab|relation|excellence|finance|human|people|public|social|government|education|event|partnership|engagement|sales|region|donor|advanc|policy|legal|counsel|product|technolog|director|manager|officer|president|chair|founder|trustee|secretary|treasurer|head|lead|coordinator|race|elite/i;
const share = (a: string, b: string) => { const w = (t: string) => entityKey(t).split(" ").filter((x) => x.length > 2 && !/^(the|and|for|foundation|fund|trust|company|community)$/.test(x)), y = new Set(w(b)); return w(a).some((x) => y.has(x)); };
/** A company's page often quotes a customer. Somebody whose own title names another employer does not work there. */
export function worksFor(title: string, org: string): boolean {
  if (/\b(board|trustee)\b/i.test(title)) return true;
  return !title.split(/,|\bat\b|\bof\b(?: the)?/i).slice(1).map((x) => x.trim()).some((x) => /^\p{Lu}/u.test(x) && x.split(/\s+/).length > 1 && !share(x, org) && (ORG.test(x) ? !/^(center|centre|program|project) (for|of)\b/i.test(x) && !DESK.test(x.replace(ORG, "")) : !DESK.test(x)));
}
/** A person's name and nothing that says it is a group. */
export const personal = (who: string) => /^\p{Lu}[\p{L}'’.-]+(?: \p{Lu}[\p{L}'’.-]*){1,3}$/u.test(who.trim()) && !ORG.test(who) && !/\b(girls|boys|kids|youth|youngsters|friends|star|game|games|football|basketball|baseball|soccer|softball|volleyball|track|tournament|sessions?|clinic|classic|showcase|camp|championship|cup|night|field|stadium|gym|january|february|march|april|june|july|august|september|october|november|december)\b/i.test(who);
const NAME = "\\p{Lu}[\\p{L}'’-]+(?: \\p{Lu}[\\p{L}'’.-]+){1,2}", SCHOOL = "(?:HS|High School|Middle School|Elementary)";
const ONE = [new RegExp(`scholarships?\\b[^.]{0,40}?\\b(?:for|to) (${NAME})`, "gu"), new RegExp(`(${NAME}),? (?:of|from|at) [^.,]{2,40}\\b${SCHOOL}\\b`, "gu"), new RegExp(`(${NAME}), an? [^.,]{0,40}\\b(?:student|senior|junior|sophomore|freshman|graduate|alumna|alumnus)\\b`, "gu")];
/** True when a sentence picks out one pupil by name. Those never go into a message, an export or a prompt for one. */
export const namesPupil = (t: string) => /\b(MVP|freshman|sophomore)\b/.test(t) || ONE.some((r) => [...t.matchAll(r)].some((m) => personal(m[1])));
const pupil = (f: Fact) => f.kind === "award" && ((!!f.data.who && personal(f.data.who) && /scholar|attend|alumn|student|graduat|\bHS\b|high school/i.test(f.text)) || namesPupil(f.text));

/** "Information will be available in February" is not an opening date. */
const NEWS = /\b(information|details|dates?|guidelines|updates?)\b[^.]{0,60}\b(available|announced|posted|shared|released)\b|\b(will be announced|check back)\b/i;
export const edgeOf = (g: Gate, facts: Fact[]): Gate["edge"] => (g.edge === "opens" && NEWS.test(`${g.rule} ${facts.filter((f) => g.facts.includes(f.id)).map((f) => f.quote || f.text).join(" ")}`) ? "news" : g.edge);
/** Takes out what should never have been kept: people who work somewhere else, single pupils, and dates that only promise news. */
export function sound(name: string, facts: Fact[], gates: Gate[]): { facts: Fact[]; gates: Gate[] } {
  const keep = homed(facts).filter((f) => !pupil(f) && !(f.kind === "contact" && f.from === "page" && !worksFor(f.data.title ?? "", name))), gone = new Set(facts.filter((f) => !keep.includes(f)).map((f) => f.id));
  return { facts: keep, gates: gates.map((g) => remembered({ ...g, edge: edgeOf(g, facts), facts: g.facts.filter((x) => !gone.has(x)) })) };
}
/** Whether RSF was paid, turned down or still owes a report is in RSF's own files. That no page mentions it proves nothing. */
export const HISTORY = /\b(one|1|single)\b[^.]{0,50}\b(per|a|each|every|annual\w*)\b[^.]{0,30}\b(organi[sz]ation|year|cycle|annual\w*)|\bwait(ing)? (period|time)|\bprior (grant|denial|award|funding)|\bprevious(ly)?[^.]{0,20}\b(grant|fund|award|denied|declin)|\bpast grant(ee)?s?\b|\bafter (being )?(funding|funded|a denial|denial)|\bcurrent grantees?\b|\bconsecutive\b|\bonce (a|per|every|each)\b|\b(final|grant) reports? (due|filed|submitted|on file)/i;
export const LOOK_UP = "Look in RSF's own files for an earlier grant, a no or an open report.";
const remembered = (g: Gate): Gate => (g.state === "pass" && g.how !== "date" && HISTORY.test(g.rule) ? { ...g, how: "step", step: LOOK_UP } : g);

/** "Foundation" stays in: a Player Foundation Grant and a Player Matching Grant are two programs. */
const bare = (p: string) => p.toLowerCase().replace(/[^\p{L}\d]+/gu, " ").replace(/\b(grants?|programs?|funds?|the|applications?|cycle)\b/g, "").replace(/\s+/g, " ").trim();
/** Two names for one program: "Impact Grants" and "Impact Grant Program". */
export const sameProgram = (a: string, b: string) => { const x = bare(a), y = bare(b); return !x || !y || x === y || (Math.min(x.length, y.length) > 3 && (` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `))); };
const OFFERS = ["rule", "apply", "amount", "deadline"], COMMON = /^(index|home|faqs?|apply|applying|how-to-apply|about.*|contact.*|news.*|blog.*|resources?|(our-)?staff(-(list|directory|members|and-board))?|board.*|scope.*|types?-of.*|application.*|for-.*|our-.*|.*(guidelines|eligibility|requirements|apply|overview|information|process|deadlines?|calendar|questions|opportunities|programs)(-.*)?|grants?|grantmaking|funding|giving|community|nonprofits?)$/i;
/** A funder often gives each program its own page, and the page does not repeat the name in every line. A rule read there belongs to that program and to no other. */
export function homed(facts: Fact[]): Fact[] {
  const at = (f: Fact) => { try { const u = new URL(f.url), p = u.pathname.replace(/\/+$/, "").split("/"), slug = decodeURIComponent(p.pop() ?? "").replace(/\.\w{3,4}$/, ""); return { page: u.host + u.pathname, dir: u.host + p.join("/"), slug, deep: p.length > 1 }; } catch { return null; } };
  const own = new Map<string, Set<string>>(), dirs = new Set<string>(), tight = (t: string) => bare(t.replace(/[-_]+/g, " ").replace(/grants?/gi, " ")).replace(/\s/g, "");
  for (const f of facts) { const a = at(f); if (!a || !f.data.program || !OFFERS.includes(f.kind)) continue; own.set(a.page, (own.get(a.page) ?? new Set()).add(f.data.program)); if (a.deep && tight(a.slug).length > 3 && tight(a.slug) === tight(f.data.program)) dirs.add(a.dir); }
  return facts.map((f) => { if (f.data.program || f.from !== "page" || !OFFERS.includes(f.kind)) return f; const a = at(f); if (!a) return f; const on = [...(own.get(a.page) ?? [])], slug = a.slug.replace(/[-_]+/g, " ").trim();
    // Its neighbours are program pages, so this is one too, unless its name says it is about all of them.
    if (dirs.has(a.dir) && !COMMON.test(a.slug) && slug.length > 3) return { ...f, data: { ...f.data, program: on.find((p) => tight(p) === tight(slug)) ?? slug.replace(/\b\w/g, (c) => c.toUpperCase()) } }; return f; });
}
/** The programs a rule was read from. None means it holds for the whole funder. A name on a staff page says nothing about which program. */
export const programsOf = (ids: string[], facts: Fact[]) => { const all = facts.filter((f) => ids.includes(f.id)), offers = all.filter((f) => OFFERS.includes(f.kind)), xs = offers.length ? offers : all; return xs.some((f) => !f.data.program) ? [] : [...new Set(xs.map((f) => f.data.program!))]; };
const SIDE = /scholar|sponsor|nominat|volunteer|employee|race entry|registration|raffle/i;
/** A rule from another program is somebody else's rule. With no program chosen, only side programs are left out. */
export const applies = (ids: string[], facts: Fact[], program: string) => { const own = programsOf(ids, facts); return !own.length || (program ? own.some((p) => sameProgram(p, program)) : !own.every((p) => SIDE.test(p))); };
/** The date to work toward. A deadline counts only for the program being asked, and only when money is asked for. */
export function dayFor(gates: Gate[], facts: Fact[], program: string, today: string, money: boolean): string | null {
  return money ? gates.filter((g) => g.day && g.day >= today && g.edge === "closes" && !g.whole && !SIDE.test(program ? "" : g.rule) && applies(g.facts, facts, program)).map((g) => g.day!).sort()[0] ?? null : null;
}
/** The limit written into the very rules a plan was tested on. It beats any guess, and it holds for every kind of plan. */
export function capOf(cited: string[], facts: Fact[]): { max: number; min: number | null; basis: string } | null {
  const xs = facts.filter((f) => f.kind === "amount" && cited.includes(f.id) && f.data.max && ["program_cap", "range", "award"].includes(f.data.amount!)).sort((a, b) => a.data.max! - b.data.max!)[0];
  return xs ? { max: xs.data.max!, min: xs.data.min ?? null, basis: `${xs.data.program ? `${xs.data.program}. ` : ""}${xs.text}` } : null;
}
/** Things to buy. A grant, a sponsor or somebody's goodwill is where help comes from, so nobody can quote a price for it. */
export const toPrice = (xs: string[]) => xs.filter((x) => !/\b(grants?|grant program|funding|sponsorships?|donations?|donors?|promotion|publicity|marketing by|matching gifts?|in-?kind|permission|approval|introductions?|volunteers?)\b/i.test(x));
