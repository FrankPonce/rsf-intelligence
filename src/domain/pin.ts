/** The one idea behind an email, its proposal, its deck and its brief. Chosen once, then copied and never picked again. No I/O. */
import { budget, type Budget } from "./budget";
import { sameWork } from "./letter";
import type { Opening, Opportunity } from "./opportunity";

export type Pin = { id: string; version: string; run: string; title: string; what: string; how: string; funder: string; program: string; ask: string; budget: Budget | null };
/** A short fingerprint of the words and numbers. Change any of them and it is another version. */
export const fingerprint = (x: Omit<Pin, "version" | "run">) => { let a = 5381, b = 52711; for (const c of JSON.stringify([x.id, x.title, x.what, x.how, x.funder, x.program, x.ask, x.budget?.total ?? null, x.budget?.plan ?? null])) { const n = c.charCodeAt(0); a = (a * 33) ^ n; b = (b * 31) ^ n; } return ((a >>> 0).toString(36) + (b >>> 0).toString(36)).padStart(12, "0").slice(-12); };

/** Applying is held to grant ideas. A visit or a clinic would be a second, different request in the same email. */
const FORMAL = /\beligib|\bappl(y|ying|ications?)\b|\bdeadline\b|letter of (inquiry|intent)|\bLOI\b|project fit/i;
const EMPTY = new Set("about after again another anything application applications before building conversation could cycle deadline eligibility eligible feedback first foundation foundations grant grants inquiry introduction letter march april minute meeting might month next opening opportunity possible profile project program programs question request short talking their there which would youth young people regional local open opens community support".split(" "));
const words = (t: string) => new Set((t.toLowerCase().match(/[a-z]{4,}/g) ?? []).map((w) => w.replace(/(ing|es|s)$/, "")));
/** A next step that already names its own project leaves no room for a different one. */
export function onTopic(ask: string, idea: { title: string; what: string }): boolean {
  const own = [...new Set((ask.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !EMPTY.has(w)).map((w) => w.replace(/(ing|es|s)$/, "")))], said = words(`${idea.title} ${idea.what}`);
  return own.length < 2 || own.filter((w) => said.has(w)).length / own.length >= 0.6;
}
/** One plan as one funder should read it. A funder that only pays in Monterey County is offered it there, at prices from there. It is new there, so nothing is "kept" running. */
export function forFunder(o: Pick<Opportunity, "title" | "what" | "how" | "prices" | "budget">, x: Pick<Opening, "conditions">): { title: string; what: string; budget: Budget | null } {
  const said = `${o.title} ${o.what}`, only = !/monterey|salinas/i.test(said) && !/santa cruz/i.test(said) && x.conditions.some((c) => c.state !== "no" && /monterey county/i.test(`${c.rule} ${c.text}`) && !/santa cruz county/i.test(c.rule));
  if (!only) return { title: o.title, what: o.what, budget: o.budget ?? null };
  const title = `${o.title} in Monterey County`, what = o.what.includes("for local young people") ? o.what.replace("for local young people", "for young people in Monterey County").replace("would keep running", "would run") : `${o.what.replace(/\s*$/, "")} It would be for young people in Monterey County.`; return { title, what, budget: budget({ title, what, how: o.how, prices: o.prices }) };
}
/** Picks the idea that serves the step a person already chose. No fitting idea is a fine answer: then the step stands alone. */
export function choose(opps: Opportunity[], cand: string, ask: string, run: string): Pin | null {
  const fits = sameWork(ask), formal = FORMAL.test(ask), all = opps.filter((o) => o.verdict !== "drop").flatMap((o) => { const x = o.openings.find((y) => y.cand === cand && y.verdict !== "drop"); return x && fits(o.title) && onTopic(ask, o) && (!formal || o.how === "grant") ? [{ o, x }] : []; });
  // A plan made for this funder comes before a request that goes to several.
  const top = all.sort((a, b) => Number(a.o.lens === "usual") - Number(b.o.lens === "usual") || b.o.points - a.o.points)[0]; if (!top) return null;
  const body = { id: top.o.id, ...forFunder(top.o, top.x), how: top.o.how, funder: top.x.funder, program: top.x.program, ask }; return { ...body, run, version: fingerprint(body) };
}
/** Words we use among ourselves. None of them may reach a funder. */
export const INTERNAL = /\b(each of these funders|every funder|the funder|this funder|a different part|the nonprofit|RSF (asks|would ask|will ask)|the plan|this plan|opportunity|the engine|to be tested|not asked yet|as a pilot ask)\b/i;
export const outward = (t: string) => (t.match(/[^.]+\.(?=\s|$)/g) ?? (t.trim() ? [t] : [])).map((x) => x.trim()).filter((x) => !INTERNAL.test(x)).join(" ");
