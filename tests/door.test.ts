import { describe, expect, it } from "vitest";
import type { Fact, Gate } from "@/domain/facts";
import { bare, gives, guard, homeCounty, nextMove, opens, UNREAD, windows } from "@/domain/door";
import { finish, LETTER, nextDate, standing } from "@/domain/settle";
import { trace } from "@/domain/ties";
import { doors } from "@/intel/site";
import { isPerson, local } from "@/intel/irs";

// Every wrong verdict found by hand on December 22, 2026, with the words that were on file when the engine got it wrong.
const T = "2026-12-22", RSF = "RSF is based in Santa Cruz, serves Santa Cruz County and draws athletes from Monterey County.";
const fact = (id: string, text: string, x: Partial<Fact> = {}): Fact => ({ id, kind: "rule", text, quote: text, url: "https://a.org", read: T, from: "page", data: {}, ...x }), pass = (rule: string, x: Partial<Gate> = {}): Gate => ({ rule, state: "pass", reason: "ok", facts: [], ...x });
const org = (name: string, x: Partial<Parameters<typeof guard>[0]> = {}) => ({ name, kind: "company", site: null as string | null, facts: [] as Fact[], gates: [] as Gate[], past: { count: 0, local: 0 }, ...x });

describe("verdicts that were wrong", () => {
  it("Kaiser Permanente Santa Cruz follows Kaiser's invitation rule", () => {
    const parent = org("Kaiser Permanente National Community Benefit", { site: "https://about.kaiserpermanente.org/expertise-and-impact/healthy-communities", facts: [fact("f49", "Grantmaking is currently by invitation only.", { kind: "apply" })], gates: [{ ...pass("Applications accepted"), state: "fail", how: "invited", facts: ["f49"] }] });
    const branch = org("Kaiser Permanente Santa Cruz", { site: "https://about.kaiserpermanente.org/", facts: [fact("fb", "Our local grants respond to community needs.", { kind: "focus" })], gates: [pass("How to ask", { how: "step", step: LETTER, reason: "They publish no way to apply, and nothing says they turn requests away." })] });
    const g = guard(branch, [parent, branch], RSF); expect(standing(g, T).text).toBe("Invitation only"); expect(nextMove(g, T).kind).toBe("intro"); expect(g.some((x) => x.step === LETTER)).toBe(false);
    const own = { ...branch, facts: [...branch.facts, fact("x", "Apply online for a Santa Cruz grant.", { kind: "apply" })] }; expect(standing(guard(own, [parent, own], RSF), T).text).not.toBe("Invitation only");
  });
  it("Morgan State University is a partner, not a funder", () => {
    const f = [fact("a", "Morgan State University was awarded nearly $3 million in federal funding.", { kind: "news" }), fact("b", "Morgan's culture of giving was highlighted with a $500,000 alumni gift.", { kind: "news" })]; expect(gives(f, { count: 0 })).toBe(false);
    const g = guard(org("Morgan State University", { facts: f, routes: [{ path: ["RSF", "Morgan State University"], state: "documented", way: "direct", note: "", urls: [] }] }), [], RSF); expect(standing(g, T).key).toBe("no"); expect(nextMove(g, T).why).toContain("partner, not a funder");
  });
  it("TNT sells a way to raise money", () => {
    const f = [fact("a", "Non-profit groups can use TNT Fireworks stands and tents to raise funds."), fact("b", "Request more information.", { kind: "apply" }), fact("c", "Profits are determined by sales volume."), fact("s", "Marina Soccer Association names TNT as a sponsor.", { kind: "sponsor" })];
    expect(guard(org("TNT", { facts: f }), [], RSF).at(-1)).toMatchObject({ state: "fail", reason: expect.stringContaining("not a gift") });
  });
  it("a community foundation for another county is not a local funder", () => {
    expect(homeCounty("Community Foundation for San Benito County", RSF)).toBe("San Benito"); for (const ok of ["Community Foundation Santa Cruz County", "Community Foundation for Monterey County", "Silicon Valley Community Foundation", "Orange Grove Family Fund"]) expect(homeCounty(ok, RSF)).toBeNull();
    expect(standing(guard(org("Community Foundation for San Benito County", { past: { count: 4, local: 13 } }), [], RSF), T).key).toBe("no");
  });
  it("Greenberg opens on January 1, so it is a date and not a no", () => {
    const f = [fact("f5", "Submissions are accepted from January 1st to March 1st.", { kind: "deadline" })], g = finish(windows([pass("Program area"), { ...pass("Open submission dates", { facts: ["f5"] }), state: "fail" }], f, T), f, [], [], T);
    expect(standing(g, T).text).toBe("Opens Jan 1"); expect(nextMove(g, T)).toMatchObject({ kind: "revisit", verb: "Come back on January 1, 2027" }); expect(opens("Contributions are primarily by invitation.", T)).toBeNull();
  });
});
describe("what must still come through", () => {
  it("keeps a local program that takes applications", () => {
    const f = [fact("g", "Grants of $500 to $25,000 for youth running programs in Monterey County.", { kind: "amount", data: { amount: "range", min: 500, max: 25000 } }), fact("d", "Applications are accepted from March 1 to May 1.", { kind: "deadline" }), fact("p", "Apply online.", { kind: "apply" })];
    const c = org("Big Sur Marathon Foundation", { site: "https://www.bigsurmarathon.org", facts: f, gates: [pass("Place served", { how: "proof" })], past: { count: 4, local: 8 } }); expect(guard(c, [c], RSF)).toEqual(c.gates); expect(gives(f, { count: 0 })).toBe(true);
  });
  it("keeps a business that sponsors its neighbours", () => { expect(gives([fact("s", "Girls Inc names Driscoll's as a sponsor.", { kind: "sponsor" }), fact("o", "We grow berries.", { kind: "focus" })], { count: 0 })).toBe(true); expect(gives([fact("o", "We donate to local youth organizations.", { kind: "focus" })], { count: 0 })).toBe(true); });
  it("does not add its own answers twice", () => { const c = org("Community Foundation for San Benito County"), once = guard(c, [], RSF); expect(guard({ ...c, gates: once }, [], RSF)).toEqual(once); expect(bare(once)).toEqual([]); });
});
describe("not knowing is said out loud", () => {
  it("never reads a blocked site as publishing nothing", () => {
    const g = guard(org("Pebble Beach Company Foundation", { site: "https://pebblebeach.com", unread: "it refused the request", past: { count: 28, local: 78 }, gates: [pass("Place served"), pass("How to ask", { how: "step", step: LETTER, reason: "They publish no way to apply, and nothing says they turn requests away." })] }), [], RSF);
    expect(g.at(-1)).toMatchObject({ step: UNREAD }); expect(JSON.stringify(g)).not.toContain("publish no way"); expect(nextMove(g, T).kind).toBe("confirm");
  });
});
describe("one action each", () => {
  it("asks for the invitation before it mentions a date", () => { expect(nextMove([pass("Community Grants by invitation", { how: "step", step: "Ask whether an Impact Profile opens a route." }), pass("Next cycle", { how: "date", day: "2027-02-01", edge: "opens", whole: true })], T)).toMatchObject({ kind: "intro", text: "Ask whether an Impact Profile opens a route. Look again in February 2027." }); });
  it("gives a deadline when the door is open", () => { expect(nextMove([pass("When to apply", { how: "date", day: "2027-01-15", edge: "closes" })], T)).toMatchObject({ kind: "apply", verb: "Apply by January 15, 2027" }); });
  it("never says apply without a published way in", () => { expect(nextMove([], T).kind).toBe("confirm"); expect(nextMove([pass("Place served", { how: "proof", reason: "Eight grants went to Monterey County." })], T).kind).toBe("confirm"); expect(nextMove([pass("Applications accepted", { how: "proof", reason: "Apply online any time." })], T)).toMatchObject({ kind: "apply", verb: "Apply now" }); });
  it("puts a question about RSF first", () => { expect(nextMove([{ ...pass("Two seasons played"), state: "unresolved", step: "Ask Reggie how many NFL seasons count." }, pass("When", { how: "date", day: "2027-02-24", edge: "closes" })], T)).toMatchObject({ kind: "confirm" }); });
});
describe("who counts as a way in", () => {
  const grant = (to: string, purpose = "") => ({ to, amount: 1000, url: "u", youth: true, purpose });
  it("never sends anyone to a student who got a scholarship", () => { expect(isPerson("Lizbeth Topete", "college scholarship")).toBe(true); expect(isPerson("Cabrillo College Foundation", "scholarship")).toBe(false); expect(isPerson("Digital Nest", "youth workforce")).toBe(false); });
  it("does not call a news story an introduction", () => {
    const r = trace({ name: "Community Foundation Santa Cruz County", people: [], grants: [grant("Santa Cruz Local")], namedBy: [] }, [{ name: "Santa Cruz Local", kind: "org", text: "The news outlet featured founder Reggie Stephens in an article on Juneteenth.", url: "u", from: "site", sure: true }], new Map()); expect(r.every((x) => x.way === "lead")).toBe(true);
  });
  it("tells the two Live Oaks apart by ZIP", () => { expect(local("Live Oak", "95953")).toBe(false); expect(local("Live Oak", "95062")).toBe(true); expect(local("Live Oak")).toBe(false); expect(local("Salinas")).toBe(true); });
});
describe("following a site to its grants page", () => {
  const l = (url: string, text: string) => ({ url: "https://www.bigsurmarathon.org" + url, text });
  it("prefers the grants page to the page selling sponsorships", () => { expect(doors([l("/our-sponsors/sponsorship-opportunities/", "Sponsorship Opportunities"), l("/about/grants/", "Grants"), l("/news/grants-awarded/", "2024 grants awarded"), l("/races/", "Races")], "https://www.bigsurmarathon.org", new Set(), 1).map((x) => x.text)).toEqual(["Grants"]); });
  it("uses the published date over last year's", () => { const f = [fact("a", "Impact applications are due March 20, 2026.", { kind: "deadline", data: { day: "2026-03-20", program: "Impact" } }), fact("b", "Impact grant requests are due March 19, 2027.", { kind: "deadline", data: { day: "2027-03-19", program: "Impact Grants" } }), fact("c", "Impact grants up to $50,000.", { kind: "amount", data: { program: "Impact" } }), fact("d", "Impact Grants.", { kind: "focus", data: { program: "Impact Grants" } })]; expect(nextDate(f, [], T, ["c", "d"])).toMatchObject({ day: "2027-03-19", sure: true }); });
  it("goes on to each program the grants page lists", () => { const n = (u: string, text: string) => ({ url: "https://www.nflfoundation.org/applications/grant_programs" + u, text }); expect(doors([n("/view/11", "Find Out More"), n("", "Grant Programs"), { url: "https://www.nflfoundation.org/blog/x", text: "Our blog" }], ["https://www.nflfoundation.org/", "https://www.nflfoundation.org/applications/grant_programs"], new Set(["https://www.nflfoundation.org/applications/grant_programs"]), 6).map((x) => x.text)).toEqual(["Find Out More"]); });
});
