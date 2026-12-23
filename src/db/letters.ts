import { aiOn, ask, MODEL, type Msg } from "@/intel/ai"; import { compose, kitOf } from "@/intel/writer";
import { ACTOR, audit, db, SAVES } from "./client";
import { buildDraft, getDraft, need, Refused, tx } from "./mutations";
import { getProspects, type Prospect } from "./queries";
import { opt, type In } from "./records"; import { getAbout } from "./about";
import { claimsFor } from "@/domain/rules";
import type { Format } from "@/domain/compose";
import type { Pin } from "@/domain/pin"; import { freshPin } from "./pins";
import { checksFor, invented, letterFacts, NO_KIT, plain, prompt, recipient, tidy, wrap, type Kit, type Letter, type To } from "@/domain/letter";
import type { Run } from "@/intel/run"; import { getIntel } from "./intel";

export { aiOn };
/** Two tries. Wording that adds a name or number of its own is never kept. */
async function write<T>(source: string, messages: Msg[], pick: (o: Record<string, unknown>) => { value: T; text: string } | null): Promise<T> {
  let bad: string[] = [];
  for (let i = 0; i < 2; i++) {
    const o = await ask(messages), got = pick(o); bad = got ? invented(source, got.text) : ["missing text"];
    if (got && !bad.length) return got.value;
    messages = [...messages, { role: "assistant", content: o.raw }, { role: "user", content: `Rewrite it. These are not in the facts, so remove them: ${bad.join(", ")}. Return the same JSON shape.` }];
  }
  throw new Refused(`The AI kept adding things that are not in the records (${bad.slice(0, 4).join(", ")}), so nothing was saved. Try again or write it yourself.`, 422);
}

/** The site is open to whoever has the link, so a day of rewriting has a limit. */
const budget = async () => { if (!SAVES) return; const { rows: [r] } = await (await db()).query<{ n: number }>("select count(*)::int n from audit where at>now()-interval '1 day' and summary like '%AI (%'"); if (r.n >= 40) throw new Refused("That is a lot of rewriting for one day. The AI writes again tomorrow, and you can still edit by hand.", 429); };
const one = async (id: string) => { const p = (await getProspects()).find((x) => x.id === id); if (!p) throw new Refused("That record does not exist.", 404); if (p.action?.status === "suppressed") throw new Refused(`Staff said ${p.name} does not want a follow-up.`, 403); return p; };
export type LetterRow = { org_id: string; to_name: string | null; to_role: string | null; to_email: string | null; subject: string; body: string; why: string; facts: { id: string; revision: number }[]; model: string | null; by_name: string; day: string; pin: Pin | null };
export type Ready = { p: Prospect; letter: LetterRow | null; checks: string[]; old: boolean };

