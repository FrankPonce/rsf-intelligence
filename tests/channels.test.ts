import { describe, expect, it } from "vitest";
import { choices } from "@/domain/answers";
import { fromFederal, fromState, holders, packages, priced, prospects, sure } from "@/domain/channels";
import { combine } from "@/domain/combine";
import { corrected } from "@/domain/correct";
import type { Fact } from "@/domain/facts";
import { abroad, agencyOnly, best, doorway, easy, oldNews, recheck, shutNow, type Help } from "@/domain/help";
import { ofHelp, startHere, topThree, type Item } from "@/domain/lanes";
import { clip } from "@/domain/opportunity";
import type { Review } from "@/domain/quality";
import { celebration, timely, type Signal } from "@/domain/signals";
import { past } from "@/domain/ties";
import { restsOn, shapeWants } from "@/domain/wants";
import { LISTS } from "@/intel/web";
import { holds, linkKey, pass } from "@/proxy";
import { carry } from "@/research/fetch";
import { spell } from "@/domain/research";

const today = "2026-12-23";
describe("public lists", () => {
  const state = { PortalID: 7, Status: "active", ApplicantType: "Nonprofit; Public Agency", Title: "Youth sports in parks", Purpose: "Pays for after-school sport", GrantURL: "https://grants.example.gov/7", ApplicationDeadline: "2027-02-01 00:00", ContactInfo: "email: desk@example.gov" };
  it("keeps an open state grant a charity may ask for, and nothing else", () => {
    expect(fromState(state, today)).toMatchObject({ id: "ca-7", closes: "2027-02-01", url: "https://grants.example.gov/7", contact: "desk@example.gov" });
    for (const bad of [{ ApplicantType: "Public Agency" }, { ApplicationDeadline: "2026-12-01 00:00" }, { Status: "closed" }, { Title: "Culvert repair", Purpose: "Pipes" }]) expect(fromState({ ...state, ...bad }, today)).toBeNull();
  });
  it("reads who may apply for a federal one from its code", () => {
    const g = (id: string) => ({ id: 9, opportunityTitle: "Youth mentoring", synopsis: { applicantTypes: [{ id }], responseDate: "Mar 01, 2027 12:00:00 AM EST", synopsisDesc: "Mentoring for young people", awardCeiling: "50000", agencyName: "Sample Office" } });
    expect(fromFederal(g("12"), today)).toMatchObject({ amount: "Up to $50,000" }); expect(fromFederal(g("06"), today)).toBeNull();
  });
  it("adds up money one group holds for one program, and leaves out what has ended", () => {
    const row = (o: object) => ({ "Recipient Name": "SAMPLE COAST COLLEGE", "CFDA Number": "84.334", "Award Amount": 100, "End Date": "2028-01-01", Description: "x", generated_internal_id: "A", ...o });
    const h = holders([row({}), row({ "Award Amount": 300, "End Date": "2027-05-01" }), row({ "Recipient Name": "OLD COLLEGE", "End Date": "2025-01-01" }), row({ "Recipient Name": "ROADS", "CFDA Number": "20.205" })], today);
    expect(h).toHaveLength(1); expect(h[0]).toMatchObject({ org: "Sample Coast College", holds: { amount: 400, until: "2028-01-01", program: "GEAR UP college access" } });
  });
});
describe("golf sponsors", () => {
  it("copies prices as printed, whichever comes first", () => {
    const a = priced({ url: "https://a.example.org/golf", text: "Golf day 2026 in Aptos\n**$7,500 Presenting Sponsor**\nlunch for 4\n**$5,000 Cart Sponsor**\n$2,500 Dinner Sponsor" }, "Sample Classic", false, today);
    expect(a.map((p) => [p.name, p.price])).toEqual([["Presenting Sponsor", 7500], ["Cart Sponsor", 5000], ["Dinner Sponsor", 2500]]);
    const b = priced({ url: "https://b.example.org", text: "2026 golf, Salinas\nTee Sponsor: $400\nTeam Sponsor: $1,800" }, "B", false, today); expect(b.map((p) => p.price)).toEqual([400, 1800]);
  });
  it("skips old tournaments and ones somewhere else", () => {
    expect(priced({ url: "https://c.example.org", text: "2021 golf, Salinas\nTee Sponsor: $400" }, "C", false, today)).toEqual([]);
    expect(priced({ url: "https://c.example.org", text: "2026 golf, Tampa\nTee Sponsor: $400" }, "C", false, today)).toEqual([]);
  });
  it("sets RSF's own prices apart from everyone else's", () => {
    const p = (price: number, mine = false) => ({ event: "e", name: `N${price} Sponsor`, price, url: "https://a.example.org", mine }), b = packages([], [p(100), p(200), p(300), p(900), p(50, true)])!;
    expect([b.low, b.mid, b.top, b.ours.length]).toEqual([100, 300, 900, 1]); expect(packages([], [p(100)])).toBeNull();
  });
  it("ranks companies by what they were seen doing", () => {
    const g = (org: string, sponsors: string[], name = "Golf Day") => ({ org, name, type: null, sponsors, levels: [] }); const x = prospects([g("One", ["Acme Berries", "Solo Shop"]), g("Two", ["Acme Berries"])], []); expect(x[0].name).toBe("Acme Berries"); expect(x[0].events).toHaveLength(2);
  });
});
describe("a wrong contact is fixed whatever the score", () => {
  const fact = { id: "f1", kind: "apply", text: "Book a community room with Operations at rooms@fund.example.org", quote: "Operations books the community rooms", url: "https://fund.example.org/rooms", read: today, from: "page", data: {} } as Fact, review = { better: "Write to Operations about the room.", softer: "", wrong: [], step: "right" } as unknown as Review, x = { ask: "Ask Pat Doe about the community room.", person: { name: "Pat Doe", title: "Grants" }, funder: "Sample Fund" } as never;
  it("moves the question to the desk the page names", () => { expect(corrected({ wrong_contact: true, name: "Operations", ask: "Ask Operations about the community room.", why: "They book it", fact: "f1" }, x, [fact], review)?.person).toMatchObject({ name: "Operations", email: "rooms@fund.example.org", desk: true }); });
  it("changes nothing on a name no page backs up", () => { expect(corrected({ wrong_contact: true, name: "Robin Roe", ask: "Ask Robin Roe about it.", why: "", fact: "f1" }, x, [fact], review)).toBeNull(); expect(corrected({ name: "Operations", ask: "Ask Operations." }, x, [fact], review)).toBeNull(); });
});
describe("reasons to call", () => {
  const s = (o: Partial<Signal>): Signal => ({ id: "1", kind: "change", text: "", quote: "", url: "https://x.example.org", read: today, year: null, person: null, stated: true, ...o });
  it("tells a reason from background", () => {
    expect(timely(s({ text: "They opened a new youth grant program" }), today)).toBe(true); expect(timely(s({ text: "They won a workplace award" }), today)).toBe(false); expect(timely(s({ kind: "gives", text: "Gives to schools" }), today)).toBe(false);
    expect(timely(s({ text: "They launched a new program", when: "2024-01-01" }), today)).toBe(false); expect(timely(s({ kind: "interest", text: "A former coach" }), today)).toBe(false);
  });
  it("never assumes a birthday is being celebrated", () => {
    const page = (text: string) => [{ url: "https://x.example.org", text, read: today }]; expect(celebration(1977, 2027, page("Join us for our 50th anniversary gala this spring."))?.quote).toContain("50th anniversary"); expect(celebration(1977, 2027, page("Founded in 1977 by two friends."))).toBeNull();
  });
});
describe("small rules", () => {
  it("never cuts a word", () => { expect(clip("Ask whether residents qualify", 20)).toBe("Ask whether"); expect(clip("First one is done. Second goes on far too long", 30)).toBe("First one is done."); });
  it("knows a founder's old league without claiming anyone there", () => { const l = past("XFLO Foundation", [{ text: "Coach Doe is a former XFLO player.", url: "https://r.example.org" }], "Sam Doe"); expect(l?.way).toBe("step"); expect(l?.note).toContain("No one there is known"); expect(past("Harbor Fund", [{ text: "Coach Doe is a former XFLO player.", url: "https://r.example.org" }], "Sam Doe")).toBeNull(); });
  it("flags what only RSF can know, until RSF answers", () => { const none = shapeWants({}), yes = shapeWants({ needs: { places: "most" } }); expect(restsOn("Free indoor space for sessions", none)).toEqual(["places"]); expect(restsOn("Free indoor space for sessions", yes)).toEqual([]); expect(restsOn("A grant for Sunday training", none)).toEqual([]); expect(restsOn("", none, "rides")).toEqual(["rides"]); });
  it("says what each answer changes", () => { for (const k of ["gate", "route", "event", "sponsor"]) for (const c of choices(k, "Sample Fund")) expect(c.then.length).toBeGreaterThan(20); expect(choices("gate", "x").map((c) => c.value)).toEqual(["pass", "fail", "unresolved"]); });
  it("sends lists and resellers to the back", () => { expect(LISTS.test("californiabids.com")).toBe(true); expect(LISTS.test("schools.example.net")).toBe(false); });
});
const help = (o: Partial<Help>): Help => ({ id: "h", need: "money", org: "Org", name: "Program", gives: "gives", who: "", how: "", when: "", asks: "", quotes: [{ said: "x", of: "gives" }], url: "https://o.example.org", read: today, demand: "standing", person: null, ask: "Ask them.", hours: [1, 3], doubt: "", marks: { real: 2, open: 2, here: 2, worth: 2, small: 1 }, tie: null, ...o });
describe("better together", () => {
  const all = [help({ id: "room", need: "places", org: "Aptos Parks", gives: "Fields for groups" }), help({ id: "far", need: "places", org: "Tampa Hall", gives: "Rooms" }), help({ id: "gear", need: "gear", org: "Ball Bank" }), help({ id: "cash", org: "Sample Fund" }), help({ id: "guess", need: "people", org: "A College", demand: "opening" })], [c] = combine([{ name: "Sunday Sessions", what: "Free speed training" }], all, shapeWants({}), today);
  it("gives each part to somebody different and leaves out guesses", () => { expect(c.parts.map((p) => p.id)).toEqual(["room", "gear", "cash"]); expect(c.missing).toEqual(["Staff and volunteers"]); expect(c.open).toEqual(["Places to train and meet", "Equipment"]); expect(c.parts.every((p) => !p.asked)).toBe(true); });
  it("needs two groups, and respects a no", () => { expect(combine([{ name: "Sunday Sessions", what: "training" }], [all[0]], shapeWants({}), today)).toEqual([]); expect(combine([{ name: "Sunday Sessions", what: "training" }], all, shapeWants({ needs: { gear: "no" } }), today)[0].parts.some((p) => p.role === "gear")).toBe(false); });
});
describe("closed for now", () => {
  it("goes by the page's own words or its last date", () => {
    expect(shutNow("Our grant. The application period is now closed for 2026.", today)).toContain("closed for 2026"); expect(shutNow("Deadline: September 30, 2026", today)).toContain("September 30, 2026");
    expect(shutNow("Deadline: September 30, 2026. Next deadline: March 1, 2027", today)).toBe(""); expect(shutNow("Our office is closed on Sundays. Apply any time.", today)).toBe("");
  });
});
describe("three to start with", () => {
  it("takes one of each sort and puts unconfirmed needs lower", () => {
    const w = shapeWants({}), it1 = (o: Partial<Item>): Item => ({ id: "a", lane: "money", title: "t", who: "w" + (o.id ?? ""), why: "", ask: "", hours: [1, 2], demand: "standing", points: 60, view: "ideas", ...o }), s = startHere([it1({ id: "m" }), it1({ id: "k", lane: "know" }), ofHelp(help({ id: "room", need: "places", org: "P" }), w), ofHelp(help({ id: "tutor", need: "learning", org: "T" }), w)], []);
    expect(topThree(s).map((i) => i.id)).toEqual(["m", "k", "tutor"]);
  });
  it("calls a contract idea an idea", () => { expect(sure(help({ demand: "opening" }))).toBe(false); expect(sure(help({ demand: "standing" }))).toBe(true); });
});
describe("the sign-in link", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  it("stops working when the key changes or time runs out", () => { const c = pass("old-key", now); expect(holds(c, ["code", "old-key"], now)).toBe(true); expect(holds(c, ["code", "new-key"], now)).toBe(false); expect(holds(c, ["old-key"], now + 31 * 864e5)).toBe(false); expect(holds(c.replace(/^\d/, "9"), ["old-key"], now)).toBe(false); expect(holds(undefined, ["old-key"], now)).toBe(false); });
  it("can be given a last day", () => { process.env.RSF_LINK = "k"; process.env.RSF_LINK_UNTIL = "2026-12-22"; expect(linkKey(now)).toBeUndefined(); process.env.RSF_LINK_UNTIL = "2026-12-23"; expect(linkKey(now)).toBe("k"); delete process.env.RSF_LINK; delete process.env.RSF_LINK_UNTIL; });
});

