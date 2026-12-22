import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { Db } from "@/db/client";
import { CRITERIA, slug, type AmountKind, type GateState } from "@/domain/rules";
import { parseRoute, stagePeers, stageWorkbook } from "./workbook";
import { reapplyMerges } from "@/db/merge";
import { readCells, type Cells } from "./xlsx";

type Cited = { cell: string; quote: string };
export type Annotation = {
  kind: "foundation" | "company" | "event"; place: string; lat: number; lng: number; focus: string[]; need: string;
  action?: { text: string; ask: string; caution?: string };
  gates?: (Cited & { rule: string; state: GateState; question?: string })[];
  amounts?: (Cited & { kind: AmountKind; label: string; min?: number; max?: number })[];
  people?: (Cited & { name: string; title: string; channel?: string; why: string; url?: string })[];
  dates?: (Cited & { label: string; day: string; kind: "opens" | "closes" })[];
};
export type EventFile = {
  id: string; name: string; day: string; place: string; lat: number; lng: number; source: string; audience: string; handling: string;
  offers: { label: string; kind: "entry" | "sponsorship"; price: number; includes: string }[];
  sponsors: { name: string; note?: string; question?: string }[];
};
export type Sources = {
  digest: string; cells: Cells; peerCells: Cells | null; annotations: Record<string, Annotation>; event: EventFile;
  metrics: { org: string; year: number; label: string; value: number; source: string }[];
  dates: { label: string; day: string; kind: string; cell: string }[];
};

export async function loadSources(dir: string): Promise<Sources> {
  const conf = JSON.parse(await fs.readFile(path.join(dir, "annotations.json"), "utf8"));
  const files = [conf.workbook, conf.peers, "annotations.json", "event.json"].filter(Boolean) as string[];
  const hash = crypto.createHash("sha256");
  for (const f of files) hash.update(await fs.readFile(path.join(dir, f)));
  return {
    digest: hash.digest("hex"), cells: await readCells(path.join(dir, conf.workbook)),
    peerCells: conf.peers ? await readCells(path.join(dir, conf.peers)) : null,
    annotations: conf.orgs, metrics: conf.metrics ?? [], dates: conf.dates ?? [],
    event: JSON.parse(await fs.readFile(path.join(dir, "event.json"), "utf8")),
  };
}

const norm = (s: string) => s.replace(/\s+/g, " ").toLowerCase();

/** Mapping entries quote the cell they came from. If the cell no longer says it, the entry is dropped and reported. */
function checkCitations(src: Sources, problems: string[]) {
  const ok = (who: string) => (c: Cited) => {
    const cell = src.cells.get(c.cell);
    if (cell && norm(cell).includes(norm(c.quote))) return true;
    problems.push(`${who}: ${c.cell} no longer says "${c.quote}"`);
    return false;
  };
  return Object.fromEntries(Object.entries(src.annotations).map(([name, a]) => {
    const f = ok(name);
    return [slug(name), { ...a, gates: a.gates?.filter(f) ?? [], amounts: a.amounts?.filter(f) ?? [], people: a.people?.filter(f) ?? [], dates: a.dates?.filter(f) ?? [] }];
  }));
}

export async function previewImport(q: Db, src: Sources) {
  const staged = stageWorkbook(src.cells), problems = [...staged.problems];
  checkCitations(src, problems);
  const cur = new Map((await q.query<{ id: string; text: string; urls: string[] }>("select id,case when origin='staff' then coalesce(base,text) else text end text,urls from claim where current")).rows.map((r) => [r.id, r]));
  const added: string[] = [], changed: { id: string; before: string; after: string }[] = [];
  let unchanged = 0;
  for (const c of staged.claims) {
    const p = cur.get(c.id);
    if (!p) added.push(c.id);
    else if (p.text !== c.text || JSON.stringify(p.urls) !== JSON.stringify(c.urls)) changed.push({ id: c.id, before: p.text, after: c.text });
    else unchanged++;
  }
  return { digest: src.digest, institutions: staged.orgs.length, added: added.length, changed, unchanged, problems };
}

/**
 * Safe to run repeatedly. Identical text only refreshes the checked date; changed text adds a revision.
 * Anything a person has answered, edited or ranked is left alone.
 */
export async function commitImport(q: Db, src: Sources, actor: string) {
  const preview = await previewImport(q, src);
  await q.exec("begin");
  try {
    await write(q, src);
    await reapplyMerges(q);
    await q.query("insert into import_run(actor,digest,added,changed,unchanged,problems) values($1,$2,$3,$4,$5,$6)", [actor, src.digest, preview.added, preview.changed.length, preview.unchanged, JSON.stringify(preview.problems)]);
    await q.query("insert into audit(actor,kind,subject,summary) values($1,'import','workbook',$2)", [actor, `Imported ${preview.institutions} institutions: ${preview.added} new facts, ${preview.changed.length} changed, ${preview.unchanged} unchanged`]);
    await q.exec("commit");
  } catch (e) { await q.exec("rollback"); throw e; }
  return preview;
}