/** The top five with their letters. A letter whose facts changed since it was written says so. */
export async function getReady(): Promise<Ready[]> {
  const ps = (await getProspects()).filter((p) => p.rank && p.action?.status !== "suppressed").sort((a, b) => a.rank! - b.rank!), { rows } = await (await db()).query<LetterRow>("select org_id,to_name,to_role,to_email,subject,body,why,facts,model,by_name,pin,to_char(at,'YYYY-MM-DD') as day from letter");
  return ps.map((p) => { const letter = rows.find((r) => r.org_id === p.id) ?? null; return { p, letter, checks: checksFor(p), old: !!letter && letter.facts.some((f) => { const c = p.claims.find((x) => x.id === f.id); return !c || !!c.stale || c.revision !== f.revision; }) }; });
}
/** What the latest research knows that belongs in an email to this reader. Facts from public pages only: private notes never pass through here. */
export async function kitFor(p: Prospect, to: To, pin: Pin | null): Promise<Kit> {
  const intel = await getIntel(), run = intel && (await (await db()).query<{ data: Run }>("select data from intel where id=$1", [intel.id])).rows[0]?.data; if (!intel || !run?.profile) return NO_KIT;
  const f = intel.finds.find((x) => x.orgId === p.id), c = (f && run.cands.find((x) => x.judged && (x.org === p.id || x.name === f.name))) ?? null, boss = p.people.find((x) => x.name !== to.name), shared = letterFacts(p).map((x) => x.text).filter((t) => /\bRSF\b|Reggie Stephens/.test(t));
  return kitOf(run.profile, c, to, { idea: pin, reasons: f?.reasons ?? [], target: to.friend && boss ? { name: boss.name, title: boss.title } : null, shared, topic: `${p.need ?? ""} ${p.action?.ask ?? ""}` });
}
export async function writeLetter(orgId: string) {
  await budget();
  const p = await one(orgId), to = recipient(p); if (!to.friend && !to.email) { const who = (await getIntel())?.finds.find((x) => x.orgId === p.id)?.dossier?.person; if (who?.email) Object.assign(to, { name: who.name, role: who.title, email: who.email }); }
  const facts = letterFacts(p), ai = aiOn(), pin = await freshPin(p), kit = ai || to.friend ? await kitFor(p, to, pin) : NO_KIT; if (kit.insider) to.role = `${kit.seat}, RSF`;
  const rsf = await getAbout(), l = ai ? await compose(prompt(p, to, kit, undefined, rsf), to) : plain(p, to, rsf);
  await tx(async (t) => {
    await t.query(`insert into letter(org_id,to_name,to_role,to_email,subject,body,why,facts,model,by_name,pin) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(org_id) do update set to_name=excluded.to_name,to_role=excluded.to_role,to_email=excluded.to_email,subject=excluded.subject,body=excluded.body,why=excluded.why,facts=excluded.facts,model=excluded.model,by_name=excluded.by_name,pin=excluded.pin,at=now()`,
      [p.id, to.name, to.role, to.email, l.subject, wrap(to, l.body), l.why, JSON.stringify(facts.map(({ id, revision }) => ({ id, revision }))), ai ? MODEL() : null, ACTOR, pin && JSON.stringify(pin)]);
    await audit(t, "letter", p.id, ai ? `Email written by AI (${MODEL()}) from recorded facts` : "Email written from recorded facts");
  });
  // Anything already made for them follows the new email, so no attachment is about something else.
  await buildDraft(p.id, "brief"); for (const k of ["one-pager", "deck"] as const) if (await getDraft(p.id, k)) await buildDraft(p.id, k); return { ok: true };
}
export async function saveLetter(orgId: string, b: In) {
  const p = await one(orgId), by = need(b.by, "Your name"), email = opt(b.to_email); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refused("That email address does not look right.");
  await tx(async (t) => { const r = await t.query("update letter set to_email=$2,subject=$3,body=$4,by_name=$5,at=now() where org_id=$1 returning org_id", [p.id, email, need(b.subject, "A subject"), need(b.body, "The email"), by]); if (!r.rows.length) throw new Refused("Write the email first.", 404); await audit(t, "letter", p.id, "Email edited", null, null, by); });
  return { ok: true };
}

/** Rewrites an outside draft in Studio. Only wording cleared for outside use is sent, and the result is a suggestion until a person takes it. */
export async function rewriteDraft(orgId: string, format: Format, b: In) {
  if (!aiOn()) throw new Refused("Add an AI key first. The README says how.", 503);
  await budget(); const p = await one(orgId), d = await getDraft(orgId, format); if (!d) throw new Refused("Create the draft first.", 404);
  if (d.audience !== "external") throw new Refused("Meeting briefs hold internal facts, so they never go to an AI service.", 403);
  const cleared = claimsFor("external", p.claims), ids = new Set(cleared.map((c) => c.id));
  if (d.sections.some((s) => s.claimIds.some((id) => !ids.has(id)))) throw new Refused("A fact in this draft is no longer cleared. Refresh the draft first.", 409);
  const open = d.sections.filter((s) => ["subject", "need", "why", "ask", "next"].includes(s.key) && !s.locked && s.body.trim()); if (!open.length) throw new Refused("Every written section is locked.");
  const source = [p.name, ...d.sections.map((s) => s.body), ...cleared.map((c) => c.text), "Reggie Stephens Foundation"].join("\n"), tone = { shorter: "Make it shorter.", warmer: "Make it warmer.", formal: "Make it more formal." }[String(b.tone)] ?? "Make it read naturally.";
  const texts = await write(source, [{ role: "system", content: `You edit outreach text for a small youth nonprofit. ${tone} Keep every fact exactly as it is. Never add a number, name, date, result, amount, promise or claim. Plain words, no dashes as punctuation, no flattery. Return JSON with exactly these keys, each a string: ${open.map((s) => s.key).join(", ")}.` }, { role: "user", content: JSON.stringify(Object.fromEntries(open.map((s) => [s.key, s.body]))) }],
    (o) => (open.every((s) => typeof o[s.key] === "string" && (o[s.key] as string).trim()) ? { value: Object.fromEntries(open.map((s) => [s.key, tidy(o[s.key] as string)])), text: open.map((s) => o[s.key]).join("\n") } : null));
  await tx((t) => audit(t, "letter", p.id, `AI (${MODEL()}) suggested wording for a draft`)); return { texts };
}
