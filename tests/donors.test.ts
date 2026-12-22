import { describe, expect, it } from "vitest";
import { diedIn, founders, gather, homeName, levelAbove, peopleIn, plainName, provenGift, rate, sameHome, youthGift } from "@/domain/donors";
import { families } from "@/intel/donors";
import type { Filing } from "@/intel/irs";
const page = (text: string, url = "https://example.org/thanks") => ({ url, text, read: "2026-12-22" }), o = { org: "Harbor Youth Club", youth: true, skip: () => false, now: 2026 };
const gift = (r: Record<string, unknown>, text: string, x = {}) => provenGift(r, page(text), { ...o, ...x }, "d1");
describe("who counts as a person", () => {
  it("splits couples and refuses groups, families without a first name and handles", () => {
    expect(peopleIn("Ana & Luis Vega")).toEqual([{ first: "Ana", last: "Vega" }, { first: "Luis", last: "Vega" }]); expect(peopleIn("Dr. Imre Vale and Tamsin Holt")).toHaveLength(2); expect(homeName(["J Miles Orrin", "Sela Orrin"])).toBe("J Miles & Sela Orrin");
    for (const n of ["Vale Construction", "The Vega Family", "Anonymous", "Summit Bank", "Friends of the Pier", "Vega"]) expect(peopleIn(n)).toEqual([]);
  });
  it("keeps only the family whose name is on the foundation", () => {
    const p = [{ name: "Ana Vega", title: "President" }, { name: "Luis Vega", title: "Deceased" }, { name: "Imre Vale", title: "Trustee" }]; expect(founders("Vega Family Foundation", p)).toEqual(["Ana Vega"]);
    expect(founders("Vega Foundation c/o Imre Vale", p)).toEqual(["Ana Vega"]); expect(plainName("Ana Vega Family Found")).toBe("Ana Vega Family Foundation");
    expect(founders("Vega Foundation", [...p, ...["Bo", "Cy", "Di", "Ed"].map((n) => ({ name: `${n} Marsh`, title: "Director" }))])).toEqual([]);
  });
});
describe("proof", () => {
  const listed = "Our donors 2025\n$5,000 to $9,999\nAna & Luis Vega\n$100 to $499\nImre Vale";
  it("takes the giving level from the heading right above the name", () => { expect(levelAbove(listed, listed.indexOf("Imre"))?.amount).toBe(100); const v = gift({ name: "Ana & Luis Vega", how: "list", quote: "Ana & Luis Vega" }, listed); expect("proof" in v && v.proof).toMatchObject({ amount: 5000, year: 2025, to: "Harbor Youth Club" }); });
  it("reads both names out of a sentence", () => { const v = gift({ name: "Ana and Luis Vega", how: "gift", to: "Harbor Field", quote: "Luis and Ana Vega donated $20,000 to Harbor Field in Watsonville" }, "In 2025 Luis and Ana Vega donated $20,000 to Harbor Field in Watsonville.", { org: null }); expect("proof" in v && v.proof.amount).toBe(20000); });
  it("refuses made-up quotes, memorials, politics, faraway gifts and RSF's own people", () => {
    const why = (r: Record<string, unknown>, t: string, x = {}) => { const v = gift(r, t, x); return "why" in v ? v.why : ""; };
    expect(why({ name: "Ana Vega", how: "list", quote: "Ana Vega, donor" }, "Nothing here")).toMatch(/not on the page/); expect(why({ name: "Ana Vega", how: "list", quote: "In memory of Ana Vega" }, "In memory of Ana Vega")).toMatch(/private/);
    expect(why({ name: "Ana Vega", how: "gift", to: "Yes on 9", quote: "Ana Vega gave to the ballot measure" }, "Ana Vega gave to the ballot measure Yes on 9")).toMatch(/private/); expect(why({ name: "Ana Vega", how: "gift", to: "Desert School", quote: "Ana Vega gave $900 to Desert School" }, "Ana Vega gave $900 to Desert School", { org: null })).toMatch(/not near/);
    expect(why({ name: "Ana Vega", how: "gift", to: "Harbor House", quote: "Harbor House was funded through donors including Ana Vega" }, "In Aptos, Harbor House was funded through donors including Ana Vega", { org: null })).toMatch(/long ago/); expect(why({ name: "Ana Vega", how: "list", quote: "Ana Vega" }, "Ana Vega", { skip: () => true })).toMatch(/RSF/);
  });
});
describe("households", () => {
  const proof = (id: string, to: string, amount: number | null = null) => ({ id, kind: "list" as const, text: id, quote: "", url: "https://example.org", read: "", amount, year: 2025, to, youth: true }), seed = (people: string[], id: string, to: string) => ({ people, city: "", proofs: [proof(id, to)], via: null, role: "" });
  it("joins the same household and keeps common names apart", () => { expect(gather([seed(["Ana Orrin"], "a", "One"), seed(["Luis Orrin", "Ana Orrin"], "b", "Two")])).toHaveLength(1); expect(sameHome(["Ana Smith"], ["Ana Smith"])).toBe(false); expect(sameHome(["Ana Smith", "Luis Smith"], ["Ana & Luis Smith"])).toBe(true); expect(sameHome(["Ana Orrin"], ["Bea Orrin"])).toBe(false); });
  it("scores repeat givers with a way in above a single line on a list", () => { const warm = { value: "Weak", reason: "", facts: [] } as const, one = { city: "", proofs: [proof("a", "One")], via: null, role: "", warm: { ...warm, facts: [] }, ways: [] }, many = { ...one, proofs: [proof("a", "One", 5000), proof("b", "Two", 2000)], ways: [{ path: [], state: "documented" as const, way: "step" as const, note: "n", urls: [] }] }; expect(rate(many, 2026).points).toBeGreaterThan(rate(one, 2026).points + 20); });
});
it("never names a private person who received money", () => {
  const g = (to: string, purpose: string) => ({ to, city: "Salinas", state: "CA", purpose, amount: 2000 }), f = { id: "1", ein: "1", name: "Vega Family Foundation", type: "990PF", period: "2025-12-31", city: "Salinas", state: "CA", people: [{ name: "Ana Vega", title: "President" }], grants: [g("Bo Marsh", "school trip"), g("Harbor Youth Club", "sports")], preselected: false, website: null } as unknown as Filing;
  const s = families([f], "2026-12-22", (n) => /club/i.test(n)); expect(JSON.stringify(s)).not.toContain("Bo Marsh"); expect(s[0].proofs).toHaveLength(1); expect(youthGift("Sample Museum", "education")).toBe(false);
});

it("notices when a paper says somebody died", () => {
  expect(diedIn("Memorial Held for Ana Vega\nPublished 2026-02-01\nFriends gathered.", "Ana Vega")).toBe(true); expect(diedIn("Arts news\nPublished 2026-02-01\nLuis Vega, who died in May, gave often.", "Luis Vega")).toBe(true); expect(diedIn("Arts news\nPublished 2026-02-01\nAna Vega gave to the pool.", "Ana Vega")).toBe(false);
});
