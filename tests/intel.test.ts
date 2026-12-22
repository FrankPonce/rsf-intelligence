import { expect, it } from "vitest";
import { checked, conflicts, proven, score, sizeOf, without, worth, type Fact } from "@/domain/facts";
import { entityKey } from "@/domain/research";
import { parseFiling, title } from "@/intel/irs";
import { allowed, promising, robots, swap } from "@/intel/site";
import { follow } from "@/research/fetch";

const page = { url: "https://example.org/g", read: "2026-12-22", text: "Community events may receive up to $50,000. Youth running programs may receive up to $3,000 each year.\nMaria Solano, Program Officer, reads every request. Applications are due March 15.\nWe do not fund schools directly." };
const ok = (r: object) => { const v = proven(r as never, page, "f1"); return "fact" in v ? v.fact : v.why; };

it("only keeps a fact when its words, numbers and names are in the quote", () => {
  expect(ok({ kind: "amount", amount: "program_cap", max: 3000, program: "Youth running", text: "Youth running programs can get up to $3,000.", quote: "Youth running programs may receive up to $3,000 each year." })).toMatchObject({ data: { max: 3000 } });
  expect(ok({ kind: "amount", amount: "program_cap", max: 50000, text: "Youth running programs can get up to $50,000.", quote: "Youth running programs may receive up to $3,000 each year." })).toMatch(/number 50000/);
  expect(ok({ kind: "rule", text: "They only fund hospitals.", quote: "We only fund hospitals in Oregon." })).toMatch(/not on the page/);
  expect(ok({ kind: "contact", name: "Maria Solano", title: "Program Officer", text: "Maria Solano reads requests.", quote: "Maria Solano, Program Officer, reads every request." })).toMatchObject({ data: { name: "Maria Solano" } });
  expect(ok({ kind: "contact", name: "Maria Solano", title: "Executive Director", text: "Maria Solano leads it.", quote: "Maria Solano, Program Officer, reads every request." })).toMatch(/title/);
  expect(ok({ kind: "deadline", day: "2027-03-15", text: "Applications are due March 15.", quote: "Applications are due March 15." })).toMatchObject({ data: { day: null } });
  expect(ok({ kind: "deadline", day: "2027-04-15", text: "Applications are due in spring.", quote: "Applications are due March 15." })).toMatch(/date/);
});
it("sizes the ask from the program RSF can use, not the bigger number beside it", () => {
  const f = (id: string, max: number): Fact => ({ id, kind: "amount", text: id, quote: "", url: "u" + id, read: "", from: "page", data: { amount: "program_cap", max, program: "Grants" } }), none = { count: 0, median: null, low: null, high: null };
  expect(sizeOf([f("big", 50000), f("small", 3000)], new Set(["big"]), none)).toMatchObject({ max: 3000, from: "their rules" });
  expect(sizeOf([], new Set(), { count: 9, median: 5000, low: 2500, high: 10000 })).toMatchObject({ max: 10000, from: "past grants" });
  expect(conflicts([f("big", 50000), f("small", 3000)])).toHaveLength(1);
});
it("drops ratings and gates that cite nothing, and never ranks a closed door", () => {
  const r = checked({ ratings: { mission: { value: "Strong", reason: "x", facts: ["f1"] }, geography: { value: "Strong", reason: "y", facts: ["nope"] } }, gates: [{ rule: "Local", state: "fail", facts: [] }, { rule: "501(c)(3)", state: "pass", facts: ["f1"] }] }, new Set(["f1"]));
  expect(r.ratings.mission.value).toBe("Strong"); expect(r.ratings.geography.value).toBe("Unknown"); expect(r.gates).toHaveLength(1);
  const base = { ratings: r.ratings, contact: true, howToApply: true, dated: true };
  expect(score({ ...base, gates: [{ rule: "x", state: "fail", reason: "", facts: ["f1"] }] }).points).toBeLessThan(0); expect(score({ ...base, gates: r.gates }).lane).toBe("eligible");
});
it("spends effort on rules first, on leaders first, and less after each miss", () => {
  const o = (topic: "rules" | "when", tries: number) => ({ topic, tries, origin: "gap" as const });
  expect(worth(o("rules", 0), 0)).toBeGreaterThan(worth(o("when", 0), 0)); expect(worth(o("rules", 0), 0)).toBeGreaterThan(worth(o("rules", 0), 20)); expect(worth(o("rules", 1), 0)).toBeLessThan(worth(o("rules", 0), 0));
});
it("reads grants, contacts and closed doors from a tax return", () => {
  const f = parseFiling("1", `<Return><ReturnHeader><TaxPeriodEndDt>2025-06-30</TaxPeriodEndDt><ReturnTypeCd>990PF</ReturnTypeCd><Filer><EIN>111111111</EIN><BusinessName><BusinessNameLine1Txt>ALDER FAMILY FOUNDATION</BusinessNameLine1Txt></BusinessName><USAddress><CityNm>SALINAS</CityNm><StateAbbreviationCd>CA</StateAbbreviationCd></USAddress></Filer></ReturnHeader><ReturnData><IRS990PF documentId="a"><WebsiteAddressTxt>WWW.ALDER.EXAMPLE.ORG</WebsiteAddressTxt><OfficerDirTrstKeyEmplGrp><PersonNm>JO SMITH</PersonNm><TitleTxt>TRUSTEE</TitleTxt></OfficerDirTrstKeyEmplGrp><OnlyContriToPreselectedInd>X</OnlyContriToPreselectedInd><GrantOrContributionPdDurYrGrp><RecipientBusinessName><BusinessNameLine1Txt>BAY YOUTH SPORTS</BusinessNameLine1Txt></RecipientBusinessName><RecipientUSAddress><CityNm>SEASIDE</CityNm><StateAbbreviationCd>CA</StateAbbreviationCd></RecipientUSAddress><GrantOrContributionPurposeTxt>COACHES</GrantOrContributionPurposeTxt><Amt>5000</Amt></GrantOrContributionPdDurYrGrp><GrantOrContributionPdDurYrGrp><RecipientPersonNm>SEE ATTACHED</RecipientPersonNm><Amt>90000</Amt></GrantOrContributionPdDurYrGrp><TotalGrantOrContriPdDurYrAmt>95000</TotalGrantOrContriPdDurYrAmt></IRS990PF></ReturnData></Return>`);
  expect(f).toMatchObject({ name: "Alder Family Foundation", website: "https://www.alder.example.org", preselected: true, attached: true, count: 1, total: 95000, people: [{ name: "Jo Smith", title: "Trustee" }] });
  expect(f.grants[0]).toMatchObject({ to: "Bay Youth Sports", city: "Seaside", amount: 5000 }); expect(title("BOYS AND GIRLS CLUB OF SANTA CRUZ")).toBe("Boys and Girls Club of Santa Cruz");
});
it("follows robots rules and picks same-site pages that fit the question", () => {
  const r = robots("User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nAllow: /private/open");
  expect(allowed(r, "/grants")).toBe(true); expect(allowed(r, "/private/x")).toBe(false); expect(allowed(r, "/private/open/a")).toBe(true);
  expect(promising([{ url: "https://a.org/our-staff", text: "Staff" }, { url: "https://a.org/blog", text: "Blog" }, { url: "https://other.org/staff", text: "Staff" }], "who", "https://a.org/", 3, new Set()).map((l) => l.url)).toEqual(["https://a.org/our-staff"]);
});
it("does not size a grant from a sponsorship limit", () => {
    const f = (id: string, amount: string, min: number | null, max: number, program: string) => ({ id, kind: "amount", text: program, quote: "", url: "u", read: "", from: "page", data: { amount, min, max, program } }) as never;
    const past = { count: 27, median: 30000, low: 15000, high: 60000 }, wide = f("a", "range", 5000, 500000, "Grants"), side = f("b", "program_cap", null, 5000, "Sponsorships");
    expect(sizeOf([wide, side], new Set(), past).text).toBe("$15,000 to $60,000");
    expect(sizeOf([wide, side], new Set(), { ...past, count: 0 }).text).toBe("$5,000 to $500,000");
    expect(sizeOf([f("c", "program_cap", null, 5000, "First-time grantees")], new Set(), past).text).toBe("Up to $5,000");
  });
