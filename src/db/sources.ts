import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { audit, DATASET, db, type Db } from "./client";
import { buildDraft, need, Refused, tx } from "./mutations";
import { day, one, opt, orgName, saveWriting, type In } from "./records";
import { FORMATS, type Format } from "@/domain/compose";
import { FIELDS } from "@/domain/coursework";
import { domainOf } from "@/domain/research";
import { addCandidate } from "@/research/engine";
import { readFile, Unreadable, type Passage, type Table } from "@/import/file";

export const fileDir = () => process.env.RSF_FILES_DIR ?? path.resolve("data/files", DATASET);
export type Doc = { id: string; name: string; ext: string; size: number; passages: Passage[]; tables: Table[]; confidential: boolean; keep_until: string | null; by_name: string; day: string; replaced_by: string | null; used: number };
const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** Reads a file and keeps the original. Nothing in it counts as a fact until someone picks a passage. */
export async function addFile(b: In) {
  const name = path.basename(need(b.name, "A file name")).slice(0, 160), who = need(b.by, "Your name"), buf = Buffer.from(String(b.data ?? "").replace(/^data:[^,]*,/, ""), "base64"), keep = opt(b.keepUntil) ? day(b.keepUntil, "The date") : null, secret = b.confidential === true || b.confidential === "yes";
  if (!buf.length) throw new Refused("The file is empty."); if (buf.length > 12_000_000) throw new Refused("Choose a file up to 12 MB.");
  let r: Awaited<ReturnType<typeof readFile>>; try { r = await readFile(name, buf); } catch (e) { if (e instanceof Unreadable) throw new Refused(e.message, 422); throw e; }
  if (!r.passages.length && !r.tables.length) throw new Refused("There is no text in this file.", 422);
  const id = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16), ext = path.extname(name).slice(1).toLowerCase();
  await fs.mkdir(fileDir(), { recursive: true }); await fs.writeFile(path.join(fileDir(), `${id}.${ext}`), buf);
  return tx(async (q) => {
    if ((await q.query("select 1 from doc where id=$1", [id])).rows.length) return { id, summary: "This exact file is already here." };
    const old = (await q.query<{ id: string }>("select id from doc where lower(name)=lower($1) and replaced_by is null order by at desc limit 1", [name])).rows[0];
    await q.query("insert into doc(id,name,ext,size,passages,tables,confidential,keep_until,by_name) values($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, name, ext, buf.length, JSON.stringify(r.passages), JSON.stringify(r.tables), secret, keep, who]);
    await q.query("insert into source(id,title,kind,audience,handling,digest) values($1,$2,'file',$3,$4,$5)", [`file-${id}`, name, secret ? "confidential" : "internal", secret ? "Confidential. It can never be cleared for outside use." : "Internal file. Clear exact wording before using it outside RSF.", id]);
    let gone = 0;
    if (old) {
      // Same name, new contents. Facts still in the new version stand; the rest need a person.
      const all = squash([...r.passages.map((p) => p.text), ...r.tables.flatMap((t) => t.rows.map((x) => x.join(" ")))].join(" "));
      for (const c of (await q.query<{ id: string; text: string; base: string | null }>("select id,text,base from claim where source_id=$1 and current and stale is null", [`file-${old.id}`])).rows) if (!all.includes(squash(c.base ?? c.text))) { gone++; await q.query("update claim set stale=$2 where id=$1 and current", [c.id, `The newer version of ${name} no longer says this.`]); }
      await q.query("update doc set replaced_by=$2 where id=$1", [old.id, id]);
    }
    await audit(q, "file", id, `Added ${name}${old ? `, replacing an earlier version. Facts to check again: ${gone}` : ""}`, null, null, who);
    return { id, summary: old ? `Replaced the earlier version. ${gone ? `${gone} ${gone === 1 ? "fact needs" : "facts need"} another look.` : "Every fact taken from it still holds."}` : `Read ${r.passages.length} passages and ${r.tables.length} tables` };
  });
}

