/**
 * A wrong contact is a mistake, not a matter of taste. When the second reader says who the first question should really go to,
 * and the funder's own page backs it up, the plan is corrected whatever its score. A better idea still has to earn its place. No I/O.
 */
import type { Fact, Raw } from "./facts";
import type { Opening } from "./opportunity";
import type { Review } from "./quality";
import { entityKey } from "./research";

export type Contact = NonNullable<Opening["person"]>;
export type Correction = { from: string; to: string; why: string };
const s = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), flat = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, last = (n: string) => n.trim().split(/\s+/).at(-1)!;
/** Some requests have their own desk, and the funder's page says which. Then nobody has to point it out. */
const DESKS = [/\b(conference|community|meeting) rooms?\b|\broom reservations?\b|\breserve (a |the )?rooms?\b/i];
/** Names, addresses and numbers a sentence states. The first word of a sentence is only a word. */
const bits = (t: string) => (t.match(/[\w.+-]+@[\w.-]+\w|\d[\d,.]*\d|\d|(?<=[a-z,;:(] )\p{Lu}[\p{L}’'-]+/gu) ?? []).map((w) => flat(w).replace(/'s$|(?<=\p{L}{3})s$/u, ""));
/** "Call the clinic first" sends the question somewhere. Only being mentioned does not. */
const FIRST = (n: string) => new RegExp(`\\b(ask(ing)?|call|email|write to|contact|start with|redirect [^.]{0,60} to|check with|identify [^.]{0,40})\\b[^.]{0,12}${n.replace(/[^a-z0-9' ]/g, ".")}`);
/** What the second reader proposed, without the claims it was knocking down. An office named only in a wrong claim was not recommended. */
const meant = (r: Review) => [r.better, r.softer ?? "", ...r.wrong.map((w) => w.why)].join(" ");
export const saidBy = (r: Review) => [r.better, ...r.wrong.flatMap((w) => [w.claim, w.why])].join(" ");

export function corrected(r: Raw, x: Pick<Opening, "ask" | "person" | "funder">, facts: Fact[], review: Review, plan = ""): { person: Contact; ask: string; why: string } | null {
  if (r.wrong_contact !== true) return null; const name = s(r.name, 80), ask = s(r.ask, 340), why = s(r.why, 200), said = flat(meant(review)), low = flat(name); if (name.length < 4 || !/^Ask\b/.test(ask)) return null;
  if (x.person && flat(x.person.name) === low) return null;
  // A group this funder once paid is not one of its offices.
  const f = facts.find((y) => y.id === String(r.fact) && y.kind !== "award"), page = f ? flat(`${f.text} ${f.quote} ${f.data.name ?? ""} ${f.data.email ?? ""}`) : "", known = facts.filter((y) => y.kind === "contact" && flat(String(y.data.name ?? "")) === low && !!f), own = !!f && f.kind === "apply" && DESKS.some((d) => d.test(plan) && d.test(`${f.text} ${f.quote}`)), mails = [...new Set([...(f ? `${f.text} ${f.quote}`.match(MAIL) ?? [] : []), ...known.flatMap((y) => (y.data.email ? [String(y.data.email)] : []))].map((m) => m.toLowerCase().replace(/\.$/, "")))];
  let person: Contact;
  if (f) {
    // The page has to name them, and the second reader has to have meant them.
    if (!page.includes(low) || !(said.includes(low) || (last(name).length > 3 && known.length > 0 && said.includes(flat(last(name)))) || mails.some((m) => said.includes(m)) || own)) return null;
    const mine = known.find((y) => y.data.email)?.data.email, email = known.length ? (mine ? String(mine) : undefined) : mails.length === 1 ? mails[0] : mails.find((m) => said.includes(m)); person = { name, title: known.length ? String(known.find((y) => y.id === f.id)?.data.title ?? known.at(-1)!.data.title ?? "") : `Office at ${x.funder}`, ...(email ? { email } : {}), url: f.url, ...(known.length ? {} : { desk: true }) };
  } else {
    // Somebody outside the funder: only a full name the second reader gave, and it is shown without an address.
    if (!/^\p{Lu}/u.test(name) || name.split(" ").length < 2 || !FIRST(low).test(flat(review.better)) || entityKey(name) === entityKey(x.funder)) return null; person = { name, title: "Ask here first", url: "", desk: true };
  }
  if (!flat(ask).includes(low) && !flat(ask).includes(flat(last(name)))) return null;
  const have = flat(`${plan} ${x.ask} ${saidBy(review)} ${page} ${name} ${person.title} ${x.funder} RSF Reggie Stephens Foundation`); return bits(ask).every((b) => have.includes(b)) ? { person, ask, why } : null;
}
