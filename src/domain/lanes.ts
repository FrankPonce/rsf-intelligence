/** The few things to do first, in four lanes, from every part of the search. What RSF says about them counts more than any score. No I/O. */
import type { Help } from "./help";
import { sum } from "./help";
import { kindOf } from "./kinds";
import { demandOf, total, type Chance, type Demand } from "./nearby";
import type { How } from "./opportunity";
import { WANTS, type Wants } from "./wants";

export const LANES = { money: { label: "Ask for money", hint: "Grants, sponsors and fundraisers" }, know: { label: "Get to know them", hint: "People worth meeting before asking" }, help: { label: "Get help or goods", hint: "People, rides, places and equipment" }, youth: { label: "Good for the young people", hint: "Things players could use or join" } } as const;
export type Lane = keyof typeof LANES;
export type Item = { id: string; lane: Lane; title: string; who: string; why: string; ask: string; hours: [number, number]; demand: Demand; points: number; view: "ideas" | "help" | "near" };
/** What RSF says after looking at one, and what came of it. */
export const ASKED = { fresh: "New to us", useful: "Useful", doable: "We could do it", act: "Worth acting on" } as const;
export type Asked = keyof typeof ASKED;
export const RESULTS = { asked: "We asked", replied: "They replied", met: "We met", partner: "We work together", funded: "They gave", no: "It went nowhere" } as const;
export type Result = keyof typeof RESULTS;
export type Opinion = { id: string; title: string; marks: Partial<Record<Asked, boolean>>; result: Result | null; note: string; by: string; day: string };

type Opp = { id: string; title: string; how: How; points: number; hours: [number, number]; funder: string; program: string; why: string; ask: string };
const LIFT: Record<Demand, number> = { asking: 14, standing: 8, opening: 0, maybe: -40 };
export const ofIdea = (o: Opp): Item => ({ id: o.id, lane: ({ funding: "money", event: "money", relationship: "know", inkind: "help", program: "youth" } as const)[kindOf(o.how)], title: o.title, who: o.funder, why: o.why, ask: o.ask, hours: o.hours, demand: o.program ? "standing" : "opening", points: o.points, view: "ideas" });
export const ofChance = (c: Chance): Item => ({ id: c.id, lane: ({ money: /grant|fund|appl/i.test(c.way ?? "") ? "money" : "know", place: "youth", school: "youth", company: "know", partner: "know", leader: "know" } as const)[c.kind], title: c.title, who: c.org, why: c.text, ask: c.ask, hours: c.hours, demand: demandOf(c), points: total(c.marks) * 8, view: "near" });
export const ofHelp = (h: Help, w: Wants): Item => ({ id: h.id, lane: ({ money: /grant|fund(s|ing|rais)|money|cash|donat|\$/i.test(h.gives) ? "money" : "help", people: "help", rides: "help", places: "help", gear: "help", intros: "know", learning: "youth" } as const)[h.need], title: h.name, who: h.org, why: h.gives, ask: h.ask, hours: h.hours, demand: h.demand, points: sum(h) * 8 + ({ most: 14, some: 5, no: -50 }[w.needs[h.need]!] ?? 0), view: "help" });
/** The best three in each lane. No group twice in one lane, nothing that is only a maybe, and nothing RSF already said no to. */
export function startHere(items: Item[], said: Opinion[], n = 3): Record<Lane, Item[]> {
  const no = new Set(said.filter((o) => o.marks.act === false || o.marks.useful === false || o.result === "no").map((o) => o.id)), yes = new Set(said.filter((o) => o.marks.act).map((o) => o.id)), score = (i: Item) => i.points + LIFT[i.demand] + (yes.has(i.id) ? 30 : 0), out = { money: [], know: [], help: [], youth: [] } as Record<Lane, Item[]>;
  for (const i of [...items].sort((a, b) => score(b) - score(a))) if (i.demand !== "maybe" && !no.has(i.id) && out[i.lane].length < n && !out[i.lane].some((y) => y.who === i.who)) out[i.lane].push(i); return out;
}
export const wantLabel = (h: Help) => WANTS[h.need].label;
/** What the ratings add up to. Shares are only worth showing next to how many were rated. */
export function tally(said: Opinion[]): { rated: number; marks: { label: string; yes: number; of: number }[]; results: { label: string; n: number }[] } {
  const reach: Record<Result, Result[]> = { asked: ["asked", "replied", "met", "partner", "funded", "no"], replied: ["replied", "met", "partner", "funded"], met: ["met", "partner", "funded"], partner: ["partner"], funded: ["funded"], no: ["no"] };
  return { rated: said.filter((o) => Object.keys(o.marks).length).length, marks: (Object.keys(ASKED) as Asked[]).map((k) => ({ label: ASKED[k], yes: said.filter((o) => o.marks[k]).length, of: said.filter((o) => o.marks[k] !== undefined).length })), results: (Object.keys(RESULTS) as Result[]).map((k) => ({ label: RESULTS[k], n: said.filter((o) => o.result && reach[k].includes(o.result)).length })) };
}