const FACT = ["funds", "scale", "precedent", "opening", "link", "contacts", "framing", "news", "notes"] as const;
export async function useFile(id: string, b: In) {
  const who = need(b.by, "Your name"), d = (await (await db()).query<Doc>("select * from doc where id=$1", [id])).rows[0]; if (!d) throw new Refused("That file is not here any more.", 404);
  const to = one(b.to, ["facts", "coursework", "prospects"] as const, "where it goes"), pick = Array.isArray(b.pick) ? [...new Set(b.pick.map(Number))].sort((x, y) => x - y).map((i) => d.passages[i]).filter(Boolean) : [];
  if (to !== "prospects" && !pick.length) throw new Refused("Choose at least one passage.");
  if (to === "coursework") {
    const key = need(b.key, "A section"), cur = (await (await db()).query<{ revision: number }>("select revision from writing where key=$1", [key])).rows[0]; if (!FIELDS.some((f) => f.key === key)) throw new Refused("Choose a section.");
    await saveWriting(key, { author: who, body: pick.map((p) => p.text).join("\n\n"), expectedRevision: cur?.revision ?? 0 });
    return { summary: cur ? "Saved. The earlier wording is still in its history." : "Saved to your coursework" };
  }
  return tx(async (q) => {
    if (to === "facts") {
      const org = need(b.orgId, "An organization"), field = one(b.field, FACT, "what kind of fact this is"), name = await orgName(q, org); let n = 0;
      for (const p of pick) {
        const cid = `${org}/file-${crypto.createHash("sha256").update(id + field + p.text).digest("hex").slice(0, 12)}`;
        n += (await q.query("insert into claim(id,revision,org_id,field,text,base,source_id,cell,audience,origin,src) values($1,1,$2,$3,$4,$4,$5,$6,$7,'staff',$5) on conflict do nothing returning id", [cid, org, field, p.text, `file-${id}`, p.at, d.confidential ? "confidential" : "internal"])).rows.length;
      }
      await audit(q, "file", org, `${name}: added ${n} facts from ${d.name}`, null, null, who);
      return { summary: n ? `Added ${n} ${n === 1 ? "fact" : "facts"} to ${name}` : "Those facts were already there" };
    }
    const t = d.tables[Number(b.table)]; if (!t) throw new Refused("Choose a table."); const at = (k: string) => (opt(b[k]) == null ? -1 : t.header.indexOf(String(b[k]))), nameAt = at("nameCol"); if (nameAt < 0) throw new Refused("Choose the column with the organization names.");
    if (d.confidential) throw new Refused("This file is confidential, so its rows are not used for research.", 403);
    let n = 0, same = 0; const cell = (r: string[], k: string) => (at(k) < 0 ? undefined : r[at(k)]?.trim() || undefined);
    for (const [i, r] of t.rows.entries()) {
      const nm = r[nameAt]?.trim(); if (!nm || nm.length > 200) continue;
      const raw = cell(r, "urlCol"), url = raw && /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}/i.test(raw) ? raw.replace(/^(?:http:\/\/|(?!https:))/i, "https://") : undefined;
      if (await addCandidate(q, { cycleId: null, searchId: null, strategy: "own", name: nm, place: cell(r, "placeCol"), url, domain: domainOf(url), why: cell(r, "whyCol") ?? `Row ${i + 1} of ${d.name}.`, src: `file-${id}` })) n++; else same++;
    }
    await audit(q, "file", id, `Sent ${n} rows of ${d.name} to review. ${same} were already known`, null, null, who);
    return { summary: `${n} new prospects are under To review.${same ? ` ${same} were already known.` : ""}` };
  });
}

/** A fact is reopened when its source moves. Someone says it still holds, or writes what is true now. */
export async function recheck(id: string, b: In) {
  const who = need(b.by, "Your name"), to = one(b.to, ["right", "change"] as const, "whether it still holds");
  const org = await tx(async (q) => {
    const c = (await q.query<{ revision: number; org_id: string; text: string; stale: string | null; field: string; urls: string[]; source_id: string; cell: string; audience: string; base: string | null; origin: string; src: string | null }>("select * from claim where id=$1 and current for update", [id])).rows[0];
    if (!c) throw new Refused("That fact does not exist.", 404); if (c.revision !== Number(b.revision)) throw new Refused("This fact changed since you opened it. Reload first.", 409);
    if (to === "right") { if (!c.stale) throw new Refused("Nothing is waiting on this fact."); await q.query("update claim set stale=null where id=$1 and current", [id]); }
    else {
      const text = need(b.text, "The corrected wording"); if (text === c.text) throw new Refused("That is the same wording. Choose “Still right” instead.");
      await q.query("update claim set current=false, stale=null where id=$1 and current", [id]);
      await q.query("insert into claim(id,revision,org_id,field,text,urls,source_id,cell,audience,origin,base,src) values($1,$2,$3,$4,$5,$6,$7,$8,$9,'staff',$10,$11)", [id, c.revision + 1, c.org_id, c.field, text, JSON.stringify(c.urls), c.source_id, c.cell, c.audience, c.base ?? c.text, c.src]);
    }
    await audit(q, "recheck", c.org_id, `${await orgName(q, c.org_id)}: ${to === "right" ? "checked a fact again and kept it" : "corrected a fact"}`, c.text, to === "right" ? c.stale : b.text, who);
    return c.org_id;
  });
  await refreshDrafts([org]);
  return { summary: to === "right" ? "Kept" : "Corrected. Outside wording has to be cleared again." };
}
/** Locked and hand-edited sections keep the person's words; the new wording is offered beside them. */
async function refreshDrafts(orgs: string[]) {
  const { rows } = await (await db()).query<{ org_id: string; format: Format }>("select org_id,format from draft where org_id = any($1::text[])", [orgs]); let n = 0;
  for (const d of rows) if (FORMATS.some((f) => f.key === d.format)) try { await buildDraft(d.org_id, d.format); n++; } catch (e) { if (!(e instanceof Refused)) throw e; }
  return n;
}

