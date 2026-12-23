/** Turns "not sure yet" into an answer, a date or a step, and only when the evidence on file says so. No I/O. */
import type { Fact, Gate, Raw } from "./facts";
import { edgeOf } from "./evidence";
import { laneFor } from "./rules";

const MONTH = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"], WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], NTH = ["first", "second", "third", "fourth"];
const M = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?", iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, mon = (x: string) => MONTH.findIndex((m) => m.startsWith(x.toLowerCase().slice(0, 3)));
const nth = new RegExp(`\\b(first|second|third|fourth|last) (sunday|monday|tuesday|wednesday|thursday|friday|saturday) (?:in|of) ((?:${M}(?:, | and |, and | or )?)+)`, "gi");
/** The next time each date in a sentence comes round. "sure" is false when the page gave no year or an old one. */
export function datesIn(text: string, today: string): { day: string; sure: boolean; whole?: boolean }[] {
  const out: { day: string; sure: boolean; whole?: boolean }[] = [], y0 = Number(today.slice(0, 4)), flat = text.replace(/\s+/g, " ");
  const add = (f: (y: number) => string, year?: number, whole = false) => { if (year && f(year) >= today) return void out.push({ day: f(year), sure: true, ...(whole ? { whole } : {}) }); for (const y of [y0, y0 + 1]) if (f(y) >= today) return void out.push({ day: f(y), sure: false, ...(whole ? { whole } : {}) }); };
  const t = flat.replace(nth, " ");
  for (const m of flat.matchAll(nth)) for (const k of m[3].matchAll(new RegExp(`\\b${M}`, "gi"))) { const mo = mon(k[1]), w = WEEK.indexOf(m[2].toLowerCase()), n = NTH.indexOf(m[1].toLowerCase()); add((y) => { if (n < 0) { const e = new Date(Date.UTC(y, mo + 1, 0)); return iso(y, mo, e.getUTCDate() - ((e.getUTCDay() - w + 7) % 7)); } return iso(y, mo, 1 + ((w - new Date(Date.UTC(y, mo, 1)).getUTCDay() + 7) % 7) + n * 7); }); }
  for (const m of t.matchAll(new RegExp(`\\b${M} (\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\d)(?:,? (20\\d\\d))?`, "gi"))) { const d = Number(m[2]); if (d >= 1 && d <= 31) add((y) => iso(y, mon(m[1]), d), m[3] ? Number(m[3]) : undefined); }
  for (const m of t.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/g)) if (+m[1] <= 12 && +m[2] <= 31) add((y) => iso(y, +m[1] - 1, +m[2]), +m[3]);
  for (const m of t.matchAll(new RegExp(`\\b(?:next|in|early|late|by|until|this) ${M}(?! \\d{1,2}\\b)(?:,? (20\\d\\d))?`, "gi"))) add((y) => iso(y, mon(m[1]), 1), m[2] ? Number(m[2]) : undefined, true);
  return [...new Map(out.map((x) => [x.day, x])).values()].sort((a, b) => a.day.localeCompare(b.day));
}

const s = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const ASKS = /applica|applic|request|unsolicited|accept/i;
export const LETTER = "Send a short letter or call, and ask how they take requests.";
/** Where they give and what they give to. A "no" here can be disproved but never waved away as one program's rule. */
export const core = (rule: string) => /place|geograph|region|\bcount(y|ies)\b|\bcity\b|located|based in|residents|\bserv(es?|ing)\b|focus|program area|mission|-(only|focused|based)/i.test(rule);
const SPORTS = ["soccer", "hockey", "tennis", "golf", "baseball", "softball", "swim", "lacrosse", "volleyball", "rugby", "cricket", "skat", "surf", "rowing", "gymnast", "wrestl"];
export const CALLS = ["met", "shape", "date", "step", "invited", "no", "unstated", "other", "ask"] as const;
/**
 * One suggested answer for one open rule. It counts only with a citation that exists and says the right kind of thing.
 * Returns null when the "rule" was never a rule, so nobody has to look at it again.
 */
