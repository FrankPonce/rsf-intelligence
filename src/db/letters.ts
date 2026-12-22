import fs from "node:fs/promises";
import { ACTOR, audit, db } from "./client";
import { buildDraft, getDraft, need, Refused, tx } from "./mutations";
import { getProspects, type Prospect } from "./queries";
import { opt, type In } from "./records";
import { claimsFor } from "@/domain/rules";
import type { Format } from "@/domain/compose";
import { checksFor, invented, letterFacts, plain, prompt, recipient, tidy, wrap, type Letter } from "@/domain/letter";

/** Any service with an OpenAI-style chat address works. The key stays on this computer and is read only when a letter is written. */
const URL_ = () => (process.env.RSF_AI_URL ?? "https://inference.verda.com/v1").replace(/\/$/, ""), MODEL = () => process.env.RSF_AI_MODEL ?? "deepseek-4-1-flash-1214";
export const aiOn = () => !process.env.RSF_HOSTED && !!(process.env.RSF_AI_KEY || process.env.RSF_AI_KEY_FILE);
const key = async () => { try { return (process.env.RSF_AI_KEY ?? (await fs.readFile(process.env.RSF_AI_KEY_FILE!, "utf8"))).trim(); } catch { throw new Refused("The AI key file could not be read. Check RSF_AI_KEY_FILE.", 503); } };
type Msg = { role: "system" | "user" | "assistant"; content: string };
async function ask(messages: Msg[]): Promise<Record<string, unknown> & { raw: string }> {
  const r = await fetch(URL_() + "/chat/completions", { method: "POST", redirect: "error", signal: AbortSignal.timeout(60_000), headers: { "content-type": "application/json", authorization: `Bearer ${await key()}` }, body: JSON.stringify({ model: MODEL(), messages, temperature: 0.6, max_tokens: 1200, response_format: { type: "json_object" } }) }).catch((e) => { if (e instanceof Refused) throw e; throw new Refused("The AI service did not answer. Try again in a minute.", 502); });
  if (!r.ok) throw new Refused(r.status === 401 || r.status === 403 ? "The AI service did not accept the key." : r.status === 402 ? "The AI account is out of credit." : r.status === 429 ? "The AI service is busy. Try again in a minute." : `The AI service answered with an error (${r.status}).`, 502);
  try { const raw = String(((await r.json()) as { choices: { message: { content: string } }[] }).choices[0].message.content), o = JSON.parse(raw.replace(/^```(?:json)?|```$/g, "")); if (!o || typeof o !== "object") throw 0; return { ...o, raw }; } catch { throw new Refused("The AI service sent back something unreadable. Try again.", 502); }
}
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

const one = async (id: string) => { const p = (await getProspects()).find((x) => x.id === id); if (!p) throw new Refused("That record does not exist.", 404); if (p.action?.status === "suppressed") throw new Refused(`Staff said ${p.name} does not want a follow-up.`, 403); return p; };
export type LetterRow = { org_id: string; to_name: string | null; to_role: string | null; to_email: string | null; subject: string; body: string; why: string; facts: { id: string; revision: number }[]; model: string | null; by_name: string; day: string };
export type Ready = { p: Prospect; letter: LetterRow | null; checks: string[]; old: boolean };

