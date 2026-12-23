/** Mistakes the engine really made, found by an outside reviewer. Names are invented. */
import { describe, expect, it } from "vitest";
import { applies, capOf, dayFor, edgeOf, homed, LOOK_UP, namesPupil, sound, toPrice, worksFor } from "@/domain/evidence";
import type { Fact, Gate } from "@/domain/facts";
import { compose as sheet } from "@/domain/compose";
import { isVisit, kindOf, WEIGHTS } from "@/domain/kinds";
import { ahead, purposeOf } from "@/domain/letter";
import { aim, finishOne, propose, verdict, weigh, type Opening, type Opportunity } from "@/domain/opportunity";
import { choose, INTERNAL, onTopic, outward } from "@/domain/pin";
import { best, quality, readiness } from "@/domain/quality";
import { standing } from "@/domain/settle";
import { pickHelp, provenHelp, type Help, asking, recheck } from "@/domain/help";
import { ofChance, ofHelp, startHere, tally, type Opinion } from "@/domain/lanes";
import { demandOf, pick, provenEvent, type Chance } from "@/domain/nearby";
import { shapeWants, toFind, wantLines } from "@/domain/wants";
import { giftsOf } from "@/intel/writer";

const T = "2026-12-22";
const fact = (o: Partial<Fact>): Fact => ({ id: "a", kind: "rule", text: "", quote: "", url: "https://x.org", read: T, from: "page", data: {}, ...o });
const gate = (o: Partial<Gate>): Gate => ({ rule: "When to apply", state: "pass", how: "date", reason: "", facts: ["d"], day: "2027-05-10", edge: "closes", ...o });
const open = (o: Partial<Opening> = {}): Opening => ({ cand: "a", org: null, funder: "Pier Run", program: "", today: "", conditions: [], size: { text: "Not known", max: null, basis: "", from: "unknown" }, day: null, verdict: "ask", why: "Nobody has asked.", ask: "Ask the race director whether a warm-up would help.", mission: "Strong", warm: "none", repeat: true, habit: "", person: null, ...o });
const make = (o: Partial<Parameters<typeof finishOne>[0]> = {}): Opportunity => finishOne({ id: "x", title: "Youth warm-up", what: "Players lead a warm-up.", builds_on: "Sunday Sessions", route: "adapt", partners: [], openings: [open()], prices: [], similar: [], facts: [], trail: [], how: "join", hook: "", signals: [], events: null, note: null, lens: "theirs", ...o }, T);
const part = (o: Opportunity, k: string) => o.parts.find((p) => p.key === k)!;

describe("one idea behind every paper", () => {
  const talk = make({ id: "talk", title: "Leadership talk at their estate", what: "Coaches lead a talk at the estate.", how: "invite" }), plain = make({ id: "plain", title: "Support for Sunday Sessions", what: "One request for the running costs of Sunday Sessions.", how: "grant", lens: "usual", openings: [open({ conditions: [{ rule: "Monterey County only", state: "if", text: "They give in Monterey County.", facts: [], who: "rsf" }] })] }), run = make({ id: "run", title: "Salinas running pilot", what: "Weekly running for student-athletes in Salinas.", how: "grant" });
  it("asks for money with a grant idea, never with a visit", () => { expect(choose([talk, plain], "a", "A short eligibility call before the March 1 deadline.", "r")!.id).toBe("plain"); expect(choose([talk], "a", "A short eligibility call before the March 1 deadline.", "r")).toBeNull(); });
  it("puts a plan made for them before a request that goes to several", () => { expect(choose([plain, run], "a", "Feedback on project fit before applications open March 1.", "r")!.id).toBe("run"); });
  it("does not add a second project to a step that names its own", () => { const ask = "A pre-application meeting about regional girls flag football and college access."; expect(onTopic(ask, { title: "Flag football demo at the golf week", what: "A one-hour demo for spectators." })).toBe(false); expect(onTopic(ask, { title: "Girls flag football and college days", what: "Girls play flag football and hear about college access." })).toBe(true); });
  it("is a new version when anything in it changes", () => { const a = choose([run], "a", "Feedback on project fit", "r")!, b = choose([{ ...run, what: run.what + " Twice." }], "a", "Feedback on project fit", "r")!; expect(a.id).toBe(b.id); expect(a.version).not.toBe(b.version); expect(choose([run], "a", "Feedback on project fit", "later")!.version).toBe(a.version); });
  it("offers it where that funder gives, at prices from there", () => { const p = choose([plain], "a", "A short eligibility call", "r")!; expect(p.what).toContain("young people in Monterey County"); expect(p.budget!.lines[0].what).toBe("School gym"); });
  it("keeps our own shorthand out", () => { expect(outward("RSF asks each of these funders for money. We train on Sundays.")).toBe("We train on Sundays."); });
  it("says the same idea in the brief", () => { const p = { claims: [], people: [], action: null, questions: [], offers: [], edges: [], size: { text: "", basis: "" } } as unknown as Parameters<typeof sheet>[0]; expect(sheet(p, "brief", "Staff", undefined, { title: "Salinas running pilot", what: "Weekly running." }).sections[0].body).toContain("Salinas running pilot"); });
});