export function settle(g: Gate, r: Raw, facts: Map<string, Fact>, mine: Map<string, string>, today: string): Gate | null {
  // "Ask for the basketball program" is a way to meet the rule, and a public registry can simply be looked up. Neither is a question for the funder.
  const does = s(r.do, 200), call = r.call === "ask" && /^(ask for|request|apply for) /i.test(does) ? "shape" : r.call === "ask" && /regist(ry|ration)|good standing|irs filing/i.test(g.rule) ? "step" : CALLS.find((c) => c === r.call), named = (Array.isArray(r.facts) ? r.facts.map(String) : []).filter((x) => facts.has(x) || mine.has(x)),
    // A plan for meeting a rule rests on the rule itself, so its own citation will do.
    ids = named.length || !call || !["shape", "step", "unstated"].includes(call) ? named : g.facts.filter((x) => facts.has(x)), cited = ids.flatMap((x) => facts.get(x) ?? []), why = r.call === "ask" && call === "shape" ? "RSF can meet this by what it asks for." : s(r.why), step = does || (call === "step" ? "Check RSF's status on the public registry." : ""), open: Gate = { ...g, how: "ask", step: step || g.step };
  const done = (state: Gate["state"], how: Gate["how"], more: Partial<Gate> = {}): Gate => ({ ...g, state, how, reason: why || g.reason, facts: ids, ...more });
  const said = [...new Set([...g.facts, ...ids])].flatMap((x) => facts.get(x) ?? []), words = said.map((f) => `${f.text} ${f.quote}`).join(" ");
  // A rule RSF wrote down itself is its own source, so only the plan for meeting it is needed.
  if (!call || (!ids.length && !["ask", "unstated", "other"].includes(call) && !(g.id && ["shape", "step"].includes(call)))) return open;
  const about = [...mine.values()].join(" ").toLowerCase(), alien = SPORTS.some((x) => g.rule.toLowerCase().includes(x) && !about.includes(x)), firm = core(g.rule) && g.state === "fail" && !g.id;
  if (["met", "shape", "step"].includes(call) && (alien || (firm && !ids.some((x) => mine.has(x))))) return firm ? g : open;
  if (firm && ["other", "unstated", "step", "date"].includes(call)) return g;
  // A gift to somebody else, or an unticked box on a tax return, is a good sign and not a rule. It turns into a question to ask first.
  if (call === "met" && cited.length && cited.every((f) => ["award", "filing", "sponsor"].includes(f.kind)) && !g.id) return done("pass", "step", { step: step || "Ask them to confirm this before writing a full request." });
  if (call === "met") return done("pass", "proof");
  if (call === "shape") return step && cited.length + (g.id ? 1 : 0) ? done("pass", "shape", { step }) : open;
  if (call === "step") return step && cited.length + (g.id ? 1 : 0) ? done("pass", "step", { step }) : open;
  if (call === "date") {
    // The day has to be one the funder's own words lead to, worked out here and not by the model.
    const can = cited.flatMap((f) => [...(f.data.day && f.data.day >= today ? [{ day: f.data.day, sure: true }] : []), ...datesIn(`${f.text} ${f.quote}`, today)]), want = s(r.day, 10), hit = can.find((c) => c.day === want) ?? can.find((c) => "whole" in c && c.whole && c.day.slice(0, 7) === want.slice(0, 7));
    return hit ? done("pass", "date", { day: hit.day, edge: edgeOf({ ...g, edge: r.edge === "opens" ? "opens" : "closes", facts: ids }, said), sure: hit.sure, ...("whole" in hit && hit.whole ? { whole: true } : {}), ...(step ? { step } : {}) }) : cited.length ? done("pass", "step", { step: step || (/before|ahead|within|advance/i.test(g.rule) ? "Time the request to meet this." : "Ask when the next round opens."), reason: why || "No date is published." }) : open;
  }
  // One program being closed does not close a funder that runs others.
  const own = cited.map((f) => f.data.program?.toLowerCase()).filter(Boolean), names = own.some((o) => g.rule.toLowerCase().includes(o!.replace(/ (grants?|program|fund)$/i, ""))), one = !!own.length && (names || own.length === cited.length) && [...facts.values()].some((f) => ["rule", "apply", "amount"].includes(f.kind) && f.from === "page" && f.data.program && f.data.effect !== "excludes" && !own.some((o) => f.data.program!.toLowerCase().includes(o!) || o!.includes(f.data.program!.toLowerCase())));
  if (one && call === "invited") return done("pass", "step", { step: step || "Ask how to be invited." });
  if (one && call === "no" && !core(g.rule)) return g.id ? open : null;
  if (call === "invited") return /invit|solicit|pre-?select|does not (?:accept|take)|not accept/i.test(cited.map((f) => `${f.text} ${f.quote}`).join(" ")) ? done("fail", "invited", step ? { step } : {}) : open;
  // Whether RSF can do something is RSF's answer to give.
  if (call === "no" && g.id && /^RSF\b/.test(g.rule)) return { ...open, state: "unresolved", step: step || "Ask RSF's staff." };
  if (call === "no") return cited.some((f) => ["rule", "apply", "focus", "amount"].includes(f.kind)) ? done("fail", "proof") : open;
  if (call === "other") return !core(g.rule) && said.some((f) => f.data.program || f.kind === "rule") ? null : open;
  // Nobody published how to ask. That is not a no: it means the first move is a letter.
  if (call === "unstated" && ASKS.test(g.rule)) return done("pass", "step", { reason: "They publish no way to apply, and nothing says they turn requests away.", step: LETTER });
  // When a page does state something close to it, dropping the rule needs the second reader to agree.
  if (call === "unstated") return said.some((f) => f.from === "page" && f.kind === "rule" && f.data.effect !== "allows") || /only|must|require|limited to/i.test(words) && said.some((f) => f.kind === "rule" || f.kind === "apply") ? (why && ids.length ? done("pass", "proof") : open) : null;
  return open;
}
const bag = (t: string) => new Set((t.toLowerCase().match(/[a-z0-9$]{3,}/g) ?? []).map((w) => w.replace(/(ation|ing|ed|s)$/, "")).filter((w) => !["the", "and", "for", "only", "must", "are", "applicant", "organiz", "organization", "rsf"].includes(w)));
/** The same rule read twice is one rule. RSF's own wording stays, and two different answers both stay. */
export function distinct(gates: Gate[]): Gate[] {
  const out: Gate[] = [];
  for (const g of [...gates].sort((a, b) => Number(!!b.id) - Number(!!a.id))) { const a = bag(g.rule); if (g.id || !out.some((o) => { const b = bag(o.rule), n = [...a].filter((w) => b.has(w)).length; return o.state === g.state && n > 0 && n / Math.max(a.size, b.size) >= 0.6; })) out.push(g); }
  return out;
}
/** The rule belongs to one program and another is open, so it cannot close the funder. Being invited to that one is still worth a try. */
export const aside = (g: Gate): Gate | null => (core(g.rule) && g.state === "fail" && g.how !== "invited" ? g : g.how === "invited" ? { ...g, state: "pass", how: "step", step: g.step || "Ask how to be invited." } : g.state === "pass" || g.id ? g : null);
/** The next deadline on file, for a funder whose rules never mentioned one. */
export function nextDate(facts: Fact[], shut: string[], today: string, ours: string[] = []): Gate | null {
  const mine = facts.filter((f) => ours.includes(f.id)).map((f) => f.data.program).filter(Boolean), all = facts.filter((f) => (f.kind === "deadline" || (f.kind === "apply" && f.from === "return")) && !shut.includes(f.id) && (!f.data.program || mine.includes(f.data.program) || /cycle|round|general/i.test(f.data.program)) && !/scholar|student|nominat|award|event|sponsor|audit|report|school|teacher|consult|workshop|needed by|must be needed/i.test(`${f.data.program} ${f.text}`)).flatMap((f) => [...(f.data.day && f.data.day >= today ? [{ day: f.data.day, sure: true }] : []), ...datesIn(f.quote || f.text, today).filter((d) => !d.whole)].map((d) => ({ ...d, f }))), core = (p?: string) => (p ?? "").toLowerCase().replace(/\b(grants?|program|fund|large|small)\b/g, "").trim(),
    // Last year's date is a guess. Once this program's real one is published, the guess goes.
    can = all.filter((x) => x.sure || !all.some((y) => y.sure && core(y.f.data.program) === core(x.f.data.program))).sort((a, b) => a.day.localeCompare(b.day))[0];
  return can ? { rule: "When to apply", state: "pass", how: "date", reason: can.f.text, facts: [can.f.id], day: can.day, edge: "closes", sure: can.sure } : null;
}
/** What a skeptic says was missed counts only if it cites a real restriction and nobody has dealt with it yet. */
export function admit(missed: Raw[], gates: Gate[], facts: Map<string, Fact>): Gate[] {
  const out: Gate[] = [];
  for (const m of missed) {
    const rule = s(m.rule, 160), ids = (Array.isArray(m.facts) ? m.facts.map(String) : []).filter((x) => { const f = facts.get(x); return !!f && ((f.kind === "rule" && f.data.effect !== "allows") || f.kind === "apply" || (f.kind === "focus" && core(rule))); });
    if (rule.length < 6 || !ids.length || gates.some((g) => g.facts.some((x) => ids.includes(x)) && (!core(rule) || core(g.rule)))) continue;
    const g: Gate = { rule, state: "unresolved", reason: s(m.why) || "Missed on the first reading.", facts: ids }; if (distinct([...gates, ...out].map((x) => ({ ...x, id: "x", state: "unresolved" as const })).concat({ ...g, id: undefined } as never)).length > gates.length + out.length) out.push(g);
  }
  return out.slice(0, 3);
}
const COUNTY = /\b(Santa Cruz|Monterey)(?: County| Peninsula)?\b/, BASED = /\b(based|located|headquarter|office|chapter|resident of|incorporated)\b/i;
/** Two kinds of rule never need a person or a model: a cost they will not pay, and a county RSF already serves. */
export function plain(g: Gate, about: string): Gate {
  if (g.id || g.state === "pass" || g.how === "invited") return g;
  const no = g.rule.match(/^(?:no|not for|does not fund|excludes?)\b(?: funding for| support for)? (.+)$/i)?.[1];
  if (no && g.state === "unresolved" && /event|sponsorship|capital|equipment|scholarship|individual|operating|multi-?year|fundrais|campaign|endowment|deficit|debt|travel|tour|tournament|conference/i.test(no) && !/unsolicited|applica|request|nonprofit/i.test(no)) return { ...g, state: "pass", how: "shape", reason: "A cost they do not pay. RSF can leave it out.", step: `Ask for program costs only: no ${no.replace(/[.\s]+$/, "").replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}.` };
  const at = g.rule.match(COUNTY); if (at && core(g.rule) && !BASED.test(g.rule) && !/program area|focus on|\bonly for schools\b/i.test(g.rule) && about.includes(at[1])) return { ...g, state: "pass", how: "shape", reason: `They give in ${at[0]}, and RSF already works with young people there.`, step: `Ask for a program just for ${at[0]} young people.` };
  return g;
}
/** The program a rule is about, when it starts by naming one: "Social Justice Grants are by invitation". */
const subject = (rule: string) => rule.replace(/^[^:]{3,40}: /, "").match(/^((?:(?:[A-Z][\w'’&-]*|and|of) )+)(?:[Gg]rants?|[Pp]rogram|[Ff]und)\b/)?.[1].trim().toLowerCase() ?? "";
/** Last pass over one funder: the soonest deadline, no questions about programs RSF would not use, and a first move when none is published. */
export function finish(gates: Gate[], facts: Fact[], shut: string[], pick: string[], today: string, rsf = ""): Gate[] {
  gates = gates.map((g) => plain(g, rsf));
  const programs = [...new Set(facts.filter((f) => f.from === "page" && f.data.program).map((f) => f.data.program!))], core2 = (p: string) => p.toLowerCase().replace(/ (grants?|program|fund|sponsorship)s?$/i, "").trim(), about = (g: Gate) => programs.filter((p) => core2(p).length > 4 && g.rule.toLowerCase().includes(core2(p)));
  // Only a side condition of one program can go. Where they give and what they fund always stays.
  const other = (own: string[]) => facts.some((f) => f.data.program && f.data.effect === "allows" && !own.includes(f.data.program)), sound = gates.some((g) => g.state === "pass" && g.how === "proof");
  const spare = (g: Gate) => { const x = /^[A-Z]/.test(g.rule) ? subject(g.rule) : ""; return x.length > 4 && facts.some((f) => f.from === "page" && f.data.program && f.data.effect === "allows" && !f.data.program.toLowerCase().includes(x) && !x.includes(core2(f.data.program))); };
  gates = gates.map((g) => (!g.id && g.state === "fail" && g.how === "invited" && spare(g) ? aside(g)! : g));
  let out = gates.filter((g) => { if (g.id || g.state !== "unresolved" || core(g.rule)) return true; const own = about(g); return !(sound && ((own.length && other(own)) || spare(g))); });
  if (out.some((g) => g.state === "fail")) return out;
  // A deadline cited by a rule RSF already meets belongs to the program RSF would use, whoever picked another one first.
  const next = nextDate(facts, shut, today, [...pick, ...out.filter((g) => g.state === "pass").flatMap((g) => g.facts)]), at = out.findIndex((g) => g.day && g.edge === "closes");
  if (next && at < 0 && !out.some((g) => g.day)) out = [...out, next];
  else if (next && at >= 0 && next.day! < out[at].day!) out = out.map((g, i) => (i === at ? { ...g, day: next.day, sure: next.sure, whole: undefined, reason: next.reason, facts: next.facts } : g));
  const way = facts.some((f) => f.kind === "apply" || (f.kind === "deadline" && !shut.includes(f.id))) || out.some((g) => ASKS.test(g.rule) || g.how === "step" && ASKS.test(g.step ?? ""));
  if (!way && gates.length) out = [...out, { rule: "How to ask", state: "pass", how: "step", reason: "They publish no way to apply, and nothing says they turn requests away.", step: LETTER, facts: [] }];
  return out;
}
/** A second reader said the evidence does not carry it, so it goes back to being a question. */
export const reopen = (was: Gate): Gate => ({ ...was, state: "unresolved", how: "ask" });

export type Standing = { text: string; tone: "" | "green" | "red" | "aqua"; key: "go" | "dated" | "intro" | "ask" | "no"; day: string | null };
/** A published way to ask: a form, a portal, an address for proposals, or a deadline to send one by. */
const WAY = /\bappl(y|ication|ications|icants?)\b|online form|portal|submit|letter of (intent|inquiry)|proposal|\brequests?\b/i;
export const UNREAD = "Open their website or call to see how they take requests.";
export const wayIn = <T extends Seen & { basis?: string; reason?: string }>(gates: T[]) => gates.find((g) => g.state === "pass" && g.step !== UNREAD && WAY.test(`${g.rule} ${g.basis ?? g.reason ?? ""} ${g.step ?? ""}`) && !/tax return|solicited/i.test(g.basis ?? g.reason ?? ""));
type Seen = Pick<Gate, "rule" | "state"> & { sure?: boolean | null; how?: string | null; step?: string | null; day?: string | null; edge?: string | null; whole?: boolean | null };
const short = (d: string, whole?: boolean | null) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", whole ? { month: "short", year: "numeric", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
/** A window from a year gone by says when the next one may come, not when it will. */
const OLD = (g: Seen & { basis?: string; reason?: string }) => (`${g.rule} ${g.basis ?? g.reason ?? ""}`.match(/\b20\d\d\b/g) ?? []).some((y) => y < g.day!.slice(0, 4));
/** The rules in one line, never at odds with the status or the next step beside them. */
export function rulesSaid(gates: Seen[], st: Standing, move: { kind: string; text: string }, asked: number): { tag: string; text: string; open: boolean } {
  const left = Math.max(asked, gates.filter((g) => g.state === "unresolved").length), no = gates.find((g) => g.state === "fail");
  if (no) return { tag: st.text, text: no.rule, open: true }; if (left) return { tag: `${left} to ask`, text: gates.find((g) => g.state === "unresolved")?.rule ?? "", open: true };
  if (move.kind === "intro") return { tag: "Introduction first", text: "RSF meets the rules we found, but somebody has to open the door", open: true };
  return gates.length ? { tag: "All met", text: "RSF meets every rule we found", open: false } : { tag: "None published", text: "They publish no rules", open: false };
}
/** What a busy person needs to know in three words. */
export function standing(gates: Seen[], today: string): Standing {
  const lane = laneFor(gates), no = gates.filter((g) => g.state === "fail");
  if (lane === "blocked") return no.every((g) => g.how === "invited" || /invit|did not ask|unsolicited/i.test(g.rule)) ? { text: "Invitation only", tone: "", key: "intro", day: null } : { text: "Not a fit", tone: "red", key: "no", day: null };
  if (lane === "provisional") return { text: gates.length ? "Ask them first" : "No rules published", tone: "", key: "ask", day: null };
  const next = gates.filter((g) => g.day && g.day >= today).sort((a, b) => a.day!.localeCompare(b.day!))[0];
  return next ? { text: `${next.edge === "news" ? "News due" : next.edge === "opens" ? (next.sure === false && OLD(next) ? "May open" : "Opens") : "Due"} ${short(next.day!, next.whole)}`, tone: "green", key: "dated", day: next.day! } : gates.some((g) => g.step === LETTER) ? { text: "Write to them", tone: "green", key: "go", day: null } : wayIn(gates) ? { text: "Good to go", tone: "green", key: "go", day: null } : { text: "Find the way in", tone: "", key: "ask", day: null };
}
