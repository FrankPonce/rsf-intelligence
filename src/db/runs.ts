import { cache } from "react";
import fs from "node:fs";
import path from "node:path";
import { audit, DATASET, db, dbDir, type Db } from "./client";
import { tx } from "./mutations";
import { addClaim, uid } from "./records";
import { stepLines } from "@/domain/flow";
import { oneTitle } from "@/domain/titles";
import { sizeOf, type Fact } from "@/domain/facts";
import { askSize, sentences, slug, type Amount, type Ranked } from "@/domain/rules";
import type { Cand, Run } from "@/intel/run";

export const RESEARCH = "Research";
const plain = (t: string) => t.replace(/\s*\[[^\]]*\]/g, "").trim();
const home = () => process.env.RSF_INTEL_DIR ?? (DATASET === "demo" ? path.resolve("fixtures/demo/intel") : path.resolve("data/intel"));
const g = globalThis as unknown as { rsfTaking?: Promise<void> | null; rsfSkip?: string };
/** Finished runs wait as files until the app reads them once. Working notes such as page links stay behind. */
export const takeIn = () => (g.rsfTaking ??= read().finally(() => { g.rsfTaking = null; }));
async function read() {
  if (process.env.RSF_HOSTED || process.env.RSF_NO_RUNS || !fs.existsSync(home())) return; const q = await db(), have = new Set((await q.query<{ id: string }>("select id from intel")).rows.map((r) => r.id)), fresh: Run[] = [];
  for (const f of fs.readdirSync(home()).filter((x) => x.endsWith(".json") && !have.has(x.slice(0, -5))).sort()) { let r: Run; try { r = JSON.parse(fs.readFileSync(path.join(home(), f), "utf8")); } catch { continue; } if (r.stage === "done") fresh.push(r); }
  await accept(fresh);
}
/** The latest search, for every screen, email and export. One person has one job title in it. */
export const latestRun = cache(async (): Promise<{ id: string; day: string; data: Run } | null> => {
  await takeIn(); const row = (await (await db()).query<{ id: string; day: string; data: Run }>("select id,to_char(at,'YYYY-MM-DD') as day,data from intel order by at desc limit 1")).rows[0];
  return row ? { ...row, data: oneTitle(row.data) } : null;
});
/** Writes finished runs into the records, all or nothing. */
export async function accept(fresh: Run[]) {
  const last = fresh.sort((a, b) => a.ended!.localeCompare(b.ended!)).at(-1); if (!last || g.rsfSkip === last.id) return;
  // It is about to write into the records, so there is a way back first.
  if ((last.course || last.cands.some((c) => c.org)) && !process.env.RSF_HOSTED && !dbDir().startsWith("memory:")) await (await import("./backup")).makeBackup(RESEARCH);
  // If it cannot be written, nothing is, and the app carries on with what it had until the next start.
  g.rsfSkip = last.id; await tx(async (t) => {
    for (const r of fresh) { const slim = { ...r, log: stepLines(r.log ?? []), objectives: [], course: undefined, cands: r.cands.map((c) => ({ ...c, links: [], read: [] })) }; await t.query("insert into intel(id,at,data) values($1,$2,$3) on conflict do nothing", [r.id, r.ended, JSON.stringify(slim)]); await audit(t, "intel", r.id, `Research finished: ${r.cands.length} funders looked at, ${r.stats.pages} pages read`); }
    await fill(t, oneTitle(last));
  }).catch((e) => { console.error(`Research ${last.id} was not taken in: ${(e as Error).message}`); if (process.env.RSF_HOSTED) { g.rsfSkip = undefined; throw e; } });
}

