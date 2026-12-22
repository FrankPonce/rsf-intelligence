import { describe, expect, it } from "vitest";
import { finishOne, HOURS, merge, propose, similar, tied, total, verdict, weigh, type Condition, type Idea, type Opening, type Partner, type Size } from "@/domain/opportunity";
import type { Gate } from "@/domain/facts";

const ids = { funder: new Set(["f1", "f2"]), mine: new Set(["r1"]), partner: new Set(["q1"]) }, size: Size = { text: "$500 to $25,000", max: 25_000, basis: "", from: "their rules" };
const idea = (o: Partial<Idea> = {}): Idea => ({ title: "Running warm-ups", what: "Young players train for a mile run.", builds_on: "Flag Football", route: "adapt", partners: [], questions: [], prices: [], words: ["running"], from: ["a"], how: "grant", hook: "", cites: [], ...o });
const open = (o: Partial<Opening> = {}): Opening => ({ cand: "a", org: null, funder: "Race Fund", program: "", today: "Due May 1", conditions: [], size, day: "2027-05-01", verdict: "ask", why: "They have not said.", ask: "Ask the fund whether it counts.", mission: "Strong", warm: "none", repeat: true, habit: "", person: null, ...o });
const club = (o: Partial<Partner> = {}): Partner => ({ name: "Track Club", city: "Santa Cruz", site: null, facts: [], does: "", ran: true, known: null, ...o });
const make = (o: Partial<Parameters<typeof finishOne>[0]> = {}) => finishOne({ id: "x", title: "T", what: "W", builds_on: "Flag Football", route: "adapt", partners: [], openings: [open()], prices: [], similar: [], facts: [], trail: [], how: "grant", hook: "", signals: [], events: null, note: null, ...o }, "2026-12-22");

describe("ideas", () => {
  it("must grow out of a program RSF runs, with groups that exist", () => {
    const r = { ideas: [{ title: "Mile club for players", what: "Players run a timed mile each week.", builds_on: "flag football", route: "partner", with: ["Track Club", "Made Up Runners"], words: ["running"] }, { title: "Robotics lab", what: "A new robotics lab for everybody.", builds_on: "Robotics" }] };
    const got = propose(r, ["Flag Football"], ["Track Club"], "a"); expect(got).toHaveLength(1); expect(got[0]).toMatchObject({ builds_on: "Flag Football", partners: ["Track Club"], route: "partner" });
    expect(propose({ ideas: [{ ...r.ideas[0], with: ["Made Up Runners"] }] }, ["Flag Football"], ["Track Club"], "a")[0].route).toBe("adapt");
  });
  it("become one when they are the same work, and stay apart when they build on different programs", () => {
    const m = merge([idea(), idea({ from: ["b"], partners: ["Track Club"] }), idea({ builds_on: "Scholarships", from: ["c"] })], [{ same: [1, 2, 3] }]); expect(m).toHaveLength(2); expect(m[0].from).toEqual(["a", "b"]); expect(m[1].from).toEqual(["c"]);
  });
});
describe("what a plan can claim", () => {
  const one = (c: object, gates: Gate[] = []) => weigh({ conditions: [{ rule: "Youth running", text: "It would count.", who: "funder", ...c }] }, ids, gates, true)[0].state;
  it("needs a citation, and RSF's own facts to be true today", () => { expect(one({ state: "met", facts: [] })).toBe("unknown"); expect(one({ state: "met", facts: ["f1"] })).toBe("if"); expect(one({ state: "met", facts: ["f1", "r1"] })).toBe("met"); expect(one({ state: "met", facts: ["zz"] })).toBe("unknown"); });
  it("never treats a partner as agreed", () => { expect(one({ state: "met", facts: ["r1", "q1"] })).toBe("if"); expect(one({ state: "met", facts: ["r1"], who: "partner" })).toBe("if"); });
  it("cannot argue away where RSF is based, or forget a rule still open", () => {
    const based: Gate = { rule: "Based in Alameda County", state: "fail", how: "proof", reason: "RSF is in Santa Cruz.", facts: ["f2"] }, years: Gate = { rule: "Three years of results", state: "unresolved", reason: "Not known.", facts: ["f2"] };
    expect(one({ state: "met", facts: ["f1", "r1"] }, [based])).toBe("no"); expect(weigh({ conditions: [] }, ids, [years], false)).toMatchObject([{ rule: "Three years of results", state: "unknown" }]);
  });
});
describe("whether it is worth it", () => {
  const c = (state: Condition["state"]): Condition => ({ rule: "Youth running", state, text: "T.", facts: ["f1"], who: "funder" });
  it("drops what a rule shuts out, and small money for something new", () => { expect(verdict([c("met"), c("no")], size, "X", false).verdict).toBe("drop"); expect(verdict([c("met")], { ...size, max: 1500, text: "Up to $1,500" }, "X", true).verdict).toBe("drop"); expect(verdict([c("met")], size, "X", false).verdict).toBe("pitch"); expect(verdict([c("met"), c("unknown")], size, "X", false).verdict).toBe("ask"); });
  it("adds hours from the steps, not from the model", () => { const o = make({ partners: [club()], prices: ["Shoes"] }); expect(o.steps.map((s) => s.kind)).toEqual(["ask", "agree", "price", "plan", "apply", "run"]); expect(o.hours).toEqual(total(o.steps)); expect(o.hours[1]).toBe(["ask", "agree", "price", "plan", "apply", "run"].reduce((a, k) => a + HOURS[k as "ask"][1], 0)); });
  it("lets go of a plan whose partner shows no sign of doing it", () => { expect(make({ partners: [club({ ran: false })] }).verdict).toBe("drop"); expect(make({ partners: [club()] }).verdict).toBe("ask"); });
  it("says no when the money does not cover the work", () => { expect(make({ openings: [open({ size: { ...size, max: 1200 } })] })).toMatchObject({ verdict: "drop", points: 0 }); });
  it("turns down an event that earns less than it costs in time, however good the idea", () => { const e = { type: "Dinner or gala", count: 9, kept: 9000, share: 40, best: [] }; expect(make({ how: "host", events: e }).why).toMatch(/kept about \$9,000/); expect(make({ how: "host", events: { ...e, kept: 60_000 } }).verdict).toBe("ask"); expect(make({ how: "join", events: e }).verdict).toBe("ask"); });
  it("scores each idea out of 100 and says why", () => { const o = make(); expect(o.points).toBeGreaterThan(0); expect(o.points).toBeLessThanOrEqual(100); expect(o.parts.reduce((a, p) => a + p.weight, 0)).toBe(100); });
  it("puts one plan that two funders could pay for ahead of the same plan for one", () => { expect(make({ openings: [open(), open({ cand: "b", funder: "Other" })] }).points).toBeGreaterThan(make().points); });
});
it("finds gifts for the same kind of work, not for anything with children in it", () => {
  const g = (purpose: string, amount = 5000) => ({ funder: "F" + purpose, to: "Club", amount, year: "2024", purpose, url: "u", here: true }); expect(similar([g("Youth running"), g("Youth choir"), g("running shoes", 100)], ["running", "youth"])).toHaveLength(1); expect(similar([g("Youth choir")], ["youth"])).toEqual([]);
});

