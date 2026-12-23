import { describe, expect, it } from "vitest";
import { pickHelp, recheck, spares, spread, type Help } from "@/domain/help";
import { startHere, type Item, type Opinion } from "@/domain/lanes";
import { lean, tagsOf, verdict } from "@/domain/learn";
import { shapeWants, wantLines } from "@/domain/wants";
import { compare, costOf, plans, solves, wayOf, WAYS } from "@/domain/ways";

const help = (o: Partial<Help>): Help => ({ id: "h1", need: "people", org: "Sample College", name: "Intern Program", gives: "A paid student intern at no cost to the host", who: "Nonprofits", how: "Fill in the form", when: "", asks: "", quotes: [{ said: "Interns are provided at no cost to host sites", of: "gives" }], url: "https://sample.example.edu/interns", read: "2026-12-23", demand: "standing", person: null, ask: "Ask the office", hours: [1, 3], doubt: "", marks: { real: 2, open: 2, here: 2, worth: 2, small: 2 }, tie: null, ...o });

describe("ways to solve a need", () => {
  it("files a find by its own words, and by how it was searched only when they say nothing", () => {
    expect(wayOf(help({}), "people")?.key).toBe("interns");
    expect(wayOf(help({ name: "Neighbor Hands", gives: "Somebody to help you", way: "teams" }), "people")?.key).toBe("teams");
    expect(wayOf(help({ name: "Neighbor Hands", gives: "Somebody to help you" }), "people")).toBeNull();
  });
  it("gives every need at least four ways, each with its own key", () => { for (const ws of Object.values(WAYS)) { expect(ws.length).toBeGreaterThan(3); expect(new Set(ws.map((w) => w.key)).size).toBe(ws.length); } });
  it("never guesses a price", () => {
    expect(costOf(help({}))).toBe("Free"); expect(costOf(help({ gives: "A student intern", quotes: [{ said: "The college covers the wages of each student", of: "gives" }] }))).toBe("Free"); expect(costOf(help({ gives: "Rooms for groups", quotes: [{ said: "Rental rates depend on the room", of: "gives" }] }))).toBe("Costs something");
    expect(costOf(help({ gives: "Rooms for groups", quotes: [{ said: "Rooms are open to groups", of: "gives" }] }))).toBe("They do not say"); expect(costOf(help({ need: "money", gives: "A grant of $5,000" }))).toBe("Pays RSF");
  });
  it("puts the one that asks least of RSF first, and says what was not found", () => {
    const easy = help({}), heavy = help({ id: "h2", org: "Sample Corps", name: "AmeriCorps members", gives: "A full-time member for a year", quotes: [{ said: "Host a member for a year", of: "gives" }], hours: [20, 60] });
    const p = compare("people", "Staff", [heavy, easy], WAYS.people, (h) => wayOf(h, "people")); expect(p.first?.id).toBe("h1"); expect(p.rows.map((r) => r.label)).toEqual(["Student interns", "National service members"]); expect(p.none).toContain("Company volunteer days"); expect(p.why).toBe("Free. About 3 hours to get an answer. Lasts: a school term.");
  });
  it("does not send anybody to a closed door first", () => {
    const shut = help({ shut: "Applications are closed" }); expect(compare("people", "Staff", [shut], WAYS.people, (h) => wayOf(h, "people")).first).toBeNull();
    expect(compare("people", "Staff", [shut, help({ id: "h2", name: "Pro bono help", gives: "A free consultant", hours: [3, 9] })], WAYS.people, (h) => wayOf(h, "people")).first?.id).toBe("h2");
  });
  it("shows a problem RSF wrote on its own, even with nothing found", () => {
    const own = "Nobody does the books", mine = help({ id: "h3", for: own, way: "Volunteer accountant" }), ps = plans([mine, help({})], [{ text: own, ways: ["Volunteer accountant", "Shared bookkeeper"] }, { text: "No storage", ways: ["Lent space"] }], (w) => w, ["people"]);
    expect(ps.map((p) => p.key)).toEqual([own, "No storage", "people"]); expect(ps[0].rows[0].help?.id).toBe("h3"); expect(ps[0].none).toEqual(["Shared bookkeeper"]); expect(ps[1].first).toBeNull(); expect(ps[2].rows.map((r) => r.help?.id)).toEqual(["h1"]);
  });
  it("counts gear from a money search as gear", () => { const kit = help({ need: "money", via: "national", gives: "Free flag football kits" }); expect(solves(kit, "gear")).toBe(true); expect(solves(kit, "money")).toBe(false); });
  it("keeps one of each way before a second of the same", () => {
    const xs = Array.from({ length: 8 }, (_, i) => help({ id: `i${i}`, name: `Program ${"abcdefgh"[i].repeat(4)}`, url: `https://sample${i}.edu`, org: `College ${i}` })), odd = help({ id: "odd", name: "Volunteer day", gives: "A company volunteer team for a day", url: "https://sampleco.com", org: "Sample Co", marks: { real: 2, open: 2, here: 1, worth: 2, small: 1 } });
    expect(pickHelp([...xs, odd], shapeWants({}), 6, (h) => wayOf(h, h.need)?.key ?? "").map((h) => h.id)).toContain("odd"); expect(pickHelp([...xs, odd], shapeWants({})).map((h) => h.id)).not.toContain("odd");
  });
  it("keeps up to four problems, and passes them to the search as they were written", () => { const w = shapeWants({ problems: "We have no van\nshort\nNobody does the books" }); expect(w.problems).toEqual(["We have no van", "Nobody does the books"]); expect(wantLines(w).join(" ")).toContain("A problem it wants solved: We have no van"); });
});
describe("new channels", () => {
  it("does not call a plain grant a deal, or a private fund public money", () => {
    const x = (o: Partial<Help>) => recheck([help({ need: "money", ...o })])[0].via;
    expect(x({ via: "deals", gives: "A share of sales, 20 percent, on one night" })).toBe("deals"); expect(x({ via: "deals", name: "Community grant", gives: "A grant", quotes: [{ said: "We give grants to local groups", of: "gives" }] })).toBeUndefined();
    expect(x({ via: "local", org: "City of Sampleton", gives: "Grants" })).toBe("local"); expect(x({ via: "local", org: "Sample County Community Foundation", gives: "Grants" })).toBeUndefined();
  });
});
describe("learning from what RSF said", () => {
  const said = (id: string, marks: Opinion["marks"], result: Opinion["result"], tags?: string[]): Opinion => ({ id, title: id, marks, result, note: "", by: "Sam", day: "2026-12-01", tags }), item = (id: string, sort: string, who = id, points = 50): Item => ({ id, lane: "help", title: id, who, why: "", ask: "", hours: [1, 2], demand: "standing", points, view: "help", sort });
  it("counts what happened above what somebody thought", () => { expect(verdict({ marks: { act: true }, result: null })).toBe(1); expect(verdict({ marks: {}, result: "funded" })).toBe(2); expect(verdict({ marks: { act: true, useful: true }, result: "no" })).toBeCloseTo(0.6); });
  it("needs two answers before a whole sort moves, and one for the same group", () => {
    const t = (i: Item) => tagsOf(i), a = item("a", "people interns"), b = item("b", "people interns"), c = item("c", "people interns"), tags = { a: t(a), b: t(b), c: t(c) };
    expect(lean([said("a", { act: true, useful: true }, null)], tags)("c", t(c))).toBeNull();
    const n = lean([said("a", { act: true, useful: true }, null), said("b", { useful: true }, "met")], tags)("c", t(c)); expect(n!.n).toBeGreaterThan(1); expect(n!.why).toBe("Moved up. RSF liked 2 of 2 of this sort.");
    const same = item("d", "people teams", "a"); expect(lean([said("a", { act: false, useful: false }, "no")], tags)("d", t(same))!.n).toBeLessThan(0);
  });
  it("remembers the sort of a find that is no longer on the list", () => { const tags = ["sort:deals", "lane:money"]; expect(lean([said("gone1", { act: true }, "funded", tags), said("gone2", { act: true }, "met", tags)], {})("new", ["sort:deals", "lane:money"])!.n).toBeGreaterThan(3); });
  it("never moves anything by more than twelve, or lets an answer move its own find", () => {
    const tags = ["sort:x", "lane:help", "org:y"], many = Array.from({ length: 30 }, (_, i) => said(`s${i}`, { act: true, useful: true }, "funded", tags)); expect(lean(many, {})("new", tags)!.n).toBe(12); expect(lean(many, {})("s0", tags)).toBeNull();
  });
  it("leaves the order alone when nobody has said anything", () => { expect(startHere([item("a", "x", "a", 60), item("b", "x", "b", 50)], []).help.map((i) => i.id)).toEqual(["a", "b"]); });
});

