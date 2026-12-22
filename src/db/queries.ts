import { cache } from "react";
import { db } from "./client";
import { takeIn } from "./runs";
import { askSize, checkShortlist, laneFor, type Amount, type Lane, type Ranked, type Rating, type GateState } from "@/domain/rules";
import { courseStatus } from "@/domain/course";
import type { Written } from "@/domain/coursework";
import { standing, type Standing } from "@/domain/settle";
import { inWords, nextMove, type Shown } from "@/domain/door";
import type { Need } from "@/domain/needs";
import type { Snap } from "@/domain/research";
import type { Item } from "@/research/providers";

export type Claim = { id: string; revision: number; org_id: string; field: string; text: string; urls: string[]; cell: string; audience: string; source: string; handling: string; checked: string; stale: string | null; origin: string; cleared: { excerpt: string; revision: number; by: string } | null };
export type Gate = { id: string; rule: string; state: GateState; basis: string; cell: string; origin: string; how: string | null; day: string | null; edge: string | null; whole: boolean | null; step: string | null; src: string | null; checked: string | null };
export type Award = { id: string; recipient: string; funder: string; amount: number | null; year: number | null; purpose: string; url: string; by_name: string; org_id: string | null; candidate_id: string | null };
export type Photo = { person_id: string; page_url: string; proof: string; state: string; at: string };
export type Person = { photo?: Photo | null; id: string; org_id: string; name: string; title: string; channel: string | null; why: string; url: string | null; cell: string };
export type Edge = { id: string; org_id: string; step: number; from_node: string; verb: string; to_node: string; state: string; note: string };
export type Question = { id: string; org_id: string; org: string; kind: string; target: string | null; text: string; why: string; status: string; answer: Record<string, string> | null; answered_by: string | null; visibility: string | null };
export type Action = { id: string; org_id: string; text: string; ask: string; caution: string; owner: string | null; due: string | null; status: string };
export type Offer = { id: string; label: string; kind: string; price: number; includes: string; year: number };
export type KeyDate = { id: string; org_id: string | null; org: string | null; label: string; day: string; kind: string };
export type Prospect = {
  id: string; name: string; kind: string; cohort: string; website: string | null; place: string | null; lat: number | null; lng: number | null; focus: string[]; need: string | null; decision: string;
  ratings: Record<string, Rating>; lane: Lane; stand: Standing; move: Shown; gates: Gate[]; amounts: (Amount & { cell: string })[]; size: ReturnType<typeof askSize>; people: Person[]; edges: Edge[]; claims: Claim[]; questions: Question[]; action: Action | null; offers: Offer[]; dates: KeyDate[]; history: Interaction[]; awards: Award[]; rank: number | null; rankReason: string;
};

const j = <T,>(rows: unknown[]) => rows as T[];
const by = <T extends { org_id: string | null }>(rows: T[], id: string) => rows.filter((r) => r.org_id === id);

export const getShortlist = cache(async () => {
  await takeIn(); const q = await db();
  const { rows } = await q.query<{ revision: number; rows: Ranked[]; note: string; actor: string; at: Date; warnings: string[] }>("select * from shortlist order by revision desc limit 1");
  return rows[0] ?? { revision: 0, rows: [] as Ranked[], note: "", actor: "", at: new Date(0), warnings: [] as string[] };
});

