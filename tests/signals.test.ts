import { describe, expect, it } from "vitest";
import { eventTable, habits, milestone, nth, provenSignal, rightPerson, topics } from "@/domain/signals";
import { parseEvents } from "@/intel/signals";

const page = { url: "https://x.org/a", read: "2026-12-22", text: "Bayview Builders was founded in 1977 by two carpenters. “I love fishing and I fish every weekend,” said Ana Ruiz, president of Bayview Builders. Ana Ruiz lives in Aptos with her husband and two sons. Omar Diaz played in the charity golf tournament for Bayview Builders." }, get = (r: object, own = true, org = "Bayview Builders") => provenSignal(r as never, page, org, ["Ana Ruiz", "Omar Diaz"], own, "s1");
describe("reasons to get in touch", () => {
  it("does the birthday sum itself, and only for ones people mark", () => { expect(milestone(1977, "2026-12-22")).toEqual({ n: 50, year: 2027 }); expect(milestone(2002, "2026-12-22")).toEqual({ n: 25, year: 2027 }); expect(milestone(1984, "2026-12-22")).toBeNull(); expect(milestone(2019, "2026-12-22")).toBeNull(); expect([nth(21), nth(12), nth(50)]).toEqual(["21st", "12th", "50th"]); });
  it("keeps what somebody said themselves, and tells it apart from being seen once", () => {
    expect(get({ kind: "interest", name: "Ana Ruiz", text: "Ana Ruiz loves fishing.", quote: "I love fishing and I fish every weekend" })).toMatchObject({ kind: "interest", person: "Ana Ruiz", stated: true });
    expect(get({ kind: "took_part", name: "Omar Diaz", text: "Omar Diaz played in a charity golf tournament.", quote: "Omar Diaz played in the charity golf tournament" })).toMatchObject({ kind: "took part", stated: false });
  });
  it("refuses family, home, made up quotes, other people and other companies", () => {
    expect(get({ kind: "interest", name: "Ana Ruiz", text: "Ana Ruiz has two sons.", quote: "Ana Ruiz lives in Aptos with her husband and two sons" })).toEqual({ why: "private" }); expect(get({ kind: "interest", name: "Ana Ruiz", text: "Ana Ruiz loves golf.", quote: "I love golf more than anything" })).toEqual({ why: "quote is not on the page" });
    expect(get({ kind: "interest", name: "", text: "They love fishing.", quote: "I love fishing and I fish every weekend" })).toEqual({ why: "no person" }); expect(get({ kind: "founded", text: "Founded in 1977.", quote: "Bayview Builders was founded in 1977" }, false, "Harbor Bank")).toEqual({ why: "not about them" });
  });
  it("picks the person whose job it is over the most famous one", () => { expect(rightPerson([{ title: "Chief Executive Officer" }, { title: "Community Relations Manager" }])?.title).toMatch(/Community/); expect(rightPerson([{ title: "Accountant" }])).toBeNull(); });
});
it("sees whether a funder takes newcomers, and what a first gift looks like", () => {
  const g = (names: string, amount: number) => names.split(" ").map((to) => ({ to, amount })), before = { grants: g("Aa Bb Cc Dd Ee", 20_000), total: 100_000, period: "2023-12-31" }, now = { grants: [...g("Aa Bb Cc", 20_000), ...g("Xx Yy Zz", 5000)], total: 75_000, period: "2024-12-31" };
  expect(habits(now, before)).toMatchObject({ newcomers: 3, of: 6, first: 5000, again: 20_000, trend: -25 }); expect(habits({ ...now, grants: g("Aa", 1) }, before)).toBeNull();
});
describe("event results", () => {
  const h = (took: number, cost: number) => ({ name: "Golf Tournament", org: "G", took, cost, year: "2024", url: "u" });
  it("uses the middle result, so one big day does not set the bar", () => { expect(eventTable([h(20_000, 10_000), h(30_000, 10_000), h(900_000, 100_000)])[0]).toMatchObject({ type: "Golf tournament", count: 3, kept: 20_000 }); expect(eventTable([h(20_000, 10_000)])).toEqual([]); });
  it("reads what came in and what it cost from the return", () => { expect(parseEvents("<FundraisingEventInformationGrp><Event1Nm>GOLF TOURNAMENT</Event1Nm><GrossReceiptsEvent1Amt>52026</GrossReceiptsEvent1Amt><CharitableContributionsEvent1Amt>9000</CharitableContributionsEvent1Amt><GrossRevenueEvent1Amt>43026</GrossRevenueEvent1Amt><RentFacilityCostsEvent1Amt>4000</RentFacilityCostsEvent1Amt><OtherDirectExpensesEvent1Amt>12874</OtherDirectExpensesEvent1Amt></FundraisingEventInformationGrp>", "G", "2024", "u")).toEqual([{ name: "Golf Tournament", org: "G", took: 52026, cost: 16874, year: "2024", url: "u" }]); });
});

describe("who to write to", () => {
  const people = [{ name: "Hilary Stone", title: "Chief of Community Partnerships" }, { name: "Kevin Marsh", title: "Program Director" }];
  it("prefers the person the rules name over the better title", () => { expect(rightPerson(people)?.name).toBe("Hilary Stone"); expect(rightPerson(people, "Ask Kevin Marsh whether RSF can be invited.")?.name).toBe("Kevin Marsh"); });
  it("does not call ten-year-old news new", () => { const page = { url: "https://a.org", read: "2026-12-22", text: "October 30, 2013 New Board Members Elected. January 2026 Acme names a new director." }; expect(provenSignal({ kind: "change", quote: "October 30, 2013 New Board Members Elected", text: "New board members were elected." }, page, "Acme", [], true, "s1")).toEqual({ why: "old news" }); expect(provenSignal({ kind: "change", quote: "January 2026 Acme names a new director", text: "Acme has a new director." }, page, "Acme", [], true, "s2")).toMatchObject({ kind: "change" }); });
});

describe("what counts as an interest", () => {
  const p = (text: string, name: string) => provenSignal({ kind: "interest", quote: text, text: `${name} cares about this.`, name }, { url: "https://a.org", read: "2026-12-22", text }, "Acme", [name], true, "s1");
  it("wants something real, about somebody who is still there", () => { expect(p("Ana Ruiz is committed to improving lives everywhere", "Ana Ruiz")).toEqual({ why: "not a real interest" }); expect(p("Ercia Dunn and Bo Dunn were accomplished equestrians", "Ercia Dunn")).toEqual({ why: "not a real interest" }); expect(p("Ana Ruiz is an avid chess player and enjoys golf", "Ana Ruiz")).toMatchObject({ kind: "interest" }); });
});

describe("what somebody enjoys", () => {
  const k = (t: string) => topics(t).map((x) => x.label);
  it("finds each interest in the order it is said", () => { expect(k("Alex is an avid chess player who enjoys golf and swimming.")).toEqual(["Chess", "Golf", "Swimming"]); expect(k("Sam enjoys hiking, birdwatching, travel, and baking outside the office.")).toEqual(["Hiking", "Birdwatching", "Travel", "Cooking"]); });
  it("does not read a job as a hobby", () => { expect(k("Sam runs the grants office and is part of the staff.")).toEqual([]); expect(k("Ana was named General Counsel.")).toEqual([]); });
});