describe("choosing the best of a channel", () => {
  const h = (org: string, name: string, marks: number[], gives: string, o: Partial<Help> = {}) => ({ id: org + name, need: "money", org, name, gives, who: "", how: "", when: "", asks: "", quotes: [{ said: gives, of: "gives" }], url: `https://${org.toLowerCase().replace(/ /g, "")}.example/${name.length}`, read: today, demand: "standing", person: null, ask: "", hours: [1, 3], doubt: "", marks: Object.fromEntries(["real", "open", "here", "worth", "small"].map((k, i) => [k, marks[i]])), tie: null, ...o }) as Help, same = (a: string, b: string) => a === b;
  const pick = (xs: Help[], taken: Help[] = []) => best(xs, taken, same).map((x) => x.name);
  it("puts strong ones first and fills the room with small sure ones that are money or goods", () => {
    expect(pick([h("Tern Bakery", "Gift cards", [2, 2, 2, 1, 2], "Donates gift cards for raffles"), h("Kelp Bank", "Sponsorship", [2, 2, 2, 2, 1], "Sponsors local events with cash"), h("Reef Lender", "Loan fund", [2, 2, 2, 1, 2], "A loan fund, repaid with interest"), h("Gull Tips", "Advice", [2, 2, 2, 1, 2], "Answers questions by email")])).toEqual(["Sponsorship", "Gift cards"]);
  });
  it("keeps an open call for proposals from an agency, though it names no sum", () => { const x = h("Tern Schools", "Proposals", [2, 2, 2, 1, 2], "Outside groups can propose to run programs"); expect(pick([x])).toEqual([]); expect(pick([{ ...x, via: "deliver" }])).toEqual(["Proposals"]); });
  it("shows one offer once, and a second from the same place only when it is nearly perfect", () => {
    const a = h("Heron Gear", "Core Program", [2, 2, 2, 2, 2], "Approved groups receive donated sports equipment, apparel and footwear for a handling fee"), b = h("Heron Gear", "Equipment Donation", [2, 2, 2, 2, 1], "Approved groups receive free donated equipment, apparel and footwear, paying a handling fee", { url: "https://herongear.example/other" });
    expect(pick([a, b])).toEqual(["Core Program"]);
    expect(pick([a, h("Heron Gear", "Coach grants", [2, 2, 2, 2, 1], "Pays cash toward referee clinics")])).toEqual(["Core Program", "Coach grants"]); expect(pick([a, h("Heron Gear", "Coach grants", [2, 1, 2, 2, 1], "Pays cash toward referee clinics")])).toEqual(["Core Program"]);
  });
  it("leaves out old news and pages for other countries, but keeps a form uploaded long ago", () => {
    expect(oldNews("https://a.example/newsroom/2022/12/giving/", today)).toBe(true); expect(oldNews("https://a.example/newsroom/2026/02/giving/", today)).toBe(false); expect(oldNews("https://a.example/wp-content/uploads/2023/01/form.pdf", today)).toBe(false);
    expect(abroad("https://a.example/cis_ru/community.html")).toBe(true); expect(abroad("https://a.example/en-us/community")).toBe(false); expect(abroad("https://a.example/giving")).toBe(false);
  });
  it("skips a federal grant whose title names somebody else", () => { const g = (opportunityTitle: string) => fromFederal({ id: 9, opportunityTitle, synopsis: { applicantTypes: [{ id: "12" }], responseDate: "Mar 01, 2027 12:00:00 AM EST", synopsisDesc: "For young people" } }, today); expect(g("Teams with Museums")).toBeNull(); expect(g("Youth Sport Access")).not.toBeNull(); });
  it("keeps asking for the same kind of file after a redirect, and drops every other header", () => { expect(carry({ accept: "text/html", authorization: "x" })).toEqual({ accept: "text/html" }); expect(carry()).toBeUndefined(); });
});
it("spells out names a tax return shortened, and leaves ordinary ones alone", () => { expect(spell("Calif State Univ Tern Bay")).toBe("California State University Tern Bay"); expect(spell("Aauw Tern Branch")).toBe("AAUW Tern Branch"); expect(spell("Kelp College Fdn- Women's Program")).toBe("Kelp College Foundation, Women's Program"); expect(spell("Heron Co-op and Main St School")).toBe("Heron Co-op and Main St School"); });
it("finds the few lines that tell outsiders how to ask, under a long menu, and nothing on a page without any", () => {
  const menu = Array.from({ length: 60 }, (_, i) => `Tern School ${i}`).join("\n"), said = "Heron Stone proudly supports local nonprofits. To request a donation, please submit your application online.";
  const got = doorway(`${menu}\nCommunity Giving\n${said}\nContact\n${menu}`); expect(got).toContain(said); expect(got).toContain("Community Giving"); expect(got.length).toBeLessThan(400);
  expect(doorway(`${menu}\nOur students visit the farm every spring and learn how lettuce grows.`)).toBe("");
});