describe("asking for nothing is not a grant", () => {
  it("files a visit as an invitation", () => { expect(isVisit("host", "Behind the scenes at the All-Star Game for their staff", "adapt")).toBe(true); expect(isVisit("host", "Invite guests to a ticketed dinner that raises money", "adapt")).toBe(false); expect(propose({ ideas: [{ title: "Guests at the game", what: "Their staff are invited to watch the game.", builds_on: "Flag Football", how: "host" }] }, ["Flag Football"], [], "a")[0].how).toBe("invite"); });
  it("does not end one over money", () => { const o = make({ how: "invite", openings: [open({ size: { text: "Up to $500", max: 500, basis: "", from: "past grants" } })] }); expect(o.verdict).toBe("ask"); expect(o.openings[0].size.text).toBe("No money asked for"); expect(verdict([{ rule: "They would want this", state: "unknown", text: "Nobody asked.", facts: [], who: "funder" }], { text: "Up to $500", max: 500, basis: "", from: "" }, "Pier Run", true, {}, true).verdict).toBe("ask"); });
  it("keeps the best of each kind for a funder", () => { const os = [90, 85, 80, 60].map((n, i) => ({ ...make({ id: `o${i}`, title: ["Alpha", "Bravo", "Cedar", "Delta"][i] + " plan", what: ["running", "chess", "boats", "guests"][i], how: i < 3 ? "grant" : "invite", builds_on: `P${i}` }), points: n })); expect(best(os, 3).keep.map((o) => o.id).sort()).toEqual(["o0", "o1", "o3"]); });
  it("keeps a sound request for money however well the visits score, and one visit at most", () => { const os = [90, 88, 86, 84, 50].map((n, i) => ({ ...make({ id: `v${i}`, title: ["Alpha", "Bravo", "Cedar", "Delta", "Ember"][i] + " plan", what: ["running", "chess", "boats", "guests", "coaches"][i], how: (["invite", "invite", "join", "inkind", "grant"] as const)[i], builds_on: `P${i}` }), points: n })), ids = best(os, 3).keep.map((o) => o.id); expect(ids).toContain("v4"); expect(ids.filter((x) => x === "v0" || x === "v1")).toEqual(["v0"]);
    const two = ["Guests at the game", "Guests at practice"].map((title) => ({ title, what: "Their staff are invited to come and watch the players.", builds_on: "Flag Football", how: "invite" })); expect(propose({ ideas: two }, ["Flag Football"], [], "a")).toHaveLength(1); });
  it("weighs every kind to a hundred", () => { for (const w of Object.values(WEIGHTS)) expect(w.reduce((a, b) => a + b, 0)).toBe(100); expect(kindOf("invite")).toBe("relationship"); });
  it("does not mark a good grant down for being ordinary, and still never calls it exceptional", () => { const o = make({ how: "grant", lens: "usual" }), two = { n: 2 as const, why: "" }, q = quality({ ...o, review: { model: "m", wrong: [], better: "", scores: { novelty: { n: 0, why: "" }, specificity: two } } }, [o]); expect(q.marks.novelty.n).toBe(0); expect(q.share).toBeCloseTo((q.total - 0) / 12); expect(q.level).not.toBe("Exceptional"); });
});