export type SourceItem = { key: string; label: string; kind: "page" | "file"; facts: number; note: string; day: string; url: string | null; due: boolean };
export async function listSources(): Promise<SourceItem[]> {
  const q = await db(), today = new Date().toLocaleDateString("en-CA");
  const docs = (await q.query<Doc & { kept: string | null }>("select d.id,d.name,d.confidential,to_char(d.keep_until,'YYYY-MM-DD') kept,to_char(d.at,'YYYY-MM-DD') as day,d.replaced_by,(select count(*)::int from claim c where c.current and c.src='file-'||d.id) used from doc d order by d.at desc")).rows;
  const pages = (await q.query<{ url: string; facts: number; state: string | null; day: string | null }>("select u.url,count(distinct c.id)::int facts,max(p.state) state,to_char(max(p.checked_at),'YYYY-MM-DD') as day from (select id,jsonb_array_elements_text(urls) url from claim where current union select null,url from page union select null,url from finding union select null,url from award union select null,page_url from photo) u left join claim c on c.id=u.id left join page p on p.url=u.url group by u.url order by 2 desc,1")).rows;
  return [...docs.map((d) => ({ key: `file-${d.id}`, label: d.name, kind: "file" as const, facts: d.used, note: [d.confidential && "Confidential", d.replaced_by && "Replaced by a newer version", d.kept && (d.kept <= today ? `Was to be deleted by ${d.kept}` : `Delete by ${d.kept}`)].filter(Boolean).join(". "), day: d.day, url: null, due: !!d.kept && d.kept <= today })),
    ...pages.map((p) => ({ key: p.url, label: p.url.replace(/^https?:\/\/(www\.)?/, ""), kind: "page" as const, facts: p.facts, note: p.state === "failed" ? "Could not be read last time" : p.state ? "" : "Not read by the app yet", day: p.day ?? "", url: p.url, due: false }))];
}