export const getProspects = cache(async (): Promise<Prospect[]> => {
  await takeIn(); const q = await db(), sl = await getShortlist();
  // One connection, so these run in order; each is a small indexed read.
  const all = async <T,>(sql: string) => j<T>((await q.query(sql)).rows);
  const orgs = await all<Prospect>("select * from org where merged_into is null order by name");
  const claims = await all<Claim>(`select c.id,c.revision,c.org_id,c.field,c.text,c.urls,c.cell,c.audience,s.title source,s.handling,c.stale,c.origin,to_char(s.checked_at,'YYYY-MM-DD') checked,
    (select json_build_object('excerpt',x.excerpt,'revision',x.revision,'by',x.by_name) from clearance x where x.claim_id=c.id order by x.id desc limit 1) cleared
    from claim c join source s on s.id=c.source_id where c.current order by c.id`);
  const ratings = await all<{ org_id: string; criterion: string; value: Rating }>("select org_id,criterion,value from rating where current");
  const gates = await all<Gate & { org_id: string }>("select id,org_id,rule,state,basis,cell,origin,how,to_char(day,'YYYY-MM-DD') as day,edge,whole,sure,step,src,to_char(checked_at,'YYYY-MM-DD') as checked from gate order by id");
  const amounts = await all<Amount & { org_id: string; cell: string }>("select * from amount order by id");
  const photos = new Map((await getPhotos()).map((x) => [x.person_id, x])), people = (await all<Person>("select * from person order by org_id,ord")).map((x) => ({ ...x, photo: photos.get(x.id) ?? null })), awards = await getAwards();
  const edges = await all<Edge>("select * from edge order by org_id,step");
  const questions = await getQuestions();
  const actions = await all<Action>("select id,org_id,text,ask,caution,owner,to_char(due,'YYYY-MM-DD') due,status from action");
  const offers = await all<Offer & { org_id: string }>("select *, event_id org_id from offer order by price,label");
  const dates = await getDates(), history = await getInteractions();
  return orgs.map((o) => {
    const g = by(gates, o.id), a = by(amounts, o.id), r = sl.rows.find((x) => x.orgId === o.id), day = new Date().toISOString().slice(0, 10), next = by(actions, o.id)[0] ?? null, m = inWords(nextMove(g, day), next), why = g.find((x) => x.rule === m.rule);
    return {
      ...o, ratings: Object.fromEntries(by(ratings, o.id).map((x) => [x.criterion, x.value])), gates: g, lane: laneFor(g), stand: standing(g, day), move: { ...m, src: why?.src ?? o.website, checked: why?.checked ?? null }, amounts: a, size: askSize(a), people: by(people, o.id), edges: by(edges, o.id),
      claims: by(claims, o.id), questions: by(questions, o.id), action: next, offers: by(offers, o.id), dates: by(dates, o.id), history: by(history, o.id), awards: by(awards, o.id), rank: r?.rank ?? null, rankReason: r?.reason ?? "",
    };
  });
});

export const getAwards = cache(async () => j<Award>((await (await db()).query("select id,recipient,funder,amount,year,purpose,url,by_name,org_id,candidate_id from award order by year desc nulls last,funder")).rows));
export const getPhotos = cache(async () => j<Photo>((await (await db()).query("select person_id,page_url,proof,state,extract(epoch from at)::int::text as at from photo")).rows));
export const getQuestions = cache(async () => {
  const q = await db();
  return j<Question>((await q.query("select q.id,q.org_id,o.name org,q.kind,q.target,q.text,q.why,q.status,q.answer,q.answered_by,q.visibility from question q join org o on o.id=q.org_id where o.merged_into is null order by q.id")).rows);
});
export const getDates = cache(async () => {
  const q = await db();
  return j<KeyDate>((await q.query("select d.id,d.org_id,o.name org,d.label,to_char(d.day,'YYYY-MM-DD') as day,d.kind from key_date d left join org o on o.id=d.org_id where o.merged_into is null order by d.day")).rows);
});

/** Eligibility first, then the shortlist, then introductions, then sponsors. */
export function sortQuestions(qs: Question[], prospects: Prospect[]) {
  const weight = (x: Question) => {
    const p = prospects.find((o) => o.id === x.org_id), listed = p?.rank != null;
    return (x.kind === "gate" ? (listed ? 0 : 30) : x.kind === "route" ? (listed ? 10 : 40) : 20) + (p?.rank ?? 9);
  };
  return qs.filter((x) => x.status === "open").sort((a, b) => weight(a) - weight(b));
}