describe("money and dates", () => {
  const cap = fact({ id: "c", kind: "amount", text: "Youth running requests are capped at $3,000.", data: { amount: "program_cap", max: 3000, program: "Youth Running" } }), late = fact({ id: "d", kind: "deadline", text: "Scholarship applications by May 10.", data: { program: "Memorial Scholarship" } });
  it("shows the cap written in the rules, whatever kind of plan it is", () => { expect(capOf(["c"], [cap])!.max).toBe(3000); const o = make({ openings: [open({ size: { text: "Up to $3,000", max: 3000, basis: "", from: "their rules", likely: 3000, cap: true } })] }); expect(o.openings[0].size.text).toBe("Up to $3,000"); expect(part(o, "money").why).toContain("$3,000"); });
  it("never uses another program's date", () => { expect(dayFor([gate({})], [late], "Youth Running", T, true)).toBeNull(); expect(dayFor([gate({ rule: "Scholarship deadline May 10" })], [late], "", T, true)).toBeNull(); expect(dayFor([gate({})], [late], "Memorial Scholarship", T, true)).toBe("2027-05-10"); expect(applies(["d"], [late], "Youth Running")).toBe(false); });
  it("gives no top marks for timing when nobody has given a day", () => { const s = { id: "s", kind: "event" as const, text: "It also hosts a youth race.", quote: "Little Pier 3-Miler", url: "", read: T, year: null, person: null, stated: true }; expect(part(make({ signals: [s] }), "timing").value).toBeLessThan(50); expect(part(make({ signals: [{ ...s, quote: "Little Pier 3-Miler on March 6, 2027" }] }), "timing").value).toBeGreaterThan(75); });
  it("does not price a grant", () => { expect(toPrice(["youth running program grant", "promotion to families", "race-day tent"])).toEqual(["race-day tent"]); expect(make({ prices: ["youth running program grant"] }).steps.some((s) => s.kind === "price")).toBe(false); });
  it("knows news about a round from the round opening", () => { const f = fact({ id: "d", quote: "Information about the 2027 grant cycle will be available next February." }), g = gate({ edge: "opens", day: "2027-02-01", whole: true }); expect(edgeOf(g, [f])).toBe("news"); expect(edgeOf(g, [fact({ id: "d", quote: "Application window open March 1 to May 1, 2027" })])).toBe("opens"); expect(standing([{ ...g, edge: "news" }], T).text).toBe("News due Feb 2027"); expect(ahead({ gates: [{ ...g, edge: "news" }], dates: [] }, T)[0]).not.toMatch(/open/); });
});

