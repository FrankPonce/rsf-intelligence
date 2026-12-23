import { describe, expect, it } from "vitest";
import { proven } from "@/domain/facts";
import { batches, pieces, pointed, sheet } from "@/domain/pieces";
import { htmlToText } from "@/domain/research";

const html = `<h2>Youth Grants</h2><p>Kelp Harbor Fund pays for free sport for young people across the county every year.</p><p>Grants run from $5,000 to $25,000 for one group.</p><p>Skip to content</p><p>Applications are due by March 1, 2027 through the form.</p><h2>Our people</h2><table><tr><td>Ilsa Verrow</td><td>Program Officer</td></tr></table><p><a href="mailto:ilsa@kelpharbor.example">Email Ilsa</a></p><p>Raised so far: $0</p>`;
const text = htmlToText(html), page = { url: "https://kelpharbor.example", text, read: "2026-12-23" }, ps = pieces(text), at = (t: string) => ps.find((p) => p.text.includes(t))!, ok = (r: object) => proven(pointed(r as Record<string, unknown>, ps), page, "f") as { fact: { text: string; quote: string; data: Record<string, unknown> }; why?: string };

describe("pages are cut up by code before the AI reads them", () => {
  it("numbers the pieces and marks money and dates", () => { expect(at("$5,000").money.map((m) => m.value)).toEqual([5000, 25000]); expect(at("March 1").dates[0].day).toBe("2027-03-01"); expect(sheet(ps)).toMatch(/M1=\$5,000/); expect(sheet(ps)).not.toMatch(/Skip to content/); });
  it("ignores a counter that never loaded", () => { expect(at("Raised so far").money).toEqual([]); });
  it("keeps table cells apart and the address behind a link", () => { expect(text).toContain("Ilsa Verrow | Program Officer"); expect(text).toContain("ilsa@kelpharbor.example"); });
  it("takes amounts, dates and words from the page and not from the model", () => {
    const [a, b] = at("$5,000").money, d = at("March 1").dates[0]; const m = ok({ kind: "amount", amount: "range", at: at("$5,000").n, text: `One group gets ${a.id} to ${b.id}.`, min: a.id, max: b.id });
    expect(m.fact.data).toMatchObject({ min: 5000, max: 25000 }); expect(m.fact.text).toBe("One group gets $5,000 to $25,000."); expect(ok({ kind: "deadline", at: at("March 1").n, text: "Applications are due March 1, 2027.", day: d.id }).fact.data.day).toBe("2027-03-01");
  });
  it("puts a value in the right box and still refuses an invented one", () => { const b = at("$5,000").money[1]; expect(ok({ kind: "program_cap", at: at("$5,000").n, text: "Most for one group.", min: b.id, max: null }).fact.data).toMatchObject({ amount: "program_cap", max: 25000 }); expect(ok({ kind: "amount", amount: "range", at: 1, text: "They give $90,000.", max: "M99" }).why).toBeTruthy(); expect(ok({ kind: "rule", at: 999, text: "Only for schools." }).why).toBe("no quote"); });
  it("reads a name, a title and an address together", () => { expect(ok({ kind: "contact", at: at("Ilsa Verrow").n, text: "Ilsa Verrow is Program Officer.", name: "Ilsa Verrow", title: "Program Officer" }).fact.data).toEqual({ name: "Ilsa Verrow", title: "Program Officer", email: "ilsa@kelpharbor.example" }); });
  it("never joins words across something it left out", () => { for (const p of ps) expect(text.replace(/\s+/g, " ")).toContain(p.text); expect(pointed({ kind: "news", at: at("March 1").n, text: "Grants run from $5,000." }, ps).quote).not.toContain("5,000"); });
  it("splits a long page without losing a piece", () => { expect(batches(ps, 120).flat()).toEqual(ps); expect(batches(ps, 120).length).toBeGreaterThan(1); });
});