/** The top five with their letters. A letter whose facts changed since it was written says so. */
export async function getReady(): Promise<Ready[]> {
  const ps = (await getProspects()).filter((p) => p.rank && p.action?.status !== "suppressed").sort((a, b) => a.rank! - b.rank!), { rows } = await (await db()).query<LetterRow>("select org_id,to_name,to_role,to_email,subject,body,why,facts,model,by_name,to_char(at,'YYYY-MM-DD') as day from letter");
  return ps.map((p) => { const letter = rows.find((r) => r.org_id === p.id) ?? null; return { p, letter, checks: checksFor(p), old: !!letter && letter.facts.some((f) => { const c = p.claims.find((x) => x.id === f.id); return !c || !!c.stale || c.revision !== f.revision; }) }; });
}
export async function writeLetter(orgId: string) {
  const p = await one(orgId), to = recipient(p), facts = letterFacts(p); let l: Letter = plain(p, to); const ai = aiOn();
  if (ai) { const q = prompt(p, to); l = await write(q.source, [{ role: "system", content: q.system }, { role: "user", content: q.user }], (o) => { const [subject, body, why] = [o.subject, o.body, o.why].map((x) => (typeof x === "string" ? tidy(x) : "")); return subject && body.length > 80 ? { value: { subject, body, why }, text: `${subject}\n${body}\n${why}` } : null; }); }
  await tx(async (t) => {
    await t.query(`insert into letter(org_id,to_name,to_role,to_email,subject,body,why,facts,model,by_name) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict(org_id) do update set to_name=excluded.to_name,to_role=excluded.to_role,to_email=excluded.to_email,subject=excluded.subject,body=excluded.body,why=excluded.why,facts=excluded.facts,model=excluded.model,by_name=excluded.by_name,at=now()`,
      [p.id, to.name, to.role, to.email, l.subject, wrap(to, l.body), l.why, JSON.stringify(facts.map(({ id, revision }) => ({ id, revision }))), ai ? MODEL() : null, ACTOR]);
    await audit(t, "letter", p.id, ai ? `Email written by AI (${MODEL()}) from recorded facts` : "Email written from recorded facts");
  });
  await buildDraft(p.id, "brief"); return { ok: true };
}
export async function saveLetter(orgId: string, b: In) {
  const p = await one(orgId), by = need(b.by, "Your name"), email = opt(b.to_email); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refused("That email address does not look right.");
  await tx(async (t) => { const r = await t.query("update letter set to_email=$2,subject=$3,body=$4,by_name=$5,at=now() where org_id=$1 returning org_id", [p.id, email, need(b.subject, "A subject"), need(b.body, "The email"), by]); if (!r.rows.length) throw new Refused("Write the email first.", 404); await audit(t, "letter", p.id, "Email edited", null, null, by); });
  return { ok: true };
}

/** Rewrites an outside draft in Studio. Only wording cleared for outside use is sent, and the result is a suggestion until a person takes it. */
export async function rewriteDraft(orgId: string, format: Format, b: In) {
  if (!aiOn()) throw new Refused("Add an AI key first. The README says how.", 503);
  const p = await one(orgId), d = await getDraft(orgId, format); if (!d) throw new Refused("Create the draft first.", 404);
  if (d.audience !== "external") throw new Refused("Meeting briefs hold internal facts, so they never go to an AI service.", 403);
  const cleared = claimsFor("external", p.claims), ids = new Set(cleared.map((c) => c.id));
  if (d.sections.some((s) => s.claimIds.some((id) => !ids.has(id)))) throw new Refused("A fact in this draft is no longer cleared. Refresh the draft first.", 409);
  const open = d.sections.filter((s) => ["subject", "need", "why", "ask", "next"].includes(s.key) && !s.locked && s.body.trim()); if (!open.length) throw new Refused("Every written section is locked.");
  const source = [p.name, ...d.sections.map((s) => s.body), ...cleared.map((c) => c.text), "Reggie Stephens Foundation"].join("\n"), tone = { shorter: "Make it shorter.", warmer: "Make it warmer.", formal: "Make it more formal." }[String(b.tone)] ?? "Make it read naturally.";
  const texts = await write(source, [{ role: "system", content: `You edit outreach text for a small youth nonprofit. ${tone} Keep every fact exactly as it is. Never add a number, name, date, result, amount, promise or claim. Plain words, no dashes as punctuation, no flattery. Return JSON with exactly these keys, each a string: ${open.map((s) => s.key).join(", ")}.` }, { role: "user", content: JSON.stringify(Object.fromEntries(open.map((s) => [s.key, s.body]))) }],
    (o) => (open.every((s) => typeof o[s.key] === "string" && (o[s.key] as string).trim()) ? { value: Object.fromEntries(open.map((s) => [s.key, tidy(o[s.key] as string)])), text: open.map((s) => o[s.key]).join("\n") } : null));
  await tx((t) => audit(t, "letter", p.id, `AI (${MODEL()}) suggested wording for a draft`)); return { texts };
}