const urls = (xs: Fact[]) => [...new Set(xs.map((x) => x.url))].slice(0, 6);
/** The page behind a rule, so whoever acts on it can open it. */
const decides = (g: Cand["gates"][number], facts: Fact[]) => facts.find((f) => g.facts.includes(f.id))?.url ?? null;
export async function putGate(q: Db, org: string, name: string, g: Cand["gates"][number], facts: Fact[] = []) {
  const id = `${org}/gate/${slug(g.rule).slice(0, 80)}`;
  await q.query("insert into gate(id,org_id,rule,state,origin,basis,cell,how,day,edge,whole,step,src,sure) values($1,$2,$3,$4,'research',$5,'Research round',$6,$7,$8,$9,$10,$11,$12) on conflict(id) do update set state=excluded.state,basis=excluded.basis,how=excluded.how,day=excluded.day,edge=excluded.edge,whole=excluded.whole,step=excluded.step,src=excluded.src,sure=excluded.sure,checked_at=now() where gate.origin='research'", [id, org, g.rule, g.state, g.reason, g.how ?? null, g.day ?? null, g.edge ?? null, g.whole ?? false, g.step ?? null, decides(g, facts), g.sure ?? null]);
  if (g.state === "unresolved") await q.query("insert into question(id,org_id,kind,target,text,why) values($1,$2,'gate',$3,$4,$5) on conflict do nothing", [`q/${id}`, org, id, g.step || `Can RSF confirm: ${g.rule}?`, g.reason || `${name} is waiting on this.`]);
}
export async function putPeople(q: Db, org: string, c: Pick<Cand, "facts" | "dossier">) {
  const chief = c.dossier?.person, contacts = c.facts.filter((f) => f.kind === "contact").sort((a, b) => Number(b.data.name === chief?.name) - Number(a.data.name === chief?.name)); let n = 0;
  // Somebody research once listed here by mistake goes when this round no longer finds them.
  await q.query("delete from person where org_id=$1 and origin='research' and not (name = any($2::text[]))", [org, contacts.map((x) => x.data.name!)]);
  for (const p of contacts.filter((x, i) => contacts.findIndex((y) => y.data.name === x.data.name) === i).slice(0, 4)) await q.query("insert into person(id,org_id,name,title,channel,why,url,cell,ord,origin) values($1,$2,$3,$4,$5,$6,$7,'Research round',$8,'research') on conflict do nothing", [`${org}/person/${slug(p.data.name!)}`, org, p.data.name, p.data.title, p.data.email ?? p.data.phone ?? null, p.data.name === chief?.name ? plain(chief!.why) : p.text, p.url, n++]);
}
/** The ties research traced, drawn beside the ones people reported. Each round replaces its own. */
export async function putLinks(q: Db, org: string, c: Pick<Run["cands"][number], "routes">) {
  await q.query("delete from edge where org_id=$1 and origin='research'", [org]); const have = new Set((await q.query<{ from_node: string; to_node: string }>("select from_node,to_node from edge where org_id=$1", [org])).rows.map((e) => `${e.from_node}|${e.to_node}`.toLowerCase()));
  for (const [i, l] of c.routes.filter((l) => l.way !== "lead").slice(0, 4).entries()) for (const [n, from] of l.path.slice(0, -1).entries()) {
    const to = l.path[n + 1], k = `${from}|${to}`.toLowerCase(); if (have.has(k)) continue; have.add(k);
    await q.query("insert into edge(id,org_id,step,from_node,verb,to_node,state,note,origin,cell) values($1,$2,$3,$4,$5,$6,$7,$8,'research','Research round')", [`${org}/edge/research-${i}-${n}`, org, n, from, n === 0 ? "knows" : "is tied to", to, l.state === "documented" ? "documented" : "hypothesized", [l.note, ...l.urls].join(" ")]);
  }
}
/** Fills gaps in the longlist and the course files. It never changes a rating, the order of the shortlist, or anything a person wrote. */
async function fill(q: Db, r: Run) {
  const sum = { rules: 0, open: 0, people: 0, sizes: 0, notes: 0 }, one = async <T,>(sql: string, a: unknown[] = []) => (await q.query<T>(sql, a)).rows, day = r.ended!.slice(0, 10);
  // Rules that came from RSF's own notes are named in every round, which is how they are told apart from ones research wrote.
  const rsfs = new Set((await one<{ data: Run }>("select data from intel")).flatMap((x) => x.data.cands.flatMap((c) => [...(c.asks ?? []).map((a) => a.id), ...c.gates.flatMap((g) => g.id ?? [])])));
  for (const c of r.cands.filter((x) => x.org)) {
    const org = c.org!, o = (await one<{ name: string }>("select name from org where id=$1 and cohort='institution' and merged_into is null", [org]))[0]; if (!o) continue;
    for (const g of c.gates.filter((x) => x.id)) {
      const { affectedRows } = await q.query("update gate set state=$2,origin='research',basis=$3,cell='Research round',how=$4,day=$5,edge=$6,whole=$7,step=$8,src=$9,sure=$10,checked_at=now() where id=$1 and origin<>'staff' and (state='unresolved' or origin='research')", [g.id, g.state, g.reason, g.how ?? null, g.day ?? null, g.edge ?? null, g.whole ?? false, g.step ?? null, decides(g, c.facts), g.sure ?? null]); if (!affectedRows) continue;
      if (g.state === "unresolved") { sum.open++; if (g.step) await q.query("update question set text=$2 where target=$1 and status='open'", [g.id, g.step]); }
      else { sum.rules++; await q.query("update question set status='answered',answer=$2,answered_by=$3,visibility='internal',answered_at=now() where target=$1 and status='open'", [g.id, JSON.stringify({ result: g.state, evidence: `${g.reason}${g.step ? ` ${g.step}` : ""}` }), RESEARCH]); }
    }
    // What this round no longer says goes, so an answer that was wrong last time cannot linger beside the right one. Rules RSF wrote stay.
    const keep = c.gates.map((g) => g.id ?? `${org}/gate/${slug(g.rule).slice(0, 80)}`); for (const g of await one<{ id: string }>("select id from gate where org_id=$1 and origin='research' and cell='Research round'", [org])) if (!keep.includes(g.id) && !rsfs.has(g.id)) { await q.query("delete from question where target=$1 and status='open'", [g.id]); await q.query("delete from gate where id=$1", [g.id]); }
    await putLinks(q, org, c); const had = c.gates.some((g) => g.id); for (const g of c.gates.filter((x) => !x.id && !(had && x.state === "pass" && (!x.how || x.how === "proof")))) await putGate(q, org, o.name, g, c.facts);
    await q.query("update org set website=coalesce(website,$2),place=coalesce(place,$3) where id=$1", [org, c.site, c.city || null]);
    // A title research wrote earlier follows the newest pages. One a person typed stays.
    for (const f of c.facts) if (f.kind === "contact" && f.data.name && f.data.title) await q.query("update person set title=$3 where org_id=$1 and name=$2 and origin='research' and cell='Research round' and title<>$3", [org, f.data.name, f.data.title]);
    if (!(await one("select 1 from person where org_id=$1", [org])).length) { await putPeople(q, org, c); sum.people++; }
    const chief = c.dossier?.person; if (chief) for (const p of await one<{ id: string; name: string; why: string }>("select id,name,why from person where org_id=$1 and origin='import'", [org])) if (p.name.toLowerCase() === chief.name.toLowerCase() && sentences(p.why) < 2) await q.query("update person set why=$2,origin='research' where id=$1", [p.id, plain(chief.why)]);
    const size = sizeOf(c.facts, new Set(c.shut), c.past, c.pick); if (size.max && askSize(await one<Amount>("select kind,label,min,max from amount where org_id=$1 order by id", [org])).max === null) { await q.query("insert into amount(id,org_id,kind,label,min,max,cell,origin) values($1,$2,'range',$3,$4,$5,'Research round','research') on conflict do nothing", [`${org}/amount/research`, org, size.basis, c.past.low && c.past.high === size.max ? c.past.low : null, size.max]); sum.sizes++; }
    const put = async (field: string, text: string, from: Fact[], better: (old: string) => boolean) => { const id = `${org}/${field}`, old = (await one<{ text: string; origin: string }>("select text,origin from claim where id=$1 and current", [id]))[0]; if (!text || (old && (old.origin === "staff" || !better(old.text)))) return; await addClaim(q, org, id, field, text, urls(from), "Research round"); if (old) await q.query("update claim set base=$2 where id=$1 and current", [id, old.text]); sum.notes++; }, of = (...k: string[]) => c.facts.filter((f) => k.includes(f.kind));
    if (c.dossier) { await put("framing", plain(c.dossier.framing), of("focus"), (t) => sentences(t) < 3); await put("funds", plain(c.dossier.profile), of("focus", "rule", "filing"), () => false); }
    await put("precedent", of("award").slice(0, 6).map((x) => x.text).join(" "), of("award"), () => false);
    for (const d of of("deadline").filter((x) => x.data.day && x.data.day >= day)) await q.query("insert into key_date(id,org_id,label,day,kind,cell,origin,src) select $1,$2,$3,$4::date,'closes','Research round','research',$5 where not exists(select 1 from key_date where org_id=$2 and day=$4::date) on conflict do nothing", [`${org}/date/${uid(d.id)}`, org, `${o.name}: ${d.data.program || "deadline"}`, d.data.day, d.url]);
    if (c.dossier?.actions[0]) await q.query("insert into action(id,org_id,text,ask,caution) values($1,$2,$3,$4,$5) on conflict do nothing", [`${org}/next`, org, plain(c.dossier.actions[0]), plain(c.dossier.ask.first), c.dossier.unsure[0] ? `Not known yet: ${plain(c.dossier.unsure[0])}` : ""]);
  }
  // A later round replaces its own earlier drafts, as long as nobody has edited them.
  const sl = (await one<{ revision: number; rows: Ranked[]; note: string; warnings: string[] }>("select revision,rows,note,warnings from shortlist order by revision desc limit 1"))[0], why = (id: string) => plain(r.cands.find((c) => c.org === id)?.case ?? "");
  if (sl?.rows.some((x) => !x.reason && sentences(why(x.orgId)) >= 2)) await q.query("insert into shortlist(revision,actor,note,rows,warnings) values($1,$2,$3,$4,$5)", [sl.revision + 1, RESEARCH, "Same order. Research filled in the missing reasons", JSON.stringify(sl.rows.map((x) => ({ ...x, reason: x.reason || (sentences(why(x.orgId)) >= 2 ? why(x.orgId) : "") }))), JSON.stringify(sl.warnings)]);
  if (sum.rules + sum.open) await audit(q, "intel", r.id, `Longlist finished from research: ${sum.rules} rules settled, ${sum.open} still need a person, ${sum.sizes} gift sizes, contacts for ${sum.people}, ${sum.notes} notes filled in`, null, null, RESEARCH);
  const k = r.course; if (!k) return; let n = 0;
  for (const [key, body] of Object.entries(k.writing)) { const w = (await one<{ author: string; revision: number }>("select author,revision from writing where key=$1", [key]))[0]; if (w && w.author !== RESEARCH) continue; const v = (w?.revision ?? 0) + 1; n++; await q.query("insert into writing(key,body,author,revision) values($1,$2,$3,$4) on conflict(key) do update set body=excluded.body,revision=excluded.revision,at=now()", [key, body, RESEARCH, v]); await q.query("insert into writing_revision(key,revision,body,author) values($1,$2,$3,$4)", [key, v, body, RESEARCH]); }
  for (const [t, xs] of [["comparable", k.comparables], ["practice", k.practices]] as const) if (xs.length) await q.query(`delete from ${t} where by_name=$1 and not exists(select 1 from ${t} where by_name<>$1)`, [RESEARCH]);
  if (!(await one("select 1 from comparable limit 1")).length) for (const c of k.comparables) await q.query("insert into comparable(name,place,mission,revenue,role,why,question,url,picked,by_name) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict do nothing", [c.name, c.place, c.mission, c.revenue, c.role, c.why, c.question, c.url, c.picked, RESEARCH]);
  if (!(await one("select 1 from practice limit 1")).length) for (const p of k.practices) await q.query("insert into practice(id,who,workflow,problem,result,needs,relevance,unmeasured,basis,url,by_name) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict do nothing", [uid(p.who.toLowerCase(), p.workflow.toLowerCase()), p.who, p.workflow, p.problem, p.result, p.needs, p.relevance, p.unmeasured, p.basis, p.url, RESEARCH]);
  for (const s of k.searches) if (!(await one("select 1 from search where query=$1 and by_name=$2", [s.query, RESEARCH])).length) await q.query("insert into search(strategy,provider,query,url,state,found,note,by_name,at) values($1,'research',$2,$3,$4,$5,$6,$7,$8)", [s.strategy, s.query, s.url, s.found ? "ok" : "empty", s.found, s.note, RESEARCH, r.ended]);
  if (!(await one("select 1 from audit where kind='counterargument' limit 1")).length) for (const x of k.counter) await audit(q, "counterargument", x.name, `${x.name}: ${x.text}`, null, null, RESEARCH);
  await audit(q, "writing", r.id, `First drafts from research: ${n} sections, ${k.comparables.length} comparable nonprofits, ${k.practices.length} AI practices`, null, null, RESEARCH);
}