export const getCourse = cache(async () => {
  const q = await db(), ps = await getProspects(), sl = await getShortlist(), inst = ps.filter((p) => p.cohort === "institution");
  const n = async (sql: string) => (await q.query<{ n: number }>(sql)).rows[0].n;
  return courseStatus({
    institutions: inst.map((p) => ({ id: p.id, name: p.name, ratings: p.ratings, lane: p.lane, notes: p.claims.find((c) => c.field === "notes")?.text ?? "" })),
    shortlist: sl.rows, people: ps.flatMap((p) => p.people.map((x) => ({ ...x, orgId: p.id }))), claims: ps.flatMap((p) => p.claims.map((c) => ({ orgId: p.id, field: c.field, text: c.text }))),
    peers: await n("select count(distinct peer)::int n from peer_cell"), social: (await q.query<{ peer: string; text: string }>("select peer,text from peer_cell where category ilike '%social%'")).rows, process: [], counterarguments: await n("select count(*)::int n from audit where kind='counterargument'"),
    exports: (await q.query<{ format: string }>("select distinct format from export where not wip")).rows.map((r) => r.format),
    attestations: (await q.query<{ requirement: string; by_name: string; link: string | null; link_state: string | null }>("select requirement,by_name,link,link_state from attestation")).rows,
    writing: await getWriting(), comparables: await getComparables(), practices: await getPractices(),
    searches: (await q.query<{ strategy: string; state: string }>("select distinct strategy,state from search")).rows,
    frozen: (await q.query<{ rubric: { body: string | null }[] }>("select rubric from cycle")).rows.some((c) => c.rubric.every((x) => x.body)), undecided: await n("select count(*)::int n from candidate where state='new'"),
  });
});

export const getCounts = cache(async () => {
  const ps = await getProspects(), course = await getCourse(), inst = ps.filter((p) => p.cohort === "institution");
  return { longlist: inst.length, shortlist: inst.filter((p) => p.rank).length, deep: inst.filter((p) => p.claims.some((c) => c.field === "funds")).length, research: (await (await db()).query<{ n: number }>("select ((select count(*) from candidate where state='new')+(select count(*) from finding where state='new')+(select count(*) from claim where current and stale is not null))::int n")).rows[0].n, needs: (await getNeeds()).filter((x) => !x.closed).length, passed: course.filter((c) => c.state === "passed").length, course: course.length };
});

export async function shortlistCheck(rows: Ranked[]) {
  const ps = await getProspects(), r = checkShortlist(rows, ps), name = (s: string) => ps.reduce((t, p) => t.startsWith(p.id + " ") ? p.name + t.slice(p.id.length) : t, s);
  return { errors: r.errors.map(name), warnings: r.warnings.map(name) };
}

