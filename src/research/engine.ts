import { aiOn, study } from "@/intel/ai";
import { NAMES } from "@/intel/prompts";
import crypto from "node:crypto";
import path from "node:path";
import { ACTOR, audit, DATASET, db, sourceDir, type Db } from "@/db/client";
import { need, Refused, tx } from "@/db/mutations";
import { getProspects, type Prospect } from "@/db/queries";
import { CRITERIA } from "@/domain/rules";
import { day } from "@/domain/format";
import { domainOf, findTwin, host, htmlToText, missingAmounts, planPass, scanPage, type Known, type Org, type PassJob, type Planned } from "@/domain/research";
import { fixture, LIVE, liveReader, type Item, type Provider, type Reader } from "./providers";
import { checkUrl, SourceError } from "./fetch";

type Tools = { providers: Provider[]; read: Reader };
type Worker = { running: Promise<void> | null; fresh: boolean; last: Record<string, number>; tools?: Promise<Tools> };
const g = globalThis as unknown as { __rsfWorker?: Worker };
const w = (g.__rsfWorker ??= { running: null, fresh: true, last: {} });
export const tools = () => (w.tools ??= DATASET === "demo" ? fixture(path.join(sourceDir(), "research.json")) : Promise.resolve({ providers: LIVE, read: liveReader }));
const sha = (...x: unknown[]) => crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 24);
const today = () => new Date().toLocaleDateString("en-CA");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_TRIES = 3, LEASE = "90 seconds";

export type Cycle = { id: string; name: string; purpose: string; geography: string; focus: string; call_cap: number; minute_cap: number; cost_cap_cents: number; status: string; kind: string; auto: boolean; rubric: { key: string; label: string; body: string | null }[] };
type Job = { id: string; cycle_id: string; pass: number; kind: "search" | "check"; label: string; input: PassJob["input"]; attempts: number };

const cap = (v: unknown, what: string, min: number, max: number) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) throw new Refused(`${what} must be a whole number from ${min} to ${max}.`); return n; };

