import crypto from "node:crypto";
import { Refused } from "./refused";
import fs from "node:fs/promises";
import path from "node:path";
import { ACTOR, audit, db, exportDir } from "./client";
import { getProspects, getShortlist, shortlistCheck, type Prospect } from "./queries";
import { recommendSponsorAsk, type Ranked, type SponsorAnswer } from "@/domain/rules";
import { compose, FORMATS, mergeSections, stillMissing, type Format, type Section } from "@/domain/compose";

export { Refused };
export const need = (v: unknown, what: string) => { if (typeof v !== "string" || !v.trim()) throw new Refused(`${what} is required.`); return v.trim(); };
const prospect = async (id: string): Promise<Prospect> => { const p = (await getProspects()).find((x) => x.id === id); if (!p) throw new Refused("That record does not exist.", 404); return p; };

export async function tx<T>(fn: (q: Awaited<ReturnType<typeof db>>) => Promise<T>) {
  const pg = await db();
  return pg.transaction((t) => fn(t as unknown as typeof pg)) as Promise<T>;
}

export type AnswerInput = { by: string; visibility: "internal" | "confidential"; evidence?: string; result?: string } & Partial<SponsorAnswer>;

/** One staff answer closes the question, updates what it affects and records who said it. */
export async function answerQuestion(id: string, a: AnswerInput) {
  const who = need(a.by, "The name of the person confirming this");
  const visibility = a.visibility === "confidential" ? "confidential" : "internal";
  const effect = await tx(async (q) => {
    const { rows: [x] } = await q.query<{ org_id: string; kind: string; target: string; name: string; status: string; answer: unknown }>("select q.*, o.name from question q join org o on o.id=q.org_id where q.id=$1 for update of q", [id]);
    if (!x) throw new Refused("That question does not exist.", 404);
    let summary = "", status = "answered";
    const pick = (allowed: string[], v = a.result) => { if (!v || !allowed.includes(v)) throw new Refused(`Choose one of: ${allowed.join(", ")}.`); return v; };
    if (x.kind === "gate") {
      const state = pick(["pass", "fail", "unresolved"]);
      if (state !== "unresolved") need(a.evidence, "A short note on how you know");
      else status = "open";
      await q.query("update gate set state=$2, origin='staff', basis=$3, checked_at=now() where id=$1", [x.target, state, `${who}: ${a.evidence || "still checking"}`]);
      summary = `${x.name}: eligibility rule marked ${state === "pass" ? "met" : state === "fail" ? "not met" : "still open"}`;
    } else if (x.kind === "route") {
      const state = pick(["confirmed", "declined"]);
      await q.query("update edge set state=$2, origin='staff', note=$3 where id=$1", [x.target, state, `${who}: ${a.evidence ?? ""}`]);
      summary = `${x.name}: introduction ${state}`;
    } else if (x.kind === "event") {
      const r = pick(["yes", "no"]);
      status = r === "yes" ? "answered" : "open";
      summary = r === "yes" ? "Next tournament date and packages confirmed" : "Next tournament is not confirmed yet";
    } else {
      const yn = ["yes", "no", "unsure"];
      pick(yn, a.participated); pick(yn, a.followUp);
      if (a.participated === "unsure" || a.followUp === "unsure") status = a.followUp === "no" ? "answered" : "open";
      summary = `${x.name}: took part ${a.participated}, follow-up welcome ${a.followUp}`;
    }
    const answer = { result: a.result, participated: a.participated, followUp: a.followUp, contribution: a.contribution, coordinator: a.coordinator, evidence: a.evidence };
    await q.query("update question set status=$2, answer=$3, answered_by=$4, visibility=$5, answered_at=now() where id=$1", [id, status, JSON.stringify(answer), who, visibility]);
    await audit(q, "answer", x.org_id, summary, x.answer, answer, who);
    if (x.kind === "sponsor" || x.kind === "event") await refreshSponsorActions(q, x.kind === "sponsor" ? x.org_id : null);
    return summary;
  });
  return { summary: effect };
}

async function refreshSponsorActions(q: Awaited<ReturnType<typeof db>>, only: string | null) {
  const { rows: [ev] } = await q.query<{ name: string; done: boolean }>("select o.name, (q.status='answered') as done from question q join org o on o.id=q.org_id where q.kind='event' limit 1");
  const { rows } = await q.query<{ org_id: string; name: string; answer: SponsorAnswer | null }>("select q.org_id,o.name,q.answer from question q join org o on o.id=q.org_id where q.kind='sponsor' and o.cohort='sponsor' and ($1::text is null or q.org_id=$1)", [only]);
  for (const s of rows) {
    const r = recommendSponsorAsk(s.name, ev?.name ?? "the last event", s.answer, ev?.done ?? false);
    await q.query("update action set text=$2, ask=$3, caution=$4, status=case when $5='ready' and status='done' then 'done' when $5='ready' then 'open' else $5 end, updated_at=now() where org_id=$1", [s.org_id, r.text, r.ask, r.caution, r.status]);
  }
}

