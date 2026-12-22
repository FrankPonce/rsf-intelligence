/** Deterministic rules. No I/O here, so every decision the app makes can be tested directly. */
export const RATINGS = ["Strong", "Partial", "Weak", "Unknown"] as const;
export type Rating = (typeof RATINGS)[number];

export const CRITERIA = [
  { key: "mission", label: "Mission alignment", core: true },
  { key: "geography", label: "Geography", core: true },
  { key: "warm", label: "Warm connection", core: true },
  { key: "size", label: "Partnership size fit", core: true },
  { key: "corporate", label: "Corporate giving", core: false },
  { key: "flag", label: "Women's flag football", core: false },
  { key: "trades", label: "Workforce and trades", core: false },
] as const;

export type GateState = "pass" | "fail" | "unresolved";
export type Lane = "eligible" | "provisional" | "blocked";

/** A failed gate blocks. No recorded gates means nobody has checked, which is not a pass. */
export function laneFor(gates: { state: GateState }[]): Lane {
  if (gates.some((g) => g.state === "fail")) return "blocked";
  if (gates.length > 0 && gates.every((g) => g.state === "pass")) return "eligible";
  return "provisional";
}

export type AmountKind = "range" | "program_cap" | "award" | "cohort_total" | "program_total" | "match_cap";
export type Amount = { kind: AmountKind; label: string; min: number | null; max: number | null };

export const money = (n: number) => "$" + n.toLocaleString("en-US");

/**
 * What RSF could realistically ask for. A program-specific cap beats a headline range.
 * Totals across many grantees and employee-match limits are never an ask size.
 */
export function askSize(amounts: Amount[]): { text: string; max: number | null; basis: string } {
  const cap = amounts.find((a) => a.kind === "program_cap");
  if (cap?.max != null) return { text: `Up to ${money(cap.max)}`, max: cap.max, basis: cap.label };
  const range = amounts.find((a) => a.kind === "range");
  if (range?.max != null)
    return {
      text: range.min != null ? `${money(range.min)} to ${money(range.max)}` : `Up to ${money(range.max)}`,
      max: range.max,
      basis: range.label,
    };
  const award = amounts.find((a) => a.kind === "award");
  if (award?.max != null) return { text: "Range unknown", max: null, basis: `One past award: ${money(award.max)}. ${award.label}` };
  const total = amounts.find((a) => a.kind === "cohort_total" || a.kind === "program_total");
  if (total?.max != null) return { text: "Range unknown", max: null, basis: `${money(total.max)} is a total across grantees, not an award size` };
  return { text: "Range unknown", max: null, basis: "No amount recorded" };
}

export type Ranked = { orgId: string; rank: number; reason: string };
export type Candidate = { id: string; cohort: string; lane: Lane };

/** Errors stop a save. Warnings are saved with the revision and hold back course readiness. */
export function checkShortlist(rows: Ranked[], candidates: Candidate[]) {
  const errors: string[] = [], warnings: string[] = [];
  if (rows.length !== 5) errors.push(`The shortlist needs exactly 5 institutions. It has ${rows.length}.`);
  if (new Set(rows.map((r) => r.orgId)).size !== rows.length) errors.push("The same institution appears twice.");
  if (rows.map((r) => r.rank).sort((a, b) => a - b).join() !== rows.map((_, i) => i + 1).join()) errors.push("Ranks must run from 1 with no gaps.");
  for (const r of rows) {
    const c = candidates.find((x) => x.id === r.orgId);
    if (!c || c.cohort !== "institution") errors.push(`${r.orgId} is not an institutional candidate.`);
    else if (c.lane === "blocked") errors.push(`${r.orgId} fails an eligibility rule. Move it to reserve or resolve the rule first.`);
    else if (c.lane === "provisional") warnings.push(`${r.orgId} has a rule only RSF or the funder can answer.`);
  }
  return { errors, warnings };
}

export type Audience = "internal" | "external";
export type ClaimForUse = { id: string; text: string; audience: string; revision: number; field?: string; stale?: string | null; cleared: { excerpt: string; revision: number } | null };

/** Outside readers only get wording a named person cleared, for the exact revision they cleared, while its source still stands. */
export function claimsFor(audience: Audience, claims: ClaimForUse[]): { id: string; text: string; field?: string }[] {
  if (audience === "internal") return claims.map((c) => ({ id: c.id, text: c.text, field: c.field }));
  return claims
    .filter((c) => c.audience !== "confidential" && !c.stale && c.cleared && c.cleared.revision === c.revision)
    .map((c) => ({ id: c.id, text: c.cleared!.excerpt, field: c.field }));
}

export type SponsorAnswer = { participated: "yes" | "no" | "unsure"; followUp: "yes" | "no" | "unsure"; contribution?: string; coordinator?: string };
export type Recommendation = { status: "waiting" | "ready" | "suppressed"; text: string; ask: string; caution: string };

/** A logo on a flyer proves an appearance. The ask depends on what staff say actually happened. */
export function recommendSponsorAsk(name: string, event: string, a: SponsorAnswer | null, nextEventConfirmed: boolean): Recommendation {
  const price = nextEventConfirmed ? "" : `Packages for the next tournament are not confirmed. Do not quote prices from ${event}.`;
  if (!a) return { status: "waiting", text: `Ask staff what ${name} actually did at ${event}`, ask: "", caution: "The flyer shows a logo. It does not show a payment, a tier or an introduction." };
  if (a.followUp === "no") return { status: "suppressed", text: `Do not contact ${name}`, ask: "", caution: "Staff said a follow-up is not welcome. Leave them out of group invitations too." };
  if (a.participated === "unsure" || a.followUp === "unsure") return { status: "waiting", text: `Find out who handled ${name} at ${event}`, ask: "", caution: "Participation or willingness is still unconfirmed." };
  const via = a.coordinator ? ` through ${a.coordinator}` : "";
  if (a.participated === "no") return { status: "ready", text: `Introduce RSF to ${name}${via}`, ask: "A short introductory conversation about supporting the next RSF golf tournament.", caution: `Staff say they did not take part, so do not call this a renewal. ${price}`.trim() };
  return { status: "ready", text: `Thank ${name} and open a renewal conversation${via}`, ask: "A 15-minute call about taking part in the next RSF golf tournament.", caution: price };
}

export const sentences = (t: string) => t.replace(/https?:\/\/\S+/g, "").split(/[.!?](?:\s|$)/).filter((s) => s.trim().length > 2).length;
export const slug = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