export async function startCycle(b: { name: string; purpose: string; geography: string; focus?: string; calls: number; minutes: number; cents?: number }) {
  const name = need(b.name, "A name for this round"), calls = cap(b.calls, "The request limit", 1, 300), minutes = cap(b.minutes, "The time limit", 1, 240), cents = cap(b.cents ?? 0, "The spending limit", 0, 10_000);
  const id = `${new Date().toISOString().slice(0, 10)}-${sha(name, Date.now()).slice(0, 6)}`;
  await tx(async (q) => {
    if ((await q.query("select 1 from cycle where status='active' and kind='round'")).rows.length) throw new Refused("A research round is already open. Close it first.", 409);
    // Whatever the criteria say today is what this round is judged by, even if the wording changes later.
    const own = new Map((await q.query<{ key: string; body: string }>("select key,body from writing where key like 'E07/%'")).rows.map((r) => [r.key.slice(4), r.body]));
    await q.query("insert into cycle(id,name,purpose,geography,focus,call_cap,minute_cap,cost_cap_cents,rubric) values($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, name, need(b.purpose, "A purpose"), need(b.geography, "A place"), b.focus?.trim() ?? "", calls, minutes, cents, JSON.stringify(CRITERIA.map((c) => ({ key: c.key, label: c.label, body: own.get(c.key) ?? null })))]);
    await audit(q, "cycle", id, `Opened research round “${name}”: up to ${calls} requests, ${minutes} minutes${cents ? `, $${(cents / 100).toFixed(2)}` : ", no paid searches"}`);
  });
  return { id };
}

const view = (ps: Prospect[]) => ps.filter((p) => p.rank).sort((a, b) => a.rank! - b.rank!).map((p) => ({ name: p.name, lane: p.lane, ask: p.size.text }));
const orgs = (ps: Prospect[]): Org[] => ps.filter((p) => p.cohort === "institution").map((p) => ({ id: p.id, name: p.name, rank: p.rank, lane: p.lane, kind: p.kind, website: p.website, people: p.people.length, openGates: p.gates.filter((x) => x.state === "unresolved").length, urls: [...new Set(p.claims.flatMap((c) => c.urls))].filter((u) => { try { return !!checkUrl(u); } catch { return false; } }) }));
const jobKey = (cycle: string, kind: string, input: unknown) => sha(cycle, kind, input);
async function enqueue(q: Db, cycle: string, n: number, jobs: PassJob[]) {
  let added = 0;
  for (const j of jobs) added += (await q.query("insert into job(id,cycle_id,pass,kind,label,input,priority) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do nothing returning id", [jobKey(cycle, j.kind, j.input), cycle, n, j.kind, j.label, JSON.stringify(j.input), j.priority])).rows.length;
  return added;
}
const activeCycle = async (q: Db, id: string) => { const c = (await q.query<Cycle>("select * from cycle where id=$1", [id])).rows[0]; if (!c) throw new Refused("That research round does not exist.", 404); if (c.status !== "active") throw new Refused("That research round is closed.", 409); return c; };

export async function startPass(id: string, b: { anyway?: boolean } = {}) {
  const ps = await getProspects(), t = await tools(), web = t.providers.some((p) => p.key === "web" && p.ready());
  const res = await tx(async (q) => {
    const c = await activeCycle(q, id), prev = (await q.query<{ n: number; state: string; candidates: number; findings: number }>("select n,state,candidates,findings from pass where cycle_id=$1 order by n desc", [id])).rows, n = (prev[0]?.n ?? 0) + 1;
    if (prev[0] && ["running", "paused"].includes(prev[0].state)) throw new Refused(prev[0].state === "paused" ? "The last pass is paused. Raise a limit to finish it, or cancel what is left." : "A pass is already running.", 409);
    if (n > 4) throw new Refused("All four passes are done. Close this round and act on what it found.", 409);
    if (!b.anyway && prev.length > 1 && prev.slice(0, 2).every((p) => p.candidates + p.findings === 0)) throw new Refused("The last two passes found nothing new, so more searching is unlikely to change the decision. You can still run it if you have a reason.", 422);
    if (prev[0]) await q.query("update pass set after=$3 where cycle_id=$1 and n=$2", [id, prev[0].n, JSON.stringify(view(ps))]);
    await q.query("insert into pass(cycle_id,n,before) values($1,$2,$3)", [id, n, JSON.stringify(view(ps))]);
    const queued = await enqueue(q, id, n, planPass(n, c, orgs(ps), web));
    if (!queued) await q.query("update pass set state='completed', ended_at=now(), stop_reason='Nothing left that could change the next step.' where cycle_id=$1 and n=$2", [id, n]);
    await audit(q, "pass", id, queued ? `Started pass ${n} with ${queued} checks` : `Pass ${n} had nothing left to check`);
    return { pass: n, queued };
  });
  kick();
  return res;
}

/** Read one page now, on top of whatever the passes planned. */
export async function readPage(id: string, b: { orgId: string; url: string }) {
  let url: string; try { url = checkUrl(b.url).href; } catch (e) { throw new Refused((e as Error).message); }
  await tx(async (q) => {
    await activeCycle(q, id);
    const o = (await q.query<{ name: string }>("select name from org where id=$1", [b.orgId])).rows[0]; if (!o) throw new Refused("Choose an organization.", 404);
    const n = (await q.query<{ n: number }>("select max(n)::int n from pass where cycle_id=$1", [id])).rows[0].n; if (!n) throw new Refused("Start pass 1 first.", 409);
    if (!(await enqueue(q, id, n, [{ kind: "check", label: `Read ${host(url)} for ${o.name}`, priority: -1, input: { orgId: b.orgId, url } }]))) throw new Refused("That page was already read in this round.", 409);
    await q.query("update pass set state='running', ended_at=null, stop_reason=null where cycle_id=$1 and n=$2", [id, n]);
  });
  kick();
  return { ok: true };
}

export async function stopPass(id: string) {
  await tx(async (q) => {
    await activeCycle(q, id);
    const { rows } = await q.query("update job set state='cancelled', ended_at=now() where cycle_id=$1 and state in('queued','paused') returning id", [id]);
    await q.query("update pass set state='cancelled', ended_at=now(), stop_reason='Stopped by a person. Results so far were kept.' where cycle_id=$1 and state in('running','paused')", [id]);
    await audit(q, "pass", id, `Stopped the pass with ${rows.length} checks left`);
  });
  return { ok: true };
}

export async function setLimits(id: string, b: { calls: number; minutes: number; cents?: number }) {
  const calls = cap(b.calls, "The request limit", 1, 300), minutes = cap(b.minutes, "The time limit", 1, 240), cents = cap(b.cents ?? 0, "The spending limit", 0, 10_000);
  await tx(async (q) => {
    const c = await activeCycle(q, id);
    await q.query("update cycle set call_cap=$2, minute_cap=$3, cost_cap_cents=$4 where id=$1", [id, calls, minutes, cents]);
    await q.query("update job set state='queued' where cycle_id=$1 and state='paused'", [id]);
    await q.query("update pass set state='running', ended_at=null, stop_reason=null where cycle_id=$1 and state='paused'", [id]);
    await audit(q, "cycle", id, `Limits set to ${calls} requests and ${minutes} minutes`, { calls: c.call_cap, minutes: c.minute_cap, cents: c.cost_cap_cents }, { calls, minutes, cents });
  });
  kick();
  return { ok: true };
}

export async function closeCycle(id: string) {
  const ps = await getProspects();
  await tx(async (q) => {
    const c = await activeCycle(q, id);
    if ((await q.query("select 1 from pass where cycle_id=$1 and state in('running','paused')", [id])).rows.length) throw new Refused("Stop the pass that is still open first.", 409);
    await q.query("update pass set after=$2 where cycle_id=$1 and n=(select max(n) from pass where cycle_id=$1)", [id, JSON.stringify(view(ps))]);
    await q.query("update cycle set status='closed', closed_at=now() where id=$1", [id]);
    await q.query("insert into snapshot(name,actor,data) values($1,$2,$3)", [`End of ${c.name}`, ACTOR, JSON.stringify(await snap(q, ps))]);
    await audit(q, "cycle", id, `Closed “${c.name}” and saved a snapshot`);
  });
  return { ok: true };
}
export async function snap(q: Db, ps: Prospect[]) {
  const dates = (await q.query<{ label: string; day: string }>("select label,to_char(day,'YYYY-MM-DD') as day from key_date order by day")).rows;
  return { orgs: Object.fromEntries(ps.filter((p) => p.cohort === "institution").map((p) => [p.id, { name: p.name, rank: p.rank, lane: p.lane, ask: p.size.text, contact: p.people[0]?.name ?? "None", action: p.action?.text ?? "None", facts: p.claims.length }])), dates, open: ps.flatMap((p) => p.questions).filter((x) => x.status === "open").length };
}

/** Starts the worker if it is idle. Safe to call from any request, including after a restart. */
export function kick() { w.running ??= loop().catch((e) => console.error("research worker", e)).finally(() => { w.running = null; }); }
export const settled = async () => { while (w.running) await w.running; };

async function loop() {
  const q = await db();
  // The database only opens in one process, so anything still marked running belongs to a process that died.
  if (w.fresh) { await q.query("update job set state='queued', lease_until=null where state='running'"); w.fresh = false; }
  for (;;) {
    const j = (await q.query<Job>(`update job set state='running', attempts=attempts+1, lease_until=now()+interval '${LEASE}' where id=(
      select j.id from job j join cycle c on c.id=j.cycle_id where c.status='active' and ((j.state='queued' and (j.not_before is null or j.not_before<=now())) or (j.state='running' and j.lease_until<now()))
      order by j.pass,j.priority,j.created_at limit 1) returning *`)).rows[0];
    if (!j) {
      const next = (await q.query<{ ms: number | null }>("select (extract(epoch from min(j.not_before)-now())*1000)::int ms from job j join cycle c on c.id=j.cycle_id where j.state='queued' and c.status='active'")).rows[0].ms;
      if (next === null) return;
      await sleep(Math.min(Math.max(next, 50), 5000)); continue;
    }
    await run(q, j);
  }
}

async function run(q: Db, j: Job) {
  const t = await tools(), c = (await q.query<Cycle>("select * from cycle where id=$1", [j.cycle_id])).rows[0];
  const used = (await q.query<{ calls: number; ms: number; cents: number }>("select coalesce(sum(calls),0)::int calls, coalesce(sum(ms),0)::int ms, coalesce(sum(cost_cents),0)::int cents from pass where cycle_id=$1", [j.cycle_id])).rows[0];
  const p = j.kind === "search" ? t.providers.find((x) => x.key === (j.input as Planned).provider) : undefined, cost = p?.costCents() ?? 0;
  const why = used.calls >= c.call_cap ? `Reached the limit of ${c.call_cap} requests.` : used.ms >= c.minute_cap * 60_000 ? `Reached the limit of ${c.minute_cap} minutes.` : cost && used.cents + cost > c.cost_cap_cents ? "The next search would go over the spending limit." : "";
  if (why) {
    await q.query("update job set state='paused', attempts=case when id=$2 then attempts-1 else attempts end, lease_until=null where cycle_id=$1 and (state='queued' or id=$2)", [j.cycle_id, j.id]);
    await q.query("update pass set state='paused', stop_reason=$3 where cycle_id=$1 and n=$2", [j.cycle_id, j.pass, why]);
    // Nobody is there to raise a limit on a scheduled run, so it ends with what it has.
    if (c.auto) { await stopPass(c.id); await end(q, c); }
    return;
  }
  const slot = p?.key ?? host((j.input as { url: string }).url), wait = (w.last[slot] ?? 0) + (p?.gapMs ?? (DATASET === "demo" ? 0 : 2000)) - Date.now();
  if (wait > 0) await sleep(wait);
  const t0 = Date.now(); let state = "completed", result = "", gained = { candidates: 0, findings: 0 }, again: number | null = null;
  // Money is counted before the call, so a crash can never make a paid search look free.
  await q.query("update pass set calls=calls+1, cost_cents=cost_cents+$3 where cycle_id=$1 and n=$2", [j.cycle_id, j.pass, cost]);
  try {
    if (j.kind === "search") {
      if (!p?.ready()) throw new SourceError("This source is not connected.");
      const items = await p.run((j.input as Planned).query);
      const r = await saveSearch(j, p, items); gained.candidates = r; result = items.length ? `${items.length} results, ${r} new prospects` : "No results";
    } else { const r = await checkPage(q, j, t.read); gained.findings = r.found; result = r.note; }
  } catch (e) {
    const s = e instanceof SourceError ? e : null; if (!s) console.error(e);
    result = s?.message ?? "Unexpected problem reading this source.";
    if (s?.retry && j.attempts < MAX_TRIES) { state = "queued"; again = s.waitMs * j.attempts; }
    else { state = "failed"; if (j.kind === "search") { const i = j.input as Planned; await q.query("insert into search(cycle_id,job_id,strategy,provider,query,state,note,by_name) values($1,$2,$3,$4,$5,'failed',$6,'App')", [j.cycle_id, j.id, i.strategy, i.provider, i.query, result]); } }
  }
  w.last[slot] = Date.now();
  // If someone pressed stop while this was in flight, keep the result but do not reopen the pass.
  await q.query("update job set state=$2, result=$3, lease_until=null, not_before=case when $4::int is null then null else now()+($4::int * interval '1 millisecond') end, ended_at=case when $2='queued' then null else now() end where id=$1", [j.id, state, result, again]);
  await q.query("update pass set ms=ms+$3, candidates=candidates+$4, findings=findings+$5 where cycle_id=$1 and n=$2", [j.cycle_id, j.pass, Date.now() - t0, gained.candidates, gained.findings]);
  await finish(q, j);
}
async function finish(q: Db, j: Job) {
  const { rows: [s] } = await q.query<{ left: number; failed: number; done: number; cancelled: boolean }>("select count(*) filter(where state in('queued','running'))::int as left, count(*) filter(where state='failed')::int failed, count(*) filter(where state='completed')::int done, (select state='cancelled' from pass where cycle_id=$1 and n=$2) cancelled from job where cycle_id=$1 and pass=$2", [j.cycle_id, j.pass]);
  if (s.cancelled) { await q.query("update job set state='cancelled', ended_at=now() where cycle_id=$1 and state='queued'", [j.cycle_id]); return; }
  if (s.left) return;
  const after = JSON.stringify(view(await getProspects()));
  await q.query("update pass set state=$3, after=$4, ended_at=now(), stop_reason=$5 where cycle_id=$1 and n=$2 and state='running'", [j.cycle_id, j.pass, s.failed ? "partial" : "completed", after, s.failed ? `Finished. ${s.failed} of ${s.failed + s.done} sources could not be read.` : "Finished everything it set out to check."]);
  const c = (await q.query<Cycle>("select * from cycle where id=$1", [j.cycle_id])).rows[0];
  if (!c.auto || c.status !== "active") return;
  if (c.kind === "refresh" || j.pass >= 4) return end(q, c);
  try { if (!(await startPass(c.id)).queued) await end(q, c); } catch (e) { if (!(e instanceof Refused)) throw e; await end(q, c); }
}
async function end(q: Db, c: Cycle) {
  if (c.kind === "refresh") await q.query("update cycle set status='closed', closed_at=now() where id=$1", [c.id]); else await closeCycle(c.id);
  const s = (await q.query<{ findings: number; candidates: number; calls: number }>("select coalesce(sum(findings),0)::int findings,coalesce(sum(candidates),0)::int candidates,coalesce(sum(calls),0)::int calls from pass where cycle_id=$1", [c.id])).rows[0];
  await q.query("update schedule set note=$1", [`${c.name}: ${s.calls} pages and searches, ${s.findings + s.candidates} things to review.`]);
}

export type Schedule = { on_rounds: boolean; on_dates: boolean; every_days: number; refresh_days: number; calls: number; minutes: number; geography: string; focus: string; next_round: string | null; next_dates: string | null; note: string; by_name: string };
export const getSchedule = async () => (await (await db()).query<Schedule>("select on_rounds,on_dates,every_days,refresh_days,calls,minutes,geography,focus,to_char(next_round,'YYYY-MM-DD') next_round,to_char(next_dates,'YYYY-MM-DD') next_dates,note,by_name from schedule where id=1")).rows[0] ?? null;
/** Automatic work only uses free sources. A person still decides what every result means. */
export async function saveSchedule(b: Record<string, unknown>) {
  const who = need(b.by, "Your name"), rounds = b.onRounds === "yes", dates = b.onDates === "yes", every = cap(b.everyDays ?? 90, "Days between rounds", 7, 366), refresh = cap(b.refreshDays ?? 7, "Days between deadline checks", 1, 90), calls = cap(b.calls ?? 80, "The request limit", 1, 300), minutes = cap(b.minutes ?? 30, "The time limit", 1, 240);
  if (rounds) need(b.geography, "Where to look");
  await tx(async (q) => {
    await q.query(`insert into schedule(id,on_rounds,on_dates,every_days,refresh_days,calls,minutes,geography,focus,by_name,next_round,next_dates) values(1,$1,$2,$3::int,$4::int,$5,$6,$7,$8,$9,now()+$3::int*interval '1 day',now()+$4::int*interval '1 day')
      on conflict(id) do update set on_rounds=excluded.on_rounds,on_dates=excluded.on_dates,every_days=excluded.every_days,refresh_days=excluded.refresh_days,calls=excluded.calls,minutes=excluded.minutes,geography=excluded.geography,focus=excluded.focus,by_name=excluded.by_name,
      next_round=case when schedule.on_rounds and excluded.on_rounds and schedule.every_days=excluded.every_days then schedule.next_round else excluded.next_round end,next_dates=case when schedule.on_dates and excluded.on_dates and schedule.refresh_days=excluded.refresh_days then schedule.next_dates else excluded.next_dates end`,
      [rounds, dates, every, refresh, calls, minutes, String(b.geography ?? "").trim(), String(b.focus ?? "").trim(), who]);
    await audit(q, "schedule", "schedule", rounds || dates ? `Automatic work: ${[rounds && `a round every ${every} days`, dates && `deadline pages every ${refresh} days`].filter(Boolean).join(", ")}` : "Turned automatic work off", null, null, who);
  });
  return { summary: rounds || dates ? "Saved" : "Automatic work is off" };
}

/** Rereads the pages behind recorded deadlines and the shortlist, because those are the facts that go out of date. */
export async function refreshDates() {
  const ps = await getProspects(), due = orgs(ps).filter((o) => o.rank || ps.find((p) => p.id === o.id)!.dates.length), id = `refresh-${new Date().toISOString().slice(0, 10)}-${sha(Date.now()).slice(0, 5)}`;
  const jobs = due.flatMap((o) => o.urls.map((url): PassJob => ({ kind: "check", label: `Read ${host(url)} for ${o.name}`, priority: o.rank ?? 9, input: { orgId: o.id, url } })));
  if (!jobs.length) return { queued: 0, summary: "No pages are cited for the shortlist or any deadline yet." };
  await tx(async (q) => {
    if ((await q.query("select 1 from cycle where status='active' and kind='refresh'")).rows.length) throw new Refused("A deadline check is already running.", 409);
    await q.query("insert into cycle(id,name,purpose,geography,focus,call_cap,minute_cap,rubric,kind,auto) values($1,$2,'Recheck pages','','',$3,30,'[]','refresh',true)", [id, `Deadline check, ${day(today())}`, jobs.length]);
    await q.query("insert into pass(cycle_id,n,before) values($1,1,$2)", [id, JSON.stringify(view(ps))]); await enqueue(q, id, 1, jobs);
    await audit(q, "schedule", "schedule", `Started a deadline check of ${jobs.length} pages`);
  });
  kick();
  return { queued: jobs.length, summary: `Reading ${jobs.length} pages. Anything that changed shows up under To review.` };
}
export async function autoRound() {
  const s = await getSchedule(); if (!s) throw new Refused("Save the automatic settings first.", 409);
  const ps = await getProspects(), q0 = await db(); if ((await q0.query("select 1 from cycle where status='active' and kind='round'")).rows.length) return { summary: "A round is already open, so nothing was started." };
  await tx(async (q) => { await q.query("insert into snapshot(name,actor,data) values($1,'App',$2)", [`Before the automatic round, ${day(today())}`, JSON.stringify(await snap(q, ps))]); });
  const c = await startCycle({ name: `Automatic round, ${day(today())}`, purpose: "New institutions", geography: s.geography || "Monterey Bay", focus: s.focus, calls: s.calls, minutes: s.minutes, cents: 0 });
  await q0.query("update cycle set auto=true where id=$1", [c.id]); await startPass(c.id);
  return { summary: "Started. It works through its passes on its own and saves a comparison at the end." };
}
/** Runs what is due. A computer that was off catches up once, not once per missed date. */
export async function tick() {
  const q = await db(), due = (await q.query<{ r: boolean; d: boolean }>("select on_rounds and next_round<=now() r,on_dates and next_dates<=now() d from schedule where id=1")).rows[0]; if (!due) return;
  if (due.d) { await q.query("update schedule set next_dates=now()+refresh_days*interval '1 day' where id=1"); await refreshDates().catch((e) => { if (!(e instanceof Refused)) throw e; }); }
  if (due.r) { await q.query("update schedule set next_round=now()+every_days*interval '1 day' where id=1"); await autoRound(); }
}
const clock = globalThis as unknown as { __rsfClock?: ReturnType<typeof setInterval> };
/** The schedule only runs while the app is open on this computer. */
export function startClock() { if (clock.__rsfClock || process.env.RSF_HOSTED) return; const t = () => { tick().catch((e) => console.error("schedule", e)); }; clock.__rsfClock = setInterval(t, 60_000); clock.__rsfClock.unref?.(); setTimeout(t, 3000).unref?.(); }

export async function knownNames(q: Db): Promise<Known[]> {
  const a = (await q.query<{ id: string; name: string; website: string | null }>("select coalesce(merged_into,id) id,name,website from org where cohort<>'event'")).rows.map((o) => ({ id: o.id, name: o.name, domain: domainOf(o.website) }));
  return [...a, ...(await q.query<Known>("select id,name,program,ein,domain from candidate where state<>'duplicate' and org_id is null order by at")).rows];
}
export async function addCandidate(q: Db, c: { cycleId: string | null; searchId: number | null; strategy: string; name: string; program?: string; ein?: string; domain?: string | null; place?: string; url?: string; why: string; src?: string }) {
  const id = sha("candidate", c.ein ?? c.name.toLowerCase(), c.program ?? ""), twin = findTwin(c, await knownNames(q));
  if (twin?.id === id) return 0;
  const { rows } = await q.query("insert into candidate(id,cycle_id,name,program,ein,domain,place,url,strategy,search_id,why,state,reason,twin,src) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) on conflict(id) do nothing returning id",
    [id, c.cycleId, c.name, c.program ?? null, c.ein ?? null, c.domain ?? null, c.place ?? null, c.url ?? null, c.strategy, c.searchId, c.why, twin?.sure ? "duplicate" : "new", twin?.why ?? null, twin?.id ?? null, c.src ?? null]);
  return rows.length && !twin?.sure ? 1 : 0;
}
/** Web and news results are pages about funders, not funders. The model names who is paying, and the name has to be in the result itself. */
async function payers(items: Item[]): Promise<Item[]> {
  const loose = items.filter((x) => !x.funder); if (!loose.length || !aiOn()) return [];
  const r = await study(NAMES, loose.map((x, i) => `${i + 1}. ${x.title}\n${x.detail}`).join("\n")).catch(() => ({ funders: [] })), seen = new Set<string>();
  return (Array.isArray(r.funders) ? (r.funders as { n: unknown; name: unknown }[]) : []).flatMap((f) => { const x = loose[Number(f.n) - 1], name = String(f.name ?? "").trim().slice(0, 120); if (!x || name.length < 3 || seen.has(name.toLowerCase()) || !`${x.title} ${x.detail}`.toLowerCase().includes(name.toLowerCase())) return []; seen.add(name.toLowerCase()); return [{ ...x, title: name, program: undefined, funder: true, detail: `${x.title}. ${x.detail}`.slice(0, 500) }]; });
}
async function saveSearch(j: Job, p: Provider, items: Item[]) {
  const i = j.input as Planned, named = await payers(items);
  return tx(async (q) => {
    const { rows: [s] } = await q.query<{ id: number }>("insert into search(cycle_id,job_id,strategy,provider,query,state,found,items,by_name) values($1,$2,$3,$4,$5,$6,$7,$8,'App') returning id", [j.cycle_id, j.id, i.strategy, p.key, i.query, items.length ? "ok" : "empty", items.length, JSON.stringify(items)]);
    let n = 0;
    for (const x of [...items, ...named]) if (x.funder) n += await addCandidate(q, { cycleId: j.cycle_id, searchId: s.id, strategy: i.strategy, name: x.title, program: x.program, ein: x.ein, place: x.place, url: x.url, why: x.detail });
    return n;
  });
}

async function checkPage(q: Db, j: Job, read: Reader) {
  const { orgId, url } = j.input as { orgId: string; url: string };
  const add = async (kind: string, quote: string) => (await q.query("insert into finding(id,org_id,cycle_id,pass,kind,quote,url) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do nothing returning id", [sha(orgId, kind, quote), orgId, j.cycle_id, j.pass, kind, quote, url])).rows.length;
  const old = (await q.query<{ digest: string | null; facts: string | null; day: string }>("select digest,facts,to_char(checked_at,'YYYY-MM-DD') as day from page where url=$1", [url])).rows[0];
  const reopen = (reason: string, urls = [url]) => q.query("update claim set stale=$2 where current and stale is null and urls ?| $1::text[]", [urls, reason]);
  const save = (state: string, digest: string | null, note = "") => q.query("insert into page(url,digest,state,note) values($1,$2,$3,$4) on conflict(url) do update set checked_at=now(), state=$3, note=$4, changed_at=case when $2::text is not null and page.digest is distinct from $2 then now() else page.changed_at end, digest=coalesce($2,page.digest)", [url, digest, state, note]);
  let body: string;
  try { body = (await read(url)).body; } catch (e) {
    const m = (e as Error).message; await save("failed", null, m);
    if (/gone|no longer exists/.test(m)) { await reopen(`The page it cites is gone (checked ${day(today())}).`); return { found: await add("gone", `A page we cite is gone: ${url}`), note: m }; }
    throw e;
  }
  const text = htmlToText(body);
  if (text.length < 200) { await save("empty", null, "No readable text"); throw new SourceError("The page has almost no readable text. It may need a real browser. Open it yourself and add what you see."); }
  // Only sentences about money, dates and rules count as a change, so a new menu or news item does not reopen every fact.
  const digest = sha(text), facts = sha(scanPage(text, 90).map((f) => f.quote).sort()), moved = !!old?.facts && old.facts !== facts; await save("ok", digest); await q.query("update page set facts=$2 where url=$1", [url, facts]);
  if (moved) await reopen(`What this page says about money, dates or rules changed after ${day(old!.day)}.`);
  // Funders can share a page, so "nothing new" only counts if it was already read for this one.
  const seen = (await q.query("select 1 from job where kind='check' and state='completed' and id<>$1 and input->>'orgId'=$2 and input->>'url'=$3 limit 1", [j.id, orgId, url])).rows.length > 0;
  if (old?.digest === digest && seen) return { found: 0, note: `No change since ${day(old.day)}` };
  let found = 0;
  const claims = (await q.query<{ text: string; urls: string[] }>("select text,urls from claim where org_id=$1 and current", [orgId])).rows.filter((c) => c.urls.length === 1 && c.urls[0] === url);
  // Only checked when this page is the note's single source, so another page cannot be the one that supports it.
  for (const c of claims) { const gone = missingAmounts(c.text, text); if (gone.length) { await q.query("update claim set stale=$3 where org_id=$1 and text=$2 and current and stale is null", [orgId, c.text, `Its page does not show ${gone.join(", ")}.`]); found += await add("conflict", `Our note says ${gone.join(", ")}, and this page does not show ${gone.length > 1 ? "those figures" : "that figure"}.`); } }
  if (moved || (old?.digest && !old.facts && old.digest !== digest)) found += await add("changed", `This page changed after ${day(old.day)}. Read it again before relying on our notes.`);
  for (const f of scanPage(text)) found += await add(f.kind, f.quote);
  return { found, note: found ? `${found} things to review` : "Read. Nothing about money, dates or rules." };
}