export async function clearClaim(id: string, b: { excerpt: string; by: string; revision: number }) {
  const excerpt = need(b.excerpt, "The wording to clear"), who = need(b.by, "The name of the person clearing this");
  await tx(async (q) => {
    const { rows: [c] } = await q.query<{ revision: number; audience: string; org_id: string; text: string; stale: string | null }>("select * from claim where id=$1 and current", [id]);
    if (!c) throw new Refused("That fact does not exist.", 404);
    if (c.audience === "confidential") throw new Refused("This source is confidential and cannot be cleared for outside use.", 403);
    if (c.stale) throw new Refused("The source of this fact changed. Check the fact first, then clear wording.", 409);
    if (c.revision !== b.revision) throw new Refused("This fact changed since you opened it. Reload and read the new version first.", 409);
    await q.query("insert into clearance(claim_id,revision,excerpt,by_name) values($1,$2,$3,$4)", [id, c.revision, excerpt, who]);
    await audit(q, "clearance", c.org_id, "Cleared wording for outside use", c.text, excerpt, who);
  });
  return { ok: true };
}

export async function saveShortlist(b: { rows: Ranked[]; note: string; expectedRevision: number }) {
  const note = need(b.note, "A reason for the change");
  if (!Array.isArray(b.rows)) throw new Refused("Ranks are missing.");
  const rows = b.rows.map((r) => ({ orgId: String(r.orgId), rank: Number(r.rank), reason: String(r.reason ?? "").trim() })).sort((x, y) => x.rank - y.rank);
  const { errors, warnings } = await shortlistCheck(rows);
  if (errors.length) throw new Refused(errors.join(" "), 422);
  return tx(async (q) => {
    const { rows: [cur] } = await q.query<{ revision: number; rows: Ranked[] }>("select revision,rows from shortlist order by revision desc limit 1 for update");
    const rev = cur?.revision ?? 0;
    if (rev !== b.expectedRevision) throw new Refused("Someone saved a newer ranking. Reload to see it, then make your change again.", 409);
    await q.query("insert into shortlist(revision,actor,note,rows,warnings) values($1,$2,$3,$4,$5)", [rev + 1, ACTOR, note, JSON.stringify(rows), JSON.stringify(warnings)]);
    await audit(q, "shortlist", "shortlist", `Ranking revision ${rev + 1}: ${note}`, cur?.rows ?? null, rows);
    return { revision: rev + 1, warnings };
  });
}

export async function updateAction(id: string, b: { owner?: string; due?: string | null; status?: string }) {
  if (b.status && !["open", "done"].includes(b.status)) throw new Refused("Status must be open or done.");
  if (b.due && !/^\d{4}-\d\d-\d\d$/.test(b.due)) throw new Refused("Use a date like 2027-01-15.");
  await tx(async (q) => {
    const { rows: [a] } = await q.query<{ org_id: string; status: string; owner: string; due: string }>("select org_id,status,owner,to_char(due,'YYYY-MM-DD') due from action where id=$1 for update", [id]);
    if (!a) throw new Refused("That action does not exist.", 404);
    if (b.status && !["open", "done"].includes(a.status)) throw new Refused("Answer the staff question before changing this action.", 409);
    await q.query("update action set owner=$2, due=$3, status=$4, updated_at=now() where id=$1", [id, (b.owner ?? a.owner ?? "").trim() || null, b.due === undefined ? a.due : b.due || null, b.status ?? a.status]);
    await audit(q, "action", a.org_id, b.status === "done" ? "Next step marked done" : "Next step assigned", a, b);
  });
  return { ok: true };
}

export type DraftRow = { id: string; org_id: string; format: Format; audience: "internal" | "external"; revision: number; sections: Section[]; missing: string[]; pin?: string | null };
export async function getDraft(orgId: string, format: Format) {
  const q = await db();
  return (await q.query<DraftRow>("select * from draft where id=$1", [`${orgId}/${format}`])).rows[0] ?? null;
}

async function storeDraft(q: Awaited<ReturnType<typeof db>>, d: DraftRow) {
  await q.query(`insert into draft(id,org_id,format,audience,revision,sections,missing,pin) values($1,$2,$3,$4,$5,$6,$7,$8)
    on conflict(id) do update set revision=excluded.revision, sections=excluded.sections, missing=excluded.missing, pin=excluded.pin, updated_at=now()`, [d.id, d.org_id, d.format, d.audience, d.revision, JSON.stringify(d.sections), JSON.stringify(d.missing), d.pin ?? null]);
  await q.query("insert into draft_revision(draft_id,revision,sections,actor) values($1,$2,$3,$4)", [d.id, d.revision, JSON.stringify(d.sections), ACTOR]);
}

