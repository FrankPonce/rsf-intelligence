/** Writes a message to one person from checked facts. Studio's emails and the first messages on Ideas both come from here. */
import { Refused } from "@/db/refused";
import { assemble, drift, faults, headless, POLISH, PROOF, tidy, type Asked, type Gift, type Kit, type Letter, type To } from "@/domain/letter";
import { namesPupil, personal } from "@/domain/evidence";
import type { Fact } from "@/domain/facts";
import type { Signal } from "@/domain/signals";
import { askInLine as ask, type Msg } from "./ai";
import type { Cand, Profile } from "./run";
import { spell } from "@/domain/research";

const YOUNG = /\b(youth|young|school|sport|athlet|girls|boys|student|child|kids|college|scholar|recreation|mentor|trades|career)/i;
/** A line that singles out one pupil never goes into a message or an export. */
export const PUPIL = { test: namesPupil };
const purpose = (t: string) => (t.match(/\byear ending \d{4} for (?:for )?(.{4,120}?)\.?$/) ?? (/year ending/.test(t) ? null : t.match(/\bfor (?:for )?([^.]{4,120})\.?$/)))?.[1] ?? "";
/** What a funder paid for, as records and not as sentences. A sponsor's logo or a line with no named receiver is not a gift. Sport first, then other work with young people. */
export function giftsOf(facts: Fact[], topic: string): Gift[] {
  const sport = /\b(sport|athlet|football|futbol|soccer|fitness|recreation|police activities)/i, key = new Set(topic.toLowerCase().match(/[a-z]{5,}/g) ?? []), worth = (f: Fact) => (sport.test(f.text) ? 4 : 0) + (YOUNG.test(f.text) ? 3 : 0) + (f.from === "return" ? 1 : 0) + Math.min(2, (f.text.toLowerCase().match(/[a-z]{5,}/g) ?? []).filter((w) => key.has(w)).length);
  return facts.filter((f) => f.kind === "award" && f.data.who && /\b(gave|awarded|granted|funded|grant)\b/i.test(f.text) && !/sponsor/i.test(f.text) && YOUNG.test(f.text) && !personal(String(f.data.who)) && !namesPupil(f.text) && !(/\b(music|opera|symphony|theat(re|er)|ballet|orchestra)\b/i.test(String(f.data.who)) && !/music|art/i.test(topic))).sort((a, b) => worth(b) - worth(a)).map((f) => ({ to: spell(String(f.data.who)), purpose: purpose(f.text), year: f.text.match(/year ending (\d{4})/)?.[1] ?? "" }));
}
/** What RSF and an organization have really done together, from RSF's own public pages. "Knows them" is not enough to open an email with. */
export function sharedWith(me: Profile, org: string): string[] {
  // The whole name has to match. "Community Foundation" cut down to "Community" once gave a funder credit for what Community Television did.
  const name = org.replace(/,? (inc|llc|corporation|company)\b\.?$/i, "").trim(), hit = (t: string) => name.length > 3 && t.includes(name);
  return [...(me.deep ?? []).map((f) => f.text).filter((t) => hit(t) && !PUPIL.test(t)), ...(me.ties ?? []).filter((t) => t.kind === "org" && t.sure && hit(t.name) && !/records show/i.test(t.text)).map((t) => t.text)].slice(0, 3);
}
export function kitOf(me: Profile, c: Cand | null, to: Pick<To, "name" | "friend">, x: { idea: Kit["idea"]; reasons: Pick<Signal, "kind" | "text" | "person">[]; target?: Kit["target"]; shared?: string[]; topic?: string }): Kit {
  const shut = new Set(c?.shut ?? []), facts = (c?.facts ?? []).filter((f) => !shut.has(f.id)), same = (n: string) => !!to.name && n.toLowerCase().startsWith(to.name.toLowerCase()), seat = me.people.find((p) => same(p.name));
  const reader = [...(x.shared ?? []), ...(me.ties ?? []).filter((t) => same(t.name) && t.sure).map((t) => t.text.replace(/^Thanked by RSF for/, `The Reggie Stephens Foundation publicly thanked ${to.name} for`)), ...(seat ? [`${to.name} is on the board or staff of the Reggie Stephens Foundation: ${seat.title}.`] : [])];
  if (reader.length > 1 && seat) reader.pop(); // Nobody needs their own job title read to them.
  return { reader: [...new Set(reader)], insider: !!seat, target: x.target ?? null, idea: x.idea && { title: x.idea.title, what: x.idea.what }, seat: seat?.title ?? null, now: x.reasons.filter((r) => r.kind !== "interest" || r.person === to.name).slice(0, 3).map((r) => r.text), gifts: giftsOf(facts, `${x.topic ?? ""} ${x.idea?.title ?? ""} ${x.idea?.what ?? ""}`), them: facts.filter((f) => ["focus", "rule"].includes(f.kind)).slice(0, 24).map((f) => f.text), rsf: (me.deep ?? []).map((f) => f.text).filter((t) => !PUPIL.test(t)) };
}
/** Smooths a correct email. If it cannot be done without changing a fact, the plain one goes out. */
async function smooth(l: Letter, q: Asked): Promise<Letter> {
  let messages: Msg[] = [{ role: "system", content: POLISH }, { role: "user", content: l.body }];
  for (let i = 0; i < 3; i++) {
    const o = await ask(messages, { temperature: 0.7 }).catch(() => null), body = typeof o?.body === "string" ? headless(tidy(o.body), q.name) : ""; if (!o || !body) return l; const bad = drift(l.body, body, q);
    if (!bad.length) { const odd = (await ask([{ role: "system", content: PROOF }, { role: "user", content: `FACTS, all true:\n${l.body}\n\nEMAIL TO CHECK\n${body}` }], { temperature: 0 }).catch(() => null))?.unsupported; if (Array.isArray(odd)) bad.push(...odd.filter((x) => typeof x?.phrase === "string" && x.phrase.length > 3 && body.includes(x.phrase.trim().replace(/[.]+$/, ""))).slice(0, 3).map((x) => `The email did not say "${x.phrase.trim()}"`)); }
    if (!bad.length) return { ...l, body }; messages = [...messages.slice(0, 2), { role: "assistant", content: o.raw }, { role: "user", content: `Fix only this. ${bad.join(". ")}.` }];
  }
  return l;
}
/** Two goes at the blanks, each sent back with what is wrong until it passes and then smoothed. A cold reader picks the one they would answer. */
export async function compose(q: Asked, to: Pick<To, "name" | "role">): Promise<Letter> {
  let last: string[] = [];
  const draft = async (): Promise<Letter | null> => {
    let messages: Msg[] = [{ role: "system", content: q.system }, { role: "user", content: q.user }];
    for (let i = 0; i < 4; i++) {
      const o = await ask(messages, { temperature: 0.6 }), bad = faults(o, q), body = assemble(q, o);
      if (!bad.length) { const odd = (await ask([{ role: "system", content: PROOF }, { role: "user", content: `${q.user}\n\nFILLED IN\n${body}` }], { temperature: 0 })).unsupported; if (Array.isArray(odd)) bad.push(...odd.filter((x) => typeof x?.phrase === "string" && x.phrase.length > 3 && body.includes(x.phrase.trim().replace(/[.]+$/, "")) && !q.paragraphs.flat().some((y) => "fixed" in y && y.fixed.includes(x.phrase.trim().replace(/[.]+$/, "")))).slice(0, 3).map((x) => `The facts do not say "${x.phrase.trim()}". Cut it`)); }
      if (!bad.length) return smooth({ subject: tidy(String(o.subject)), body, why: typeof o.why === "string" ? tidy(o.why) : "" }, q);
      last = bad; messages = [...messages.slice(0, 2), { role: "assistant", content: o.raw }, { role: "user", content: `Fix only this and return the same JSON shape. ${bad.join(". ")}.` }];
    }
    return null;
  };
  const tried = await Promise.allSettled([draft(), draft()]), good = tried.flatMap((x) => (x.status === "fulfilled" && x.value ? [x.value] : []));
  if (!good.length) { const broke = tried.find((x) => x.status === "rejected"); if (broke) throw broke.reason; throw new Refused(`The AI could not write one worth sending (${last.slice(0, 2).join(". ")}), so nothing was saved. Try again or write it yourself.`, 422); }
  if (good.length === 1) return good[0];
  const r = await ask([{ role: "system", content: `You are ${to.name ?? "a grants officer"}${to.role ? `, ${to.role}` : ""}. You get many emails and answer few. Pick the one you would answer today: it is about you and not any funder, it is clear what the sender does, and you know exactly what to do next. Mark down vague talk, lists of facts, and anything that reads like a template. Return JSON {"pick": number}.` }, { role: "user", content: good.map((l, i) => `EMAIL ${i + 1}\nSubject: ${l.subject}\n${l.body}`).join("\n\n") }], { temperature: 0 }).catch(() => null);
  return good[Number(r?.pick) - 1] ?? good[0];
}
