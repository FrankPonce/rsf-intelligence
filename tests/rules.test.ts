import { describe, expect, it } from "vitest";
import { askSize, checkShortlist, claimsFor, laneFor, recommendSponsorAsk } from "@/domain/rules";
import { parseRoute } from "@/import/workbook";

describe("rules", () => {
  it("uses the program cap, not the headline range", () => {
    const s = askSize([{ kind: "range", label: "Headline", min: 2000, max: 50000 }, { kind: "program_cap", label: "Cap", min: null, max: 3000 }]);
    expect(s.max).toBe(3000);
  });
  it("never treats a cohort total or employee match as an ask size", () => {
    expect(askSize([{ kind: "cohort_total", label: "", min: null, max: 180000 }]).max).toBeNull();
    expect(askSize([{ kind: "match_cap", label: "", min: null, max: 10000 }]).max).toBeNull();
  });
  it("blocks invitation-only funders and does not treat unchecked as eligible", () => {
    expect(laneFor([{ state: "pass" }, { state: "fail" }])).toBe("blocked");
    expect(laneFor([])).toBe("provisional");
    expect(laneFor([{ state: "pass" }])).toBe("eligible");
  });
  it("rejects duplicates, sponsors, gaps and failed gates on the shortlist", () => {
    const c = ["a", "b", "c", "d", "e"].map((id) => ({ id, cohort: "institution", lane: "eligible" as const }));
    const rows = c.map((x, i) => ({ orgId: x.id, rank: i + 1, reason: "" }));
    expect(checkShortlist(rows, c)).toEqual({ errors: [], warnings: [] });
    expect(checkShortlist([rows[0], rows[0], ...rows.slice(2)], c).errors.length).toBe(2);
    expect(checkShortlist(rows, c.map((x) => (x.id === "a" ? { ...x, lane: "blocked" as const } : x))).errors[0]).toContain("fails an eligibility rule");
    expect(checkShortlist(rows, c.map((x) => (x.id === "a" ? { ...x, cohort: "sponsor" } : x))).errors[0]).toContain("not an institutional");
  });
  it("only releases cleared wording for the revision that was cleared", () => {
    const base = { id: "x/funds", text: "raw internal note", audience: "internal", revision: 2 };
    expect(claimsFor("external", [{ ...base, cleared: null }])).toEqual([]);
    expect(claimsFor("external", [{ ...base, cleared: { excerpt: "ok", revision: 1 } }])).toEqual([]);
    expect(claimsFor("external", [{ ...base, cleared: { excerpt: "ok", revision: 2 } }])[0].text).toBe("ok");
    expect(claimsFor("external", [{ ...base, audience: "confidential", cleared: { excerpt: "ok", revision: 2 } }])).toEqual([]);
  });
  it("turns staff answers into the right sponsor ask", () => {
    expect(recommendSponsorAsk("X", "2026 golf", null, false).status).toBe("waiting");
    expect(recommendSponsorAsk("X", "2026 golf", { participated: "yes", followUp: "no" }, false).status).toBe("suppressed");
    expect(recommendSponsorAsk("X", "2026 golf", { participated: "no", followUp: "yes" }, true).caution).toContain("do not call this a renewal");
    const r = recommendSponsorAsk("X", "2026 golf", { participated: "yes", followUp: "yes" }, false);
    expect(r.status).toBe("ready"); expect(r.caution).toContain("Do not quote prices"); expect(r.ask).not.toMatch(/\$/);
  });
  it("keeps guessed introductions labelled as guesses", () => {
    const e = parseRoute("Quarry", "Sam → Network → Quarry partners; middle link inferred.");
    expect(e.map((x) => x.state)).toEqual(["reported", "hypothesized", "hypothesized"]);
    expect(parseRoute("Birch", "None identified; cold.")).toEqual([]);
    expect(parseRoute("CF", "RSF is a documented 2025 cohort member.")[0].state).toBe("documented");
  });
});