const made = async (p: Prospect, format: Format) => compose(p, format, ACTOR, format === "one-pager" || format === "deck" ? await (await import("./proposal")).offerFor(p) : undefined, format === "brief" ? await (await import("./pins")).pinFor(p) : null);
export async function buildDraft(orgId: string, format: Format) {
  const f = FORMATS.find((x) => x.key === format);
  if (!f) throw new Refused("Unknown draft type.");
  const p = await prospect(orgId);
  if (f.audience === "external" && p.action?.status === "suppressed") throw new Refused(`Staff said ${p.name} does not want a follow-up, so outreach drafts are off.`, 403);
  const prev = await getDraft(orgId, format), next = await made(p, format), sections = mergeSections(prev?.sections ?? null, next.sections);
  const missing = stillMissing(sections, next.missing), pin = (await (await import("./pins")).pinFor(p))?.version ?? null;
  if (prev && JSON.stringify([prev.sections, prev.missing, prev.pin ?? null]) === JSON.stringify([sections, missing, pin])) return prev;
  const d: DraftRow = { id: `${orgId}/${format}`, org_id: orgId, format, audience: f.audience, revision: (prev?.revision ?? 0) + 1, sections, missing, pin };
  await tx((q) => storeDraft(q, d));
  return d;
}

export async function saveDraft(orgId: string, format: Format, b: { sections: { key: string; body: string; locked: boolean; acceptProposed?: boolean }[]; expectedRevision: number }) {
  const prev = await getDraft(orgId, format);
  if (!prev) throw new Refused("Create the draft first.", 404);
  if (prev.revision !== b.expectedRevision) throw new Refused("This draft was saved somewhere else. Reload before editing.", 409);
  const sections = prev.sections.map((s) => {
    const e = b.sections.find((x) => x.key === s.key);
    if (!e) return s;
    if (e.acceptProposed && s.proposed != null) return { ...s, body: s.proposed, base: s.proposed, proposed: undefined, locked: false };
    return { ...s, body: String(e.body), locked: !!e.locked };
  });
  const p = await prospect(orgId), d = { ...prev, sections, revision: prev.revision + 1, missing: stillMissing(sections, (await made(p, format)).missing) };
  await tx((q) => storeDraft(q, d));
  return d;
}

export async function addNote(b: { kind: string; subject?: string; text: string }) {
  const kind = b.kind === "counterargument" ? "counterargument" : "note";
  await tx((q) => audit(q, kind, b.subject || "research", need(b.text, "A note")));
  return { ok: true };
}

export async function attest(id: string, b: { by: string; link?: string }) {
  if (b.link && !/^https:\/\//.test(b.link)) throw new Refused("Links must start with https://");
  await tx(async (q) => {
    await q.query("insert into attestation(requirement,by_name,link,at) values($1,$2,$3,now()) on conflict(requirement) do update set by_name=excluded.by_name, link=excluded.link, link_state=case when attestation.link is distinct from excluded.link then null else attestation.link_state end, at=now()", [id, need(b.by, "Your name"), b.link || null]);
    await audit(q, "submitted", id, `${id} recorded as submitted`, null, b, b.by);
  });
  return { ok: true };
}

/** Same content gives back the same file. New content gets the next revision and the old file stays. */
export async function recordExport(subject: string, format: string, ext: string, audience: string, wip: boolean, snapshot: unknown, render: () => Promise<Buffer>) {
  const q = await db(), digest = crypto.createHash("sha256").update(JSON.stringify([subject, format, wip, snapshot, ...(ext === "pdf" ? [ext] : [])])).digest("hex");
  const { rows: [old] } = await q.query<{ id: string; file: string; revision: number }>("select id,file,revision from export where id=$1", [digest.slice(0, 16)]);
  const dir = exportDir();
  await fs.mkdir(dir, { recursive: true });
  if (old) {
    const there = await fs.access(path.join(dir, old.file)).then(() => true, () => false);
    if (!there) await fs.writeFile(path.join(dir, old.file), await render());
    return { ...old, reused: true };
  }
  const { rows: [{ n }] } = await q.query<{ n: number }>("select coalesce(max(revision),0)::int n from export where subject=$1 and format=$2", [subject, format]);
  const id = digest.slice(0, 16), file = `${wip ? "WIP-" : ""}${subject.replace(/[^a-z0-9]+/gi, "-")}-${format}-r${n + 1}.${ext}`;
  await fs.writeFile(path.join(dir, file), await render());
  await tx(async (t) => {
    await t.query("insert into export(id,subject,format,revision,digest,file,audience,wip,snapshot) values($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, subject, format, n + 1, digest, file, audience, wip, JSON.stringify(snapshot)]);
    await audit(t, "export", subject, `Exported ${file}`);
  });
  return { id, file, revision: n + 1, reused: false };
}