describe("where a find belongs", () => {
  const money = (o: Partial<Help>) => help({ need: "money", via: "national", ...o });
  it("files gear and people under what they give, not under the money search that found them", () => {
    expect(recheck([money({ gives: "Free donated sports equipment for two years", quotes: [] })])[0].need).toBe("gear");
    const host = recheck([money({ via: "local", org: "Sample State University", gives: "Hosts get student fellows for 12 hours a week", quotes: [] })])[0]; expect(host.need).toBe("people"); expect(host.via).toBeUndefined();
    expect(recheck([money({ gives: "Grants of up to $5,000 for equipment", quotes: [] })])[0].need).toBe("money");
  });
  it("takes a private fund off the public list before the best are picked", () => { expect(recheck([money({ via: "local", org: "Sample County Foundation", gives: "Grants for local groups" })])[0].via).toBeUndefined(); expect(recheck([money({ via: "local", org: "City of Sample", gives: "Grants for local groups" })])[0].via).toBe("local"); });
  it("does not call something a chance when the page never says it is free or paid", () => {
    expect(recheck([help({ need: "learning", name: "Talent camp", gives: "Athletes can be evaluated at camps", quotes: [{ said: "Athletes can be evaluated at camps", of: "gives" }] })])).toHaveLength(0);
    expect(recheck([help({ need: "learning", name: "Tutoring", gives: "Free tutoring for students" })])).toHaveLength(1);
  });
  it("gives one organization two places at most, on different needs first, and never cuts an answer to RSF's own problem", () => {
    const m = { real: 2, open: 2, here: 2, worth: 2, small: 2 } as Help["marks"], one = (id: string, o: Partial<Help>) => help({ id, org: "Sample Fund", url: "https://sample.example/a", marks: m, ...o });
    const got = spread([one("a", { need: "money" }), one("b", { need: "money" }), one("c", { need: "people", gives: "Retired bookkeepers visit twice a month for free" }), one("d", { need: "money", for: "No one does the books" }), one("e", { need: "gear", org: "Other", url: "https://other.example/b" })], (x, y) => x === y).map((h) => h.id);
    expect(got).toEqual(["a", "c", "d", "e"]);
  });
});