it("starts with three different places, not one place twice", () => { const i = (id: string, who: string, points: number) => ({ id, who, points, title: id }) as Item; expect(topThree({ money: [i("a", "Tern Community Fund", 9)], know: [i("b", "Tern Community Fund", 9), i("c", "Kelp Bank", 8)], help: [i("d", "Heron Gear", 7)], youth: [] }).map((x) => x.id)).toEqual(["a", "c", "d"]); });
it("calls it paid program work only when a public body pays", () => { const x = (org: string, more = {}) => ({ need: "money", via: "deliver", org, gives: "Pays for programs", quotes: [], demand: "standing", ...more }) as unknown as Help; expect(recheck([x("Community Foundation Tern County"), x("Tern Unified School District"), x("Tern Rotary Foundation"), x("Tern Fund", { holds: {} })]).map((h) => h.via)).toEqual([undefined, "deliver", undefined, "deliver"]); });

it("knows money that is only for public agencies, and one that names charities too", () => { expect(agencyOnly("These grants provide support to park and recreation agencies. Participating agencies receive $20,000.")).toBe(true); expect(agencyOnly("Participating agencies receive $20,000. Any nonprofit may apply.")).toBe(false); expect(agencyOnly("Local groups receive $500")).toBe(false); });
it("reads a window printed as two short dates", () => { expect(shutNow("FY27 application open 02/13-03/13/26", today)).toContain("03/13/26"); expect(shutNow("Application open 12/01/26 - 02/01/27", today)).toBe(""); });
it("does not call a room for rent a find", () => { expect(easy({ marks: { real: 2, open: 2, here: 2, worth: 1, small: 2 }, gives: "Groups can rent rooms at reasonable rates", via: "deliver" })).toBe(false); });
