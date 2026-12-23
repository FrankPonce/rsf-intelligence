import { describe, expect, it } from "vitest";
import { budget, PRICES } from "@/domain/budget";
import { assemble, brief, dated, drift, faults, NO_KIT, sameWork, type Brief, type Kit } from "@/domain/letter";
import { giftsOf, kitOf, sharedWith } from "@/intel/writer";
import type { Fact } from "@/domain/facts";

const T = "2026-12-22", kit: Kit = { ...NO_KIT, gifts: [{ to: "Harbor Youth Soccer", purpose: "coaching", year: "2025" }], idea: { title: "Sunday Sessions in Salinas", what: "RSF would hold weekly training in Salinas for local students." } };
const make = (o: Partial<Brief> = {}): Brief => ({ org: "Tide Foundation", to: { name: "Ana Reyes", role: "Program Officer", friend: false }, shape: "cold", kit, ask: "A short eligibility call", step: "", need: "", open: [], next: ["March 1, 2027: deadline"], notes: [], today: T, ...o });
const good = { subject: "A Salinas idea", hook: "You funded coaching at Harbor Youth Soccer in 2025.", idea: "I'd like to try a Salinas edition of Sunday Sessions for local students.", ask: "Could we have a short eligibility call before March 1?", why: "They pay for coaching." };
const fact = (o: Partial<Fact>): Fact => ({ id: "a", kind: "award", text: "", quote: "", url: "https://x.org", read: T, from: "return", data: {}, ...o });

describe("an email laid out by code", () => {
  const q = brief(make());
  it("leaves the AI only small blanks, each with its own facts", () => {
    const blanks = q.paragraphs.flat().filter((p) => "key" in p); expect(blanks.map((p) => p.key)).toEqual(["hook", "idea", "ask"]); expect(blanks[0].from.join()).toContain("Harbor Youth Soccer"); expect(blanks[2].from.join()).not.toContain("Harbor Youth Soccer");
    expect(assemble(q, good)).toContain("I'm Reggie Stephens.");
  });
  it("passes a true one and sends back names, numbers and money it was not given", () => {
    expect(faults(good, q)).toEqual([]); expect(faults({ ...good, hook: "You funded coaching with Marta Quill in 2025." }, q).length).toBeGreaterThan(0); expect(faults({ ...good, idea: "I'd like to try this for 300 local students." }, q).length).toBeGreaterThan(0); expect(faults({ ...good, ask: "Could we have $5,000 before March 1?" }, q).length).toBeGreaterThan(0);
  });
  it("keeps the note about why them a note, not a line of the email", () => { expect(faults({ ...good, why: "I'm writing to you now because a call would help me." }, q).some((f) => f.startsWith("why:"))).toBe(true); });
  it("catches a voice pass that adds something", () => { const body = assemble(q, good); expect(drift(body, body, q)).toEqual([]); expect(drift(body, body + " We trained 900 players.", q).length).toBeGreaterThan(0); });
  it("says which dates are behind us", () => { expect(dated("Due December 1, 2026 and March 1, 2027.", T)).toMatch(/2026 \(in the past\).*2027 \(still to come\)/); });
});

describe("what goes in", () => {
  const me = { people: [{ name: "Sam Ortiz", title: "Board Director" }], deep: [], ties: [{ name: "Community Television of Tidewater", kind: "org", text: "Airs the game on its channel.", url: "https://r.org", from: "site", sure: true }, { name: "Tide Foundation", kind: "org", text: "Hosted our dinner.", url: "https://r.org", from: "site", sure: true }] } as unknown as Parameters<typeof sharedWith>[0];
  it("never credits a funder with what a group of a similar name did", () => { expect(sharedWith(me, "Community Foundation of Tidewater")).toEqual([]); expect(sharedWith(me, "Tide Foundation, Inc.")).toEqual(["Hosted our dinner."]); });
  it("knows a board member from a stranger", () => { expect(kitOf(me, null, { name: "Sam Ortiz", friend: true }, { idea: null, reasons: [] })).toMatchObject({ insider: true, seat: "Board Director" }); });
  it("counts gifts and not banners", () => { expect(giftsOf([fact({ text: "Tide gave $5,000 to Harbor Youth Soccer for coaching.", data: { who: "Harbor Youth Soccer" } }), fact({ text: "Tide is a sponsor of the youth game.", data: { who: "Youth Game" } })], "")).toEqual([{ to: "Harbor Youth Soccer", purpose: "coaching", year: "" }]); });
  it("keeps an idea about other work out", () => { const fits = sameWork("A talk about a trades pilot"); expect(fits("Construction career day")).toBe(true); expect(fits("Flag football showcase")).toBe(false); });
});

describe("a budget from published prices", () => {
  const b = (title: string, o = {}) => budget({ title, what: "", how: "grant", prices: [], ...o });
  it("adds up and shows its plan", () => { const x = b("Sunday Sessions in Salinas", { prices: ["Coach stipends", "Bus charter"] })!; expect(x.total).toBe(x.lines.reduce((a, l) => a + l.amount, 0)); expect(x.lines[0].amount).toBe(10 * PRICES.gym.amount); expect(x.plan).toBe("10 weekly sessions for 25 young people"); expect(x.missing).toEqual(["Bus charter"]); });
  it("prices one day as one day", () => { expect(b("Flag football showcase")!.plan).toBe("One day for 50 young people"); });
  it("makes none for work it has no prices for", () => { expect(b("Campus tour scholarships")).toBeNull(); expect(b("Sunday Sessions matching", { how: "staff" })).toBeNull(); });
});