describe("small things that checked out", () => {
  const same = (x: string, y: string) => x === y, m = (worth: number, open = 2) => ({ real: 2, open, here: 2, worth, small: 2 }) as Help["marks"], one = (id: string, o: Partial<Help>) => help({ id, name: `${id} ${id}`, org: `Place ${id}`, gives: `Something small number ${id}`, url: `https://${id}.example/a`, marks: m(1), ...o });
  it("keeps them, and leaves out closed doors, loans, our own ideas and anything RSF cannot use", () => {
    expect(spares([one("bus", {}), one("shut", { shut: "Applications are closed" }), one("loan", { gives: "A bridge loan for nonprofits" }), one("idea", { demand: "opening" }), one("no", { marks: m(2, 0) })], [], same).map((h) => h.id)).toEqual(["bus"]);
  });
  it("does not repeat the main list, and gives one place two lines at most", () => {
    const club = (id: string, gives: string) => one(id, { name: gives, org: "Sample Club", url: "https://club.example/" + id, gives });
    expect(spares([one("a", {}), club("b", "Tickets to raffle"), club("c", "A meeting room"), club("d", "Free printing")], [one("a", {})], same).map((h) => h.id)).toEqual(["b", "c"]);
    expect(spares([club("e", "Money for posters about buses"), club("f", "Paper for posters"), { ...club("g", "Free bus rides for students"), need: "learning" }], [], same).map((h) => `${h.id} ${h.need}`)).toEqual(["e people", "g rides"]);
  });
});

describe("the comparison looks at everything that checked out", () => {
  const same = (h: Partial<Help>) => help({ need: "rides", quotes: [], ...h });
  it("knows a part payment and a printed price from free help", () => {
    expect(costOf(same({ gives: "Nonprofits get $5,000 for each vehicle to buy a new electric van" }))).toBe("Pays part of it");
    expect(costOf(same({ need: "learning", gives: "Groups of ten get tickets starting at $21 per ticket" }))).toBe("Costs something");
  });
  it("counts a restaurant night as a way to raise money, and a job program before a plain internship", () => {
    const night = help({ need: "money", via: "deals", gives: "A group gets 20% of the evening" }); expect(solves(night, "money")).toBe(true); expect(wayOf(night, "money")?.key).toBe("deals");
    expect(solves(help({ need: "money", via: "sponsor", gives: "Sponsors local events" }), "money")).toBe(false);
    expect(wayOf(help({ name: "Work Experience Internship", gives: "The county covers the wages of an intern" }), "people")?.key).toBe("placed");
  });
  it("puts a plain grant with the money, but leaves a service club with the introductions", () => {
    const g = (o: Partial<Help>) => recheck([help({ need: "intros", gives: "Small groups can get a grant of $10,000", quotes: [], ...o })])[0].need; expect(g({ org: "Sample County Fund" })).toBe("money"); expect(g({ org: "Rotary Club of Sample" })).toBe("intros");
  });
  it("leaves out finds that fit no way once there are real ways to compare", () => {
    const xs = [same({ id: "a", name: "Bus day", gives: "A bus for a field trip" }), same({ id: "b", name: "Van share", gives: "Borrow a van" }), same({ id: "c", name: "Odd thing", gives: "Something else" })]; expect(compare("rides", "Rides", xs, WAYS.rides, (h) => wayOf(h, "rides")).rows.map((r) => r.help!.id).sort()).toEqual(["a", "b"]);
  });
});