type Impact = { facts: string[]; keep: string[]; other: string[]; orgs: string[]; exports: string[] };
async function impact(q: Db, key: string): Promise<Impact> {
  const rows = async <T,>(sql: string, a: unknown[] = [key]) => (await q.query<T>(sql, a)).rows, count = async (t: string, where: string, what: string) => { const n = (await rows<{ n: number }>(`select count(*)::int n from ${t} where ${where}`))[0].n; return n ? [`${n} ${n === 1 ? what : `${what}s`}`] : []; };
  const own = await rows<{ id: string; org_id: string; text: string; name: string }>("select c.id,c.org_id,c.text,o.name from claim c join org o on o.id=c.org_id where c.current and (c.src=$1 or (c.source_id='web' and c.urls=jsonb_build_array($1::text)))"), cite = await rows<{ id: string; org_id: string; text: string; name: string }>("select c.id,c.org_id,c.text,o.name from claim c join org o on o.id=c.org_id where c.current and c.urls ? $1 and not (coalesce(c.src,'')=$1 or (c.source_id='web' and c.urls=jsonb_build_array($1::text)))");
  const other = [...await count("finding", "url=$1", "note waiting or decided"), ...await count("gate", "src=$1", "eligibility rule"), ...await count("amount", "src=$1", "ask amount"), ...await count("key_date", "src=$1", "date"), ...await count("person", "src=$1", "contact"), ...await count("award", "src=$1", "recorded grant"), ...await count("candidate", "src=$1 and org_id is null", "prospect under review"), ...await count("photo", "page_url=$1", "photo")];
  const orgs = [...new Set([...own, ...cite].map((c) => c.org_id).concat((await rows<{ org_id: string }>("select org_id from finding where url=$1 union select org_id from gate where src=$1 union select org_id from amount where src=$1 union select org_id from person where src=$1")).map((r) => r.org_id)))];
  const line = (c: { name: string; text: string }) => `${c.name}: ${c.text.slice(0, 140)}${c.text.length > 140 ? "…" : ""}`;
  return { facts: own.map(line), keep: cite.map(line), other, orgs, exports: (await rows<{ file: string }>("select file from export where subject = any($1::text[]) or (subject='cycle' and cardinality($1::text[])>0) order by at desc limit 20", [orgs])).map((r) => r.file) };
}
/** Shows what would go before anything does. Deleting takes everything read from the source, and names the files already made from it. */
export async function deleteSource(b: In) {
  const key = need(b.key, "A source"), q0 = await db();
  if (["workbook", "event", "staff", "web"].includes(key)) throw new Refused("The workbook and event file are the app's starting point. Change them in the data folder and import again.", 403);
  if (b.confirm !== true) return impact(q0, key);
  const who = need(b.by, "Your name"), reason = need(b.reason, "A reason"), file = key.startsWith("file-") ? (await q0.query<{ id: string; ext: string; name: string }>("select id,ext,name from doc where id=$1", [key.slice(5)])).rows[0] : null;
  if (key.startsWith("file-") && !file) throw new Refused("That file is already gone.", 404);
  const i = await tx(async (q) => {
    const was = await impact(q, key), run = (sql: string) => q.query(sql, [key]);
    // Copies of its wording in the change history and older draft versions go too.
    const said = (await q.query<{ t: string }>("select text t from claim where src=$1 or (source_id='web' and urls=jsonb_build_array($1::text)) union select quote from finding where url=$1", [key])).rows.map((r) => r.t).filter((t) => t.length > 12), holds = (x: unknown) => { const t = JSON.stringify(x); return said.some((s) => t.includes(JSON.stringify(s).slice(1, -1))); };
    for (const a of (await q.query<{ id: number; before: unknown; after: unknown }>("select id,before,after from audit where before is not null or after is not null")).rows) if (holds([a.before, a.after])) await q.query("update audit set before=null, after=null where id=$1", [a.id]);
    for (const r of (await q.query<{ draft_id: string; revision: number; sections: unknown }>("select r.draft_id,r.revision,r.sections from draft_revision r join draft d on d.id=r.draft_id where r.revision<d.revision")).rows) if (holds(r.sections)) await q.query("delete from draft_revision where draft_id=$1 and revision=$2", [r.draft_id, r.revision]);
    await run("delete from clearance where claim_id in(select id from claim where src=$1 or (source_id='web' and urls=jsonb_build_array($1::text)))");
    await run("delete from claim where src=$1 or (source_id='web' and urls=jsonb_build_array($1::text))");
    await run("update claim set stale='A page it cites was removed from the app.' where current and urls ? $1");
    await run("delete from question where kind='gate' and target in(select id from gate where src=$1)");
    for (const t of ["gate", "amount", "key_date", "award"]) await run(`delete from ${t} where src=$1`);
    await run("delete from photo where page_url=$1 or person_id in(select id from person where src=$1)"); await run("delete from person where src=$1");
    await run("delete from candidate where src=$1 and org_id is null"); await run("delete from finding where url=$1"); await run("delete from page where url=$1");
    if (file) { await q.query("update doc set replaced_by=null where replaced_by=$1", [file.id]); await q.query("delete from doc where id=$1", [file.id]); await q.query("delete from source where id=$1", [key]); }
    // The log keeps that a source was removed and why, never what it said.
    await audit(q, "source", key.slice(0, 200), `Deleted ${file ? file.name : key} and ${was.facts.length} facts from it. ${reason}`, null, { exports: was.exports }, who);
    return was;
  });
  if (file) await fs.rm(path.join(fileDir(), `${file.id}.${file.ext}`), { force: true });
  const drafts = await refreshDrafts(i.orgs);
  return { summary: `Deleted. ${i.facts.length} facts went with it${drafts ? `, and ${drafts} drafts were rebuilt` : ""}.${i.exports.length ? ` Check these files you already made: ${i.exports.join(", ")}.` : ""}` };
}
export const getDocs = async () => (await (await db()).query<Doc>("select id,name,ext,size,passages,tables,confidential,to_char(keep_until,'YYYY-MM-DD') keep_until,by_name,to_char(at,'YYYY-MM-DD') as day,replaced_by,0 used from doc order by at desc limit 40")).rows;
export type MergeRow = { id: number; from_name: string; to_name: string; reason: string; by_name: string; day: string };
export const getMerges = async () => (await (await db()).query<MergeRow>("select m.id,a.name from_name,b.name to_name,m.reason,m.by_name,to_char(m.at,'YYYY-MM-DD') as day from merge m join org a on a.id=m.from_id join org b on b.id=m.to_id where undone_at is null order by m.id desc")).rows;
