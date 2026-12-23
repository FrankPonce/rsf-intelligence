import { claimsFor, type Audience } from "./rules";
import type { Prospect } from "@/db/queries";
import { sizeLabel } from "./door";

export type Section = { key: string; heading: string; body: string; base: string; locked: boolean; claimIds: string[]; proposed?: string };
export type Format = "email" | "one-pager" | "brief" | "deck";
export const FORMATS: { key: Format; label: string; audience: Audience; hint: string }[] = [
  { key: "email", label: "First email", audience: "external", hint: "Goes to the prospect" },
  { key: "one-pager", label: "One-page proposal", audience: "external", hint: "Goes to the prospect" },
  { key: "deck", label: "Pitch deck", audience: "external", hint: "Goes to the prospect" },
  { key: "brief", label: "Meeting brief", audience: "internal", hint: "For RSF staff only" },
];
type Gen = { key: string; heading: string; body: string; missing?: string; claimIds?: string[] };

/**
 * Builds a draft from recorded facts only. A gap is reported as missing, never filled in.
 * Outside drafts can only see wording that someone cleared.
 */
export function compose(p: Prospect, format: Format, actor: string, offer?: { who: string; plan: string; past: string[]; cost: string }, pin?: { title: string; what: string } | null): { sections: Gen[]; missing: string[] } {
  const audience = FORMATS.find((f) => f.key === format)!.audience;
  const usable = claimsFor(audience, p.claims), person = p.people[0], a = p.action;
  const get = (...fields: string[]) => usable.filter((c) => fields.includes(c.field ?? c.id.split("/").pop()!));
  const list = (xs: string[]) => xs.map((x) => "• " + x.replace(/\n/g, " ")).join("\n");
  const out: Gen[] = [];
  if (audience === "external") {
    const past = format === "email" ? [] : offer?.past ?? [], facts = get("funds", "framing", "precedent", "opening", "sponsor", "scale", "web");
    const why: Gen = { key: "why", heading: format === "email" ? "Why we're writing" : "Why this fits", body: [facts.map((f) => f.text).join(" "), ...past].filter(Boolean).join("\n"), claimIds: facts.map((f) => f.id), missing: facts.length || past.length ? undefined : "No facts are cleared for outside use yet. Clear at least one in the evidence panel." };
    const ask: Gen = { key: "ask", heading: "What we're asking", body: !a?.ask ? "" : format === "email" ? `We would like to ask for ${a.ask[0].toLowerCase()}${a.ask.slice(1)}` : a.ask, missing: a?.ask ? undefined : a?.status === "suppressed" ? "Staff said not to contact them." : "There is no approved ask yet. Answer the open staff question first." };
    if (format === "email") out.push(
      { key: "subject", heading: "Subject", body: "Reggie Stephens Foundation: a quick question" },
      { key: "greeting", heading: "Greeting", body: person ? `Hello ${person.name},` : "Hello,"}, why, ask,
      { key: "signoff", heading: "Sign-off", body: `Thank you,\n${actor === "Researcher" ? "Reggie Stephens Foundation" : actor + "\nReggie Stephens Foundation"}` });
    else out.push(...(offer?.who ? [{ key: "who", heading: "Who we are", body: offer.who }] : []), { key: "need", heading: "What support would make possible", body: offer?.plan ?? "", missing: offer?.plan ? undefined : "Add an outcome that RSF staff have cleared for sharing." }, why, ...(offer?.cost ? [{ key: "cost", heading: "What it would cost", body: offer.cost }] : []), ask,
      { key: "next", heading: "Next step", body: `${a?.owner ?? "Reggie Stephens"} at the Reggie Stephens Foundation will follow up.` });
  } else {
    const open = p.questions.filter((q) => q.status === "open"), hist = p.offers;
    out.push(
      ...(pin ? [{ key: "idea", heading: "The idea in the email and the proposal", body: `${pin.title}. ${pin.what}` }] : []),
      { key: "goal", heading: "Goal of the conversation", body: [a?.text, a?.ask].filter(Boolean).join("\n"), missing: a ? undefined : "No next step recorded." },
      { key: "who", heading: "Who to talk to", body: p.people.map((x) => `${x.name}, ${x.title}. ${x.why}${x.channel ? ` (${x.channel})` : ""}`).join("\n"), missing: p.people.length ? undefined : "No named contact has been verified." },
      { key: "route", heading: "Route in", body: p.edges.map((e) => `${e.from_node} ${e.verb} ${e.to_node} (${EDGE_LABEL[e.state] ?? e.state})`).join("\n") || "No existing link. This would be direct outreach." },
      { key: "size", heading: "What a gift could be", body: `${sizeLabel(p.size.basis)}: ${p.size.text}. ${p.size.basis}.` },
      { key: "know", heading: "What we know", body: list(get("funds", "precedent", "opening", "sponsor").map((c) => c.text)), claimIds: get("funds", "precedent", "opening", "sponsor").map((c) => c.id) },
      ...(hist.length ? [{ key: "history", heading: "Past offers, not current prices", body: list(hist.map((o) => `${o.year} ${o.label}: $${o.price}. ${o.includes}.`)) }] : []),
      { key: "open", heading: "Settle before the call", body: list([...open.map((q) => q.text), ...(a?.caution ? [a.caution] : [])]) || "Nothing outstanding." });
  }
  return { sections: out, missing: out.filter((s) => s.missing).map((s) => `${s.heading}: ${s.missing}`) };
}

export const EDGE_LABEL: Record<string, string> = { documented: "documented", confirmed: "confirmed by staff", reported: "RSF says so", hypothesized: "likely", declined: "declined" };

/** Locked or hand-edited sections keep the person's words. A newer version is offered beside them. */
export function mergeSections(prev: Section[] | null, next: Gen[]): Section[] {
  return next.map((g) => {
    const p = prev?.find((s) => s.key === g.key);
    const fresh: Section = { key: g.key, heading: g.heading, body: g.body, base: g.body, locked: false, claimIds: g.claimIds ?? [] };
    if (!p) return fresh;
    if (p.locked || p.body !== p.base) return { ...p, heading: g.heading, claimIds: g.claimIds ?? [], proposed: g.body !== p.base && g.body !== p.body ? g.body : undefined };
    return fresh;
  });
}
export const stillMissing = (sections: Section[], missing: string[]) => missing.filter((m) => { const s = sections.find((x) => m.startsWith(x.heading + ":")); return !s?.body.trim(); });