describe("people", () => {
  it("leaves out somebody a page only quotes", () => { expect(worksFor("CEO and President, Harbor Clinics", "Cloudworks")).toBe(false); expect(worksFor("Chief Executive of the Tide School District", "Cloudworks")).toBe(false); });
  it("keeps the people who do work there", () => { for (const [t, o] of [["Director, Program Impact & Strategy", "Bay Foundation"], ["Executive Director, Bay Foundation & Vice President, Philanthropy", "Bay Foundation"], ["Director, Center for Nonprofit Excellence", "Tide Community Foundation"], ["Chief of Communications & Programs", "Tide Community Foundation"], ["VP of Grants & Programs", "Tide Community Foundation"], ["Board Member, Harbor Clinics", "Bay Foundation"], ["Director, Scholarships", "Bay Foundation"], ["Race Director", "Pier Run"], ["Director of External Affairs", "Pier Company"]]) expect(worksFor(t, o), t).toBe(true); });
  it("never keeps one pupil by name", () => {
    const f = fact({ id: "p", kind: "award", text: "The Memorial scholarship was awarded to Dana Whitlow of Tidewater HS, who will attend college.", data: { who: "Dana Whitlow" } }), ok = fact({ id: "g", kind: "award", text: "Gave $9,000 to Harbor College Foundation (Aptos) in the year ending 2025 for for student scholarships, athletics.", from: "return", data: { who: "Harbor College Foundation" } });
    expect(sound("Pier Run", [f, ok], []).facts.map((x) => x.id)).toEqual(["g"]); expect(giftsOf([f, ok], "")).toEqual([{ to: "Harbor College Foundation", purpose: "student scholarships, athletics", year: "2025" }]); expect(namesPupil("You funded a scholarship for Dana Whitlow of Tidewater HS.")).toBe(true); expect(namesPupil("Ana Reyes is Program Officer at Tide Foundation.")).toBe(false); expect(namesPupil("46 athletes play in our third annual Girls Flag Football All-Star Game at Harbor High School.")).toBe(false);
  });
  it("writes what a gift was for in plain English", () => { expect(purposeOf("support athletic programs")).toBe("to support athletic programs"); expect(purposeOf("Operating support")).toBe("for operating support"); expect(giftsOf([fact({ kind: "award", from: "return", text: "Gave $5,000 to Partnership for Children (Salinas) in the year ending 2025 for operating support.", data: { who: "Partnership for Children" } })], "")[0].purpose).toBe("operating support"); });
});
describe("a question goes to the funder it is for", () => {
  const names = ["Alder County Giving Fund", "Harbor Lights Club"];
  it("is reworded when it is addressed to another funder on the list", () => expect(aim("Ask the Alder County Giving Fund how it takes requests.", "Harbor Lights Club", names)).toBe("Ask Harbor Lights Club how it takes requests like this one."));
  it("is left alone when it names the right one, a person, or only mentions another funder", () => { for (const q of ["Ask Harbor Lights Club about its form.", "Ask Noor Castellan whether the club funds sport.", "Ask Harbor Lights Club whether it gives through the Alder County Giving Fund.", "Ask the club secretary whether it gives through the Alder County Giving Fund."]) expect(aim(q, "Harbor Lights Club", names)).toBe(q); });
});
describe("a third outside review", () => {
  const at = (id: string, path: string, o: Partial<Fact> = {}) => fact({ id, url: `https://kelpfund.example/${path}`, text: "Call staff before you apply.", ...o });
  it("keeps a rule from one program's page away from another program", () => {
    const fs = homed([at("a", "programs/harbor-grants", { kind: "amount", data: { program: "Harbor Grants", amount: "range", min: 20000, max: 60000 } }), at("b", "programs/staff-training"), at("c", "programs/eligibility")]);
    expect(fs[1].data.program).toBe("Staff Training"); expect(applies(["b"], fs, "Harbor Grants")).toBe(false); expect(fs[2].data.program).toBeUndefined(); expect(applies(["c"], fs, "Harbor Grants")).toBe(true);
  });
  it("calls an earlier grant unknown until RSF looks in its own files", () => {
    const [c] = weigh({ conditions: [{ rule: "One grant per organization annually", state: "met", text: "No fact shows RSF has a grant from them this year.", facts: ["f1", "r1"], who: "rsf" }] }, { funder: new Set(["f1"]), mine: new Set(["r2"]), partner: new Set() }, [], false); expect(c.state).toBe("unknown"); expect(c.who).toBe("rsf");
    const o = make({ how: "grant", openings: [open({ conditions: [c] })] }); expect(o.steps.map((s) => s.text)).toContain(LOOK_UP);
    expect(sound("Kelp Fund", [], [gate({ rule: "One grant per organization annually", how: undefined, day: undefined, edge: undefined })]).gates[0].step).toBe(LOOK_UP);
  });
  it("says so when the budget is smaller than the smallest grant, and prices the plan where the funder pays", () => {
    const o = make({ title: "Weekly training sessions", what: "Ten weekly sessions.", how: "grant", openings: [open({ size: { text: "$20,001 to $60,000", max: 60000, min: 20001, basis: "", from: "their rules", likely: 20000 }, conditions: [{ rule: "Must serve Monterey County", state: "if", text: "It would.", facts: ["f"], who: "rsf" }] })] });
    expect(o.budget!.lines[0].what).toBe("School gym"); expect(o.openings[0].conditions.some((c) => c.rule === "Big enough for this grant" && c.state === "unknown")).toBe(true); expect(o.parts.find((p) => p.key === "money")!.why).not.toMatch(/\$20,000\b/);
    expect(finishOne(o, T).openings[0].conditions.filter((c) => c.rule === "Big enough for this grant")).toHaveLength(1);
  });
  it("tells being ready to ask from being ready to do it", () => {
    const o = make({ how: "grant", openings: [open({ person: { name: "Ana Reyes", title: "Program Officer", email: "ana@kelpfund.example", url: "" }, conditions: [{ rule: "Audit on file", state: "unknown", text: "Nobody knows.", facts: [], who: "rsf" }] })] }), r = readiness(o); expect(r.ask.ok).toBe(true); expect(r.act.ok).toBe(false); expect(r.act.left).toContain("Audit on file");
  });
  it("shows the score that decides, not another one", () => { const o = make({ how: "grant", title: "Operating support", lens: "usual" }), q = quality(o, [o]); expect(q.of).toBe(12); expect(q.need).toBe(7); expect(q.level === "Generic").toBe(!(q.got >= q.need && q.marks.evidence.n > 0 && q.marks.specificity.n > 0)); });
});

