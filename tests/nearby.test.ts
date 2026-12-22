import { expect, test } from "vitest";
import { past, taken, backers, holds, newest, oneDoor, overYears, pick, provenEvent, provenNews, type Chance, type Gathering } from "../src/domain/nearby";
const page = { url: "https://paper.example/a", read: "2026-12-22", day: "2026-11-02", text: "Published 2026-11-02\nThe Quillpoint Center in Watsonville will open a new gym with 2 courts in March. “We are looking for youth groups to fill the afternoons,” said Orla Tansworth, director of programs at Quillpoint Center." };
const raw = { kind: "place", org: "Quillpoint Center", where: "Watsonville", text: "Quillpoint Center opens a gym with 2 courts in March.", quote: "will open a new gym with 2 courts in March", need: "Youth groups for the afternoons", need_quote: "We are looking for youth groups to fill the afternoons", name: "Orla Tansworth", title: "director of programs" };
const read = (r: object = {}, p: object = {}) => provenNews({ ...raw, ...r }, { ...page, ...p }, "n1", "2026-12-22");
test("a story is kept in the paper's own words, with who spoke and what they want", () => { expect(read()).toMatchObject({ need: raw.need, person: { name: "Orla Tansworth" }, day: "2026-11-02" }); });
test("a need nobody wrote down is not a need", () => { expect(read({ need_quote: "They badly want a football partner" })).toMatchObject({ need: "" }); });
test("made-up, old, faraway and sad stories are left out", () => {
  expect(read({ quote: "will open a new stadium with 2 courts in March" })).toEqual({ why: "quote is not on the page" }); expect(read({ text: "It opens a gym with 9 courts." })).toEqual({ why: "number is not near the quote" });
  expect(read({}, { day: "2024-01-01" })).toEqual({ why: "old news" }); expect(read({ where: "Fresno" })).toEqual({ why: "not here" }); expect(read({ text: "A gym opens after a fatal crash and a shooting." })).toEqual({ why: "a sad story" });
});
const chance = (o: Partial<Chance>): Chance => ({ id: "n", kind: "place", org: "A", where: "", text: "", need: "", quote: "", url: "", read: "", day: "2026-11-01", person: null, title: "", add: "", helps: "", ask: "", to: "", payers: [], hours: [1, 2], marks: { real: 2, fit: 2, need: 1, small: 2, leads: 1 }, doubt: "", site: null, tie: null, ...o });
test("something that is not happening is out whatever else it has, and one group is one door", () => {
  expect(holds(chance({ marks: { real: 0, fit: 2, need: 2, small: 2, leads: 2 } }))).toBe(false);
  expect(pick([chance({ id: "a" }), chance({ id: "b", marks: { real: 2, fit: 2, need: 2, small: 2, leads: 2 } }), chance({ id: "c", org: "Other" })]).map((x) => x.id)).toEqual(["b", "c"]);
});
const held = (name: string, year: string, took: number, org = "Fernhollow Kids") => ({ name, org, took, cost: 100, year, url: "https://irs.example" });
test("one event over the years is one event, and the middle counts only the newest year", () => {
  const h = [held("Annual Golf Classic", "2024", 900), held("Golf Tournament", "2025", 1200), held("Winter Gala", "2025", 700)]; expect(overYears(h).map((g) => [g.name, g.years.map((y) => y.year)])).toEqual([["Golf Tournament", ["2025", "2024"]], ["Winter Gala", ["2025"]]]); expect(newest(h)).toHaveLength(2);
});
test("a sponsor has to be printed on the page, and one that pays twice stands out", () => {
  const e = provenEvent({ venue: "Mosswood Links", sponsors: ["Brindlecove Bank", "Never Named Co"], ways: [{ text: "Teams of 4 cost $600", quote: "Teams of 4 play for $600" }, { text: "Free for charities", quote: "Charities play free" }] }, { url: "u", text: "At Mosswood Links. Thank you Brindlecove Bank. Teams of 4 play for $600." });
  expect(e.sponsors).toEqual(["Brindlecove Bank"]); expect(e.ways).toHaveLength(1);
  const g = (org: string): Gathering => ({ org, name: "Golf", type: null, years: [], page: null, venue: "", when: "", sponsors: e.sponsors, ways: [], contact: null }); expect(backers([g("One Club"), g("Two Club")], [])).toMatchObject([{ name: "Brindlecove Bank" }]); expect(backers([g("One Club")], [])).toEqual([]);
});
test("two papers on one project are one door, and a shared county is not a project", () => {
  const a = chance({ org: "Quill District", text: "Quill District rebuilds fields at Tansworth Middle School." }), b = chance({ org: "Mosswood Fund", quote: "The fund gave money to the Tansworth Middle School project" }), c = chance({ org: "Far Club", text: "It serves Santa Cruz County." }), d = chance({ org: "Near Club", text: "It is in Santa Cruz County." });
  expect(oneDoor(a, b)).toBe(true); expect(oneDoor(c, d)).toBe(false);
});

test("a sold out place is not a way to take part", () => {
  expect(["SOLD OUT - PRESENTING SPONSOR $5,500", "Sponsorships are now closed", "Join the waitlist"].every(taken)).toBe(true);
  expect(["Community partner $1,000", "Registration opens at 8am", "Closed course, full lunch"].some(taken)).toBe(false);
});

test("a printed date behind us is last time, not an opening", () => {
  expect([past("Thursday, October 29, 2026", "2026-12-23"), past("October 19th, 2024", "2026-12-23")]).toEqual([true, true]);
  expect([past("October 29, 2027", "2026-12-23"), past("Every fall", "2026-12-23"), past("October 29", "2026-12-23"), past("", "2026-12-23")]).toEqual([false, false, false, false]);
});