async function write(q: Db, src: Sources) {
  const staged = stageWorkbook(src.cells), notes = checkCitations(src, []), ev = src.event;
  const run = (sql: string, args: unknown[]) => q.query(sql, args);
  const source = (id: string, title: string, kind: string, audience: string, handling: string) =>
    run("insert into source values($1,$2,$3,$4,$5,$6,now()) on conflict(id) do update set digest=excluded.digest, checked_at=now(), title=excluded.title, handling=excluded.handling", [id, title, kind, audience, handling, src.digest]);
  await source("workbook", "Prospect research workbook", "workbook", "internal", "Internal research notes. Clear exact wording before using any of it outside RSF.");
  await source("event", ev.source, "event", ev.audience, ev.handling);

  const org = (id: string, name: string, kind: string, cohort: string, website: string | null, a: Partial<Annotation>, decision: string, sid: string, cell: string) =>
    run(`insert into org(id,name,kind,cohort,website,place,lat,lng,focus,need,decision,source_id,cell) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      on conflict(id) do update set name=excluded.name,kind=excluded.kind,website=coalesce(excluded.website,org.website),place=coalesce(excluded.place,org.place),lat=excluded.lat,lng=excluded.lng,focus=excluded.focus,need=excluded.need,decision=excluded.decision,cell=excluded.cell`,
      [id, name, kind, cohort, website, a.place ?? null, a.lat ?? null, a.lng ?? null, JSON.stringify(a.focus ?? []), a.need ?? null, decision, sid, cell]);
  const claim = async (id: string, orgId: string, field: string, text: string, urls: string[], sid: string, cell: string, audience: string) => {
    const { rows: [p] } = await q.query<{ revision: number; text: string; urls: string[]; origin: string; base: string | null }>("select revision,text,urls,origin,base from claim where id=$1 and current", [id]);
    // Someone corrected this fact in the app. Keep their wording, and ask again only if the workbook itself moved.
    if (p?.origin === "staff") { if (p.base !== text) await run("update claim set base=$2, stale=$3 where id=$1 and current", [id, text, `The workbook now says: ${text}`]); return; }
    if (p && p.text === text && JSON.stringify(p.urls) === JSON.stringify(urls)) return;
    if (p) await run("update claim set current=false where id=$1", [id]);
    await run("insert into claim(id,revision,org_id,field,text,urls,source_id,cell,audience) values($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, (p?.revision ?? 0) + 1, orgId, field, text, JSON.stringify(urls), sid, cell, audience]);
  };
  const question = (id: string, orgId: string, kind: string, target: string | null, text: string, why: string) =>
    run("insert into question(id,org_id,kind,target,text,why) values($1,$2,$3,$4,$5,$6) on conflict(id) do update set text=excluded.text, why=excluded.why where question.status='open'", [id, orgId, kind, target, text, why]);

  for (const o of staged.orgs) {
    const a = notes[o.id];
    await org(o.id, o.name, a?.kind ?? "company", "institution", o.website, a ?? {}, o.decision, "workbook", o.cell);
    for (const { key } of CRITERIA) {
      const { rows: [p] } = await q.query<{ revision: number; value: string; origin: string }>("select revision,value,origin from rating where org_id=$1 and criterion=$2 and current", [o.id, key]);
      const v = o.ratings[key] ?? "Unknown";
      if (p?.value === v || p?.origin === "staff") continue;
      if (p) await run("update rating set current=false where org_id=$1 and criterion=$2", [o.id, key]);
      await run("insert into rating(org_id,criterion,value,revision) values($1,$2,$3,$4)", [o.id, key, v, (p?.revision ?? 0) + 1]);
    }
  }
  for (const c of staged.claims) await claim(c.id, c.orgId, c.field, c.text, c.urls, "workbook", c.cell, "internal");

  // Imported detail rows are rebuilt; rows a person has touched (origin 'staff') survive.
  await q.exec("delete from gate where origin='import'; delete from edge where origin='import'; delete from amount where origin='import'; delete from person where origin='import'; delete from key_date where origin='import'; delete from offer; delete from peer_cell; delete from metric; delete from process_note;");
  for (const o of staged.orgs) {
    const a = notes[o.id];
    for (const g of a?.gates ?? []) {
      const id = `${o.id}/gate/${slug(g.rule)}`;
      await run("insert into gate(id,org_id,rule,state,basis,cell) values($1,$2,$3,$4,$5,$6) on conflict(id) do nothing", [id, o.id, g.rule, g.state, g.quote, g.cell]);
      if (g.state !== "pass") await question(`q/${id}`, o.id, "gate", id, g.question ?? `Can RSF confirm: ${g.rule}?`, `${o.name} cannot move forward until this is settled.`);
    }
    for (const [i, m] of (a?.amounts ?? []).entries()) await run("insert into amount(id,org_id,kind,label,min,max,cell) values($1,$2,$3,$4,$5,$6,$7)", [`${o.id}/amount/${i}`, o.id, m.kind, m.label, m.min ?? null, m.max ?? null, m.cell]);
    for (const [i, p] of (a?.people ?? []).entries()) await run("insert into person(id,org_id,name,title,channel,why,url,cell,ord) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do nothing", [`${o.id}/person/${slug(p.name)}`, o.id, p.name, p.title, p.channel ?? null, p.why, p.url ?? null, p.cell, i]);
    for (const d of a?.dates ?? []) await run("insert into key_date(id,org_id,label,day,kind,cell) values($1,$2,$3,$4,$5,$6)", [`${o.id}/date/${slug(d.label)}`, o.id, d.label, d.day, d.kind, d.cell]);
    if (a?.action) await run("insert into action(id,org_id,text,ask,caution) values($1,$2,$3,$4,$5) on conflict(id) do nothing", [`${o.id}/next`, o.id, a.action.text, a.action.ask, a.action.caution ?? ""]);

    const link = staged.claims.find((c) => c.id === `${o.id}/link`) ?? staged.claims.find((c) => c.id === `${o.id}/notes` && /Warm potential:/i.test(c.text));
    if (link) for (const e of parseRoute(o.name, link.text)) {
      const id = `${o.id}/edge/${slug(`${e.from}-${e.to}`)}`;
      await run("insert into edge(id,org_id,step,from_node,verb,to_node,state,note,cell) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do nothing", [id, o.id, e.step, e.from, e.verb, e.to, e.state, e.note, link.cell]);
      if (e.state === "hypothesized") await question(`q/${id}`, o.id, "route", id, e.step === 0 ? `Can someone at RSF introduce the team to ${e.to}?` : `Would ${e.from} introduce RSF to ${e.to}?`, "This step in the route is a guess until someone confirms the relationship and is willing to help.");
    }
  }

  await org(ev.id, ev.name, "event", "event", null, { place: ev.place, lat: ev.lat, lng: ev.lng, need: "Event sponsorship" }, "", "event", "Event details");
  for (const f of ev.offers) await run("insert into offer values($1,$2,$3,$4,$5,$6,$7,$8)", [`${ev.id}/offer/${slug(f.label)}`, ev.id, f.label, f.kind, f.price, f.includes, Number(ev.day.slice(0, 4)), "Pricing panel"]);
  await question(`q/${ev.id}/next`, ev.id, "event", ev.id, "Does RSF have a confirmed date and sponsor packages for the next tournament?", "Without this, a sponsor can be thanked but not quoted a price.");
  for (const s of ev.sponsors) {
    const id = slug(s.name);
    await org(id, s.name, "company", "sponsor", null, { need: "Event sponsorship" }, "", "event", "Logo row");
    await claim(`${id}/sponsor`, id, "sponsor", `The ${s.name} logo appears on the ${ev.name} flyer.${s.note ? " " + s.note : ""}`, [], "event", "Logo row", "internal");
    await run("insert into edge(id,org_id,step,from_node,verb,to_node,state,note,cell) values($1,$2,0,$3,'appears on the flyer for',$4,'documented','A logo shows an appearance only. Amount paid and participation are unknown.','Logo row') on conflict(id) do nothing", [`${id}/edge/flyer`, id, s.name, ev.name]);
    await question(`q/${id}/sponsor`, id, "sponsor", id, `What did ${s.name} do at the ${ev.name}, and would they welcome a follow-up?`, s.question ?? "The flyer shows a logo. It does not show what they gave or who arranged it.");
    await run("insert into action(id,org_id,text,caution,status) values($1,$2,$3,$4,'waiting') on conflict(id) do nothing", [`${id}/next`, id, `Ask staff what ${s.name} actually did at ${ev.name}`, "The flyer shows a logo. It does not show a payment, a tier or an introduction."]);
  }

  for (const d of src.dates) await run("insert into key_date(id,org_id,label,day,kind,cell) values($1,null,$2,$3,$4,$5)", [`course/${slug(d.label)}`, d.label, d.day, d.kind, d.cell]);
  for (const p of src.peerCells ? stagePeers(src.peerCells) : []) await run("insert into peer_cell values($1,$2,$3,$4,$5)", [p.peer, p.category, p.text, p.cell, p.ord]);
  for (const m of src.metrics) await run("insert into metric values($1,$2,$3,$4,$5,$6)", [slug(`${m.org}-${m.year}-${m.label}`), m.org, m.year, m.label, m.value, m.source]);
  for (const [i, p] of staged.process.entries()) await run("insert into process_note values($1,$2,$3,$4)", [p.label, p.text, p.cell, i]);

  const { rows: [{ n }] } = await q.query<{ n: number }>("select count(*)::int n from shortlist");
  if (n === 0) {
    const rows = staged.orgs.filter((o) => /^\d+$/.test(o.tier ?? "")).map((o) => ({ orgId: o.id, rank: Number(o.tier), reason: "" })).sort((a, b) => a.rank - b.rank);
    if (rows.length) await run("insert into shortlist(revision,actor,note,rows,warnings) values(1,'Imported',$1,$2,'[]')", ["Priority tiers from the workbook", JSON.stringify(rows)]);
  }
}