describe("naming a partner", () => {
  const idea = (what: string, w: string[] = []) => propose({ ideas: [{ title: "A clinic in Salinas", what, builds_on: "Sunday Sessions", route: "partner", with: w, words: ["football"] }] }, ["Sunday Sessions"], ["Community Foundation", "Salinas Police Activities League Inc", "Salinas Police Activities League"], "c1")[0].partners;
  it("uses the group the plan itself names, once", () => expect(idea("Run weekly training together with Salinas Police Activities League for local youth.")).toHaveLength(1));
  it("does not take a name anybody could have", () => expect(idea("Ask the Community Foundation for a grant for weekly training.", ["Community Foundation"])).toEqual([]));
});

describe("whose idea it is", () => {
  const idea = { title: "Portal donation", what: "Send a request through the Lantern Giving Portal for uniforms.", how: "grant" as const, route: "now" as const, cites: [] as string[] };
  it("keeps an idea about one funder's own program with that funder", () => { expect(tied(idea, ["Lantern Giving Portal"])).toBe(true); expect(tied({ ...idea, what: "Ask for uniforms for the girls team." }, ["Lantern Giving Portal", "Youth Grants"])).toBe(false); expect(tied({ ...idea, what: "Ask for uniforms.", how: "inkind" }, [])).toBe(true); });
});

describe("asking for a room is not asking for a grant", () => {
  it("does not borrow the size of the funder's grants", () => { const x = { cand: "a", funder: "A", conditions: [], size: { text: "$5,000 to $60,000", max: 60000, basis: "", from: "their rules" }, verdict: "ask", why: "", ask: "Ask A.", mission: "Strong", warm: "none", person: null, day: null } as unknown as Opening, base = { id: "o", title: "t", what: "w", builds_on: "b", route: "now" as const, partners: [], openings: [x], prices: [], similar: [], facts: [], trail: [], hook: "", signals: [], events: null, note: null }; const room = finishOne({ ...base, how: "inkind" }, "2026-12-22"), grant = finishOne({ ...base, how: "grant" }, "2026-12-22"); expect(room.openings[0].size.max).toBeNull(); expect(grant.openings[0].size.max).toBe(60000); expect(room.points).toBeLessThan(grant.points); });
});