it("refuses a past gift whose recipient is not in the quote", () => {
  const p = { url: "u", read: "2026-12-22", text: "Bay Hospice * Agencies listed with an * received grant funding. We gave Bay Youth $5,000 last year." };
  expect(proven({ kind: "award", text: "Bay Hospice received a grant.", quote: "Agencies listed with an * received grant funding.", who: "Bay Hospice" }, p, "f1")).toEqual({ why: "name is not in the quote" });
  expect(proven({ kind: "award", text: "Bay Youth got $5,000.", quote: "We gave Bay Youth $5,000 last year.", who: "Bay Youth", max: 5000 }, p, "f2")).toHaveProperty("fact");
});
it("sizes the ask from the program chosen for RSF, and cuts sentences that failed the second reading", () => {
  const f = (id: string, min: number, max: number, program: string) => ({ id, kind: "amount", text: program + " range.", quote: "", url: "u", read: "", from: "page", data: { amount: "range", min, max, program } }) as never, none = { count: 0, median: null, low: null, high: null };
  expect(sizeOf([f("a", 20001, 50000, "Impact"), f("b", 10000, 20000, "Small Grants")], new Set(), none, ["b"]).text).toBe("$10,000 to $20,000");
  expect(sizeOf([f("a", 20001, 50000, "Impact"), f("b", 10000, 20000, "Small Grants")], new Set(["b"]), none, ["b"]).text).toBe("$20,001 to $50,000");
  expect(sizeOf([f("w", 5000, 500000, "Grants")], new Set(), { count: 9, median: 30000, low: 15000, high: 60000 }, ["w"]).text).toBe("$15,000 to $60,000");
  expect(sizeOf([f("v", 15294, 15294, "Average grant")], new Set(), { count: 9, median: 15000, low: 10000, high: 20000 }, ["v"]).text).toBe("$10,000 to $20,000");
  expect(without("They give locally [f1]. The 2027 cycle is open [f2]. Call first.", ["The 2027 cycle is open [f2]."])).toBe("They give locally [f1]. Call first.");
  expect(entityKey("SF 49ers")).toBe("san francisco 49ers");
});

it("follows a redirect to a new name over https, and only uses http for the page that insists on it", () => {
  const u = new URL("https://old.example.org/a"); expect(follow(u, "http://new.example.org/", true, false)).toEqual({ href: "https://new.example.org/", bare: false }); expect(follow(u, "http://old.example.org/a", true, false)).toEqual({ href: "https://old.example.org/a", bare: true }); expect(follow(u, "/b", true, true)).toEqual({ href: "https://old.example.org/b", bare: false });
  expect(swap("https://example.org/x")).toBe("https://www.example.org/x"); expect(swap("https://www.example.org/x")).toBe("https://example.org/x"); expect(swap("https://give.example.org/")).toBeNull();
});