describe("what RSF needs, and help that already exists", () => {
  const page = { url: "https://saltmarsh.example/interns", read: T, text: "Saltmarsh College Bridge Internships. The college pays students $18 an hour for 120 hours at a local nonprofit. We are looking for nonprofit host sites for spring. Submit a host site form by February 2. Contact Ilsa Verrow, Internship Coordinator." };
  const raw = { name: "Bridge Internships", gives: "A student intern paid by the college for 120 hours.", quote: "The college pays students $18 an hour for 120 hours at a local nonprofit", who: "Local nonprofits", who_quote: "at a local nonprofit", how: "Submit a host site form.", how_quote: "Submit a host site form by February 2", when: "February 2", asks: "Nonprofit host sites for spring", asks_quote: "We are looking for nonprofit host sites for spring", person: "Ilsa Verrow", title: "Internship Coordinator" };
  const help = (o: Partial<Help> = {}): Help => ({ ...(provenHelp(raw, page, "people", "Saltmarsh College", "h1") as Help), ask: "Ask Ilsa Verrow.", hours: [1, 3], doubt: "", marks: { real: 2, open: 2, here: 2, worth: 2, small: 2 }, tie: null, ...o });
  it("keeps an offer only in the giver's own words", () => {
    expect(provenHelp(raw, page, "people", "Saltmarsh College", "h1")).toMatchObject({ demand: "asking", when: "February 2", person: { name: "Ilsa Verrow" } });
    expect(provenHelp({ ...raw, asks_quote: "They need hosts badly" }, page, "people", "Saltmarsh College", "h1")).toMatchObject({ demand: "standing", asks: "" });
    expect(provenHelp({ ...raw, gives: "Ten interns for 400 hours." }, page, "people", "Saltmarsh College", "h1")).toEqual({ why: "number is not in the quotes" });
    expect(provenHelp({ ...raw, who_quote: "", how_quote: "" }, page, "people", "Saltmarsh College", "h1")).toEqual({ why: "does not say who may use it or how" });
  });
  it("shows a modest saving only when a need has nothing better", () => { const m = (worth: number) => ({ real: 2, open: 2, here: 2, worth, small: 2 }), bus = help({ id: "bus", need: "rides", name: "Bus Hire", url: "https://bus.example/a", marks: m(1) }), van = help({ id: "van", need: "rides", name: "Van Loan", url: "https://van.example/a", marks: m(2) }); expect(pickHelp([bus], shapeWants({})).map((h) => h.id)).toEqual(["bus"]); expect(pickHelp([bus, van], shapeWants({})).map((h) => h.id)).toEqual(["van"]); });
  it("does not take a rule for applicants as a call for partners, or an endowment as help", () => { expect(asking("Organizations seeking funding should have a clear plan.")).toBe(false); expect(asking("If you are looking for a grant, start here.")).toBe(false); expect(asking("We are seeking nonprofits to host our students.")).toBe(true); expect(recheck([help({ demand: "asking", quotes: [{ said: "Organizations seeking funding should have a plan.", of: "asks" }] })])[0].demand).toBe("standing"); expect(recheck([help({ need: "intros", gives: "An endowed fund held in perpetuity." })])).toEqual([]); });
  it("lists a program once however it is spelled, and at most two from one place", () => { const at = (id: string, name: string, org: string, url: string) => help({ id, name, org, url }), got = pickHelp([at("a", "Youth Free Fare", "Saltmarsh Transit", "https://saltmarshtransit.example/fares"), at("b", "Free Fare for Youth", "Saltmarsh Metro District", "https://www.saltmarshtransit.example/youth"), at("c", "Host an Intern", "Saltmarsh College", "https://saltmarsh.example/host"), at("d", "Work Study Employers", "Saltmarsh College", "https://careers.saltmarsh.example/ws"), at("e", "Service Learning", "Saltmarsh College", "https://saltmarsh.example/sl")], shapeWants({})); expect(got.map((h) => h.id).filter((i) => i === "a" || i === "b")).toHaveLength(1); expect(got.filter((h) => "cde".includes(h.id))).toHaveLength(2); });
  it("does not call a form or a campus shuttle a find", () => { const form = "Submit a request to rent a gym."; expect(provenHelp({ ...raw, asks_quote: "Submit a host site form" }, { ...page, text: page.text + form }, "people", "Saltmarsh College", "h1")).toMatchObject({ demand: "standing" }); expect(pickHelp([help({ marks: { real: 2, open: 1, here: 2, worth: 1, small: 2 } })], shapeWants({}))).toEqual([]); });
  it("never turns a guess about RSF into a need", () => { const w = shapeWants(undefined); expect(w.needs).toEqual({}); expect(wantLines(w).join(" ")).toMatch(/has not said whether it needs/); expect(wantLines(w).join(" ")).not.toMatch(/needs most/); expect(shapeWants({ needs: { rides: "most", made_up: "most", people: "huge" } }).needs).toEqual({ rides: "most" }); });
  it("looks for what RSF needs most first and leaves out what it does not want", () => { const w = shapeWants({ needs: { rides: "most", money: "no" } }); expect(toFind(w)[0]).toBe("rides"); expect(toFind(w)).not.toContain("money"); expect(pickHelp([help(), help({ id: "h2", need: "rides", org: "B", name: "Van Loan", url: "https://b.example/vans" }), help({ id: "h3", need: "money", org: "C" })], w).map((h) => h.id)).toEqual(["h2", "h1"]); });
  const chance = (o: Partial<Chance>): Chance => ({ id: "n", kind: "place", org: "A", where: "", text: "", need: "", quote: "", url: "", read: "", day: "2026-11-01", person: null, title: "", add: "", helps: "", ask: "", to: "", payers: [], hours: [1, 2], marks: { real: 2, fit: 2, need: 1, small: 2, leads: 2 }, doubt: "", site: null, tie: null, ...o });
  const two = { real: 2, fit: 2, need: 2, small: 1, leads: 1 };
  it("puts a group that asks ahead of a new building nobody asked about", () => {
    expect(demandOf(chance({}))).toBe("maybe"); expect(demandOf(chance({ need: "Money for a new roof" }))).toBe("maybe"); expect(demandOf(chance({ need: "Coaches", marks: two }))).toBe("asking"); expect(demandOf(chance({ way: "Apply online" }))).toBe("standing"); expect(demandOf(chance({ kind: "leader" }))).toBe("opening");
    const xs = [..."abcde"].map((k) => chance({ id: k, org: k + "org" })), got = pick([...xs, chance({ id: "z", org: "Z", need: "Coaches", marks: two })]); expect(got[0].id).toBe("z"); expect(got).toHaveLength(4);
  });
  it("lets RSF's own word decide what to start with", () => {
    const w = shapeWants({}), items = [ofHelp(help(), w), ofHelp(help({ id: "h2", org: "B" }), w), ofChance(chance({}))], said = (o: Partial<Opinion>): Opinion => ({ id: "h1", title: "", marks: {}, result: null, note: "", by: "R", day: T, ...o });
    expect(startHere(items, []).help.map((i) => i.id)).toEqual(["h1", "h2"]); expect(startHere(items, []).youth).toEqual([]); expect(startHere(items, [said({ marks: { act: false } })]).help.map((i) => i.id)).toEqual(["h2"]); expect(startHere(items, [said({ id: "h2", marks: { act: true } })]).help[0].id).toBe("h2");
    const t = tally([said({ marks: { useful: true, fresh: false }, result: "met" })]); expect(t.marks.map((m) => [m.yes, m.of])).toEqual([[0, 1], [1, 1], [0, 0], [0, 0]]); expect(t.results.slice(0, 3).map((r) => r.n)).toEqual([1, 1, 1]);
  });
  it("reads how charities are chosen only when the page says so", () => {
    const text = "Kelp Classic. Each year local charities apply to receive the proceeds. Gold sponsor $2,500. Proceeds help the Kelp Clinic.", ev = (helps: object) => provenEvent({ helps, levels: [{ name: "Gold sponsor", price: 2500, quote: "Gold sponsor $2,500" }, { name: "Gold sponsor", price: 9000, quote: "Gold sponsor $2,500" }] }, { url: "u", text });
    expect(ev({ text: "Charities can apply.", quote: "local charities apply to receive the proceeds", open: true }).helps!.open).toBe(true); expect(ev({ text: "It helps the clinic.", quote: "Proceeds help the Kelp Clinic", open: true }).helps!.open).toBe(false); expect(ev({}).levels).toHaveLength(1); expect(ev({}).helps).toBeNull();
  });
});