export type CycleRow = { id: string; name: string; purpose: string; geography: string; focus: string; call_cap: number; minute_cap: number; cost_cap_cents: number; status: string; rubric: { key: string; label: string; body: string | null }[]; day: string };
export type PassRow = { n: number; state: string; calls: number; ms: number; cost_cents: number; candidates: number; findings: number; stop_reason: string | null; before: { name: string; lane: string }[] | null; after: { name: string; lane: string }[] | null };
export type JobRow = { id: string; pass: number; label: string; state: string; attempts: number; result: string | null };
export type SearchRow = { id: number; strategy: string; provider: string; query: string; url: string | null; state: string; found: number; items: Item[]; note: string; by_name: string; day: string };
export type CandidateRow = { id: string; name: string; program: string | null; place: string | null; url: string | null; strategy: string; why: string; state: string; reason: string | null; twin: string | null; org_id: string | null };
export type FindingRow = { id: string; org_id: string; org: string; kind: string; quote: string; url: string; state: string; used_as: string | null; by_name: string | null; rank: number | null };
export const getResearch = cache(async () => {
  const q = await db(), all = async <T,>(sql: string, a: unknown[] = []) => j<T>((await q.query(sql, a)).rows), sl = await getShortlist();
  const cycles = await all<CycleRow>("select id,name,purpose,geography,focus,call_cap,minute_cap,cost_cap_cents,status,rubric,to_char(as_of,'YYYY-MM-DD') as day from cycle where kind='round' order by created_at desc"), cur = cycles[0]?.status === "active" ? cycles[0] : null;
  const rank = new Map(sl.rows.map((r) => [r.orgId, r.rank]));
  const findings = (await all<FindingRow>("select f.id,f.org_id,o.name org,f.kind,f.quote,f.url,f.state,f.used_as,f.by_name from finding f join org o on o.id=f.org_id order by f.at,f.id")).map((f) => ({ ...f, rank: rank.get(f.org_id) ?? null }));
  const w: Record<string, number> = { conflict: 0, gone: 1, changed: 2, rule: 3, date: 4, amount: 5 };
  findings.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || w[a.kind] - w[b.kind]);
  return {
    cycles, cur, passes: cur ? await all<PassRow>("select n,state,calls,ms,cost_cents,candidates,findings,stop_reason,before,after from pass where cycle_id=$1 order by n", [cur.id]) : [],
    jobs: cur ? await all<JobRow>("select id,pass,label,state,attempts,result from job where cycle_id=$1 order by pass desc, case state when 'running' then 0 when 'queued' then 1 when 'paused' then 2 else 3 end, priority", [cur.id]) : [],
    searches: await all<SearchRow>("select id,strategy,provider,query,url,state,found,items,note,by_name,to_char(at,'YYYY-MM-DD') as day from search order by id desc limit 200"),
    candidates: await all<CandidateRow>("select id,name,program,place,url,strategy,why,state,reason,twin,org_id from candidate order by (state='new') desc, (twin is null) desc, at, name"), findings,
  };
});
export type SnapRow = { id: number; name: string; day: string; data: Snap };
export const getSnapshots = cache(async () => j<SnapRow>((await (await db()).query("select id,name,to_char(at,'YYYY-MM-DD') as day,data from snapshot order by id desc")).rows));
export const getNeeds = cache(async () => j<Need>((await (await db()).query("select id,title,purpose,amount,uses,people,place,to_char(needed_by,'YYYY-MM-DD') needed_by,hours,outcome,by_name,closed from need order by closed, needed_by nulls last, title")).rows));
export type Concept = { id: string; org_id: string; need_id: string; kind: string; plan: Record<string, number>; decision: string; reason: string; by_name: string };
export const getConcepts = cache(async () => j<Concept>((await (await db()).query("select id,org_id,need_id,kind,plan,decision,reason,by_name from concept order by at desc")).rows));
export type Interaction = { id: number; org_id: string; org: string; person: string | null; kind: string; day: string; by_name: string; note: string; outcome: string | null; amount: number | null };
export const getInteractions = cache(async () => j<Interaction>((await (await db()).query("select i.id,i.org_id,o.name org,i.person,i.kind,to_char(i.day,'YYYY-MM-DD') as day,i.by_name,i.note,i.outcome,i.amount from interaction i join org o on o.id=i.org_id order by i.day desc,i.id desc")).rows));
export type Comparable = { name: string; place: string; mission: string; revenue: string; role: string; why: string; question: string; url: string; picked: boolean; by_name: string; day: string };
export const getComparables = cache(async () => j<Comparable>((await (await db()).query("select *,to_char(at,'YYYY-MM-DD') as day from comparable order by picked desc,name")).rows));
export type Practice = { id: string; who: string; workflow: string; problem: string; result: string; needs: string; relevance: string; unmeasured: string; basis: string; url: string; by_name: string };
export const getPractices = cache(async () => j<Practice>((await (await db()).query("select * from practice order by at")).rows));
export const getWriting = cache(async (): Promise<Written> => Object.fromEntries((await (await db()).query<{ key: string; body: string; author: string; revision: number }>("select key,body,author,revision from writing")).rows.map((r) => [r.key, r])));
