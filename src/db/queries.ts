import { cache } from "react";
import { db } from "./client";
import { askSize, checkShortlist, laneFor, type Amount, type Lane, type Ranked, type Rating, type GateState } from "@/domain/rules";
import { courseStatus } from "@/domain/course";

export type Claim = { id: string; revision: number; org_id: string; field: string; text: string; urls: string[]; cell: string; audience: string; source: string; handling: string; checked: string; cleared: { excerpt: string; revision: number; by: string } | null };
export type Gate = { id: string; rule: string; state: GateState; basis: string; cell: string; origin: string };
export type Person = { id: string; org_id: string; name: string; title: string; channel: string | null; why: string; url: string | null; cell: string };
export type Edge = { id: string; org_id: string; step: number; from_node: string; verb: string; to_node: string; state: string; note: string };
export type Question = { id: string; org_id: string; org: string; kind: string; target: string | null; text: string; why: string; status: string; answer: Record<string, string> | null; answered_by: string | null; visibility: string | null };
export type Action = { id: string; org_id: string; text: string; ask: string; caution: string; owner: string | null; due: string | null; status: string };
export type Offer = { id: string; label: string; kind: string; price: number; includes: string; year: number };
export type KeyDate = { id: string; org_id: string | null; org: string | null; label: string; day: string; kind: string };
export type Prospect = {
  id: string; name: string; kind: string; cohort: string; website: string | null; place: string | null; lat: number | null; lng: number | null; focus: string[]; need: string | null; decision: string;
  ratings: Record<string, Rating>; lane: Lane; gates: Gate[]; amounts: (Amount & { cell: string })[]; size: ReturnType<typeof askSize>; people: Person[]; edges: Edge[]; claims: Claim[]; questions: Question[]; action: Action | null; offers: Offer[]; dates: KeyDate[]; rank: number | null; rankReason: string;
};

const j = <T,>(rows: unknown[]) => rows as T[];
const by = <T extends { org_id: string | null }>(rows: T[], id: string) => rows.filter((r) => r.org_id === id);

export const getShortlist = cache(async () => {
  const q = await db();
  const { rows } = await q.query<{ revision: number; rows: Ranked[]; note: string; actor: string; at: Date; warnings: string[] }>("select * from shortlist order by revision desc limit 1");
  return rows[0] ?? { revision: 0, rows: [] as Ranked[], note: "", actor: "", at: new Date(0), warnings: [] as string[] };
});

export const getProspects = cache(async (): Promise<Prospect[]> => {
  const q = await db(), sl = await getShortlist();
  // One connection, so these run in order; each is a small indexed read.
  const all = async <T,>(sql: string) => j<T>((await q.query(sql)).rows);
  const orgs = await all<Prospect>("select * from org order by name");
  const claims = await all<Claim>(`select c.id,c.revision,c.org_id,c.field,c.text,c.urls,c.cell,c.audience,s.title source,s.handling,to_char(s.checked_at,'YYYY-MM-DD') checked,
    (select json_build_object('excerpt',x.excerpt,'revision',x.revision,'by',x.by_name) from clearance x where x.claim_id=c.id order by x.id desc limit 1) cleared
    from claim c join source s on s.id=c.source_id where c.current order by c.id`);
  const ratings = await all<{ org_id: string; criterion: string; value: Rating }>("select org_id,criterion,value from rating where current");
  const gates = await all<Gate & { org_id: string }>("select * from gate order by id");
  const amounts = await all<Amount & { org_id: string; cell: string }>("select * from amount order by id");
  const people = await all<Person>("select * from person order by org_id,ord");
  const edges = await all<Edge>("select * from edge order by org_id,step");
  const questions = await getQuestions();
  const actions = await all<Action>("select id,org_id,text,ask,caution,owner,to_char(due,'YYYY-MM-DD') due,status from action");
  const offers = await all<Offer & { org_id: string }>("select *, event_id org_id from offer order by price,label");
  const dates = await getDates();
  return orgs.map((o) => {
    const g = by(gates, o.id), a = by(amounts, o.id), r = sl.rows.find((x) => x.orgId === o.id);
    return {
      ...o, ratings: Object.fromEntries(by(ratings, o.id).map((x) => [x.criterion, x.value])), gates: g, lane: laneFor(g), amounts: a, size: askSize(a), people: by(people, o.id), edges: by(edges, o.id),
      claims: by(claims, o.id), questions: by(questions, o.id), action: by(actions, o.id)[0] ?? null, offers: by(offers, o.id), dates: by(dates, o.id), rank: r?.rank ?? null, rankReason: r?.reason ?? "",
    };
  });
});

export const getQuestions = cache(async () => {
  const q = await db();
  return j<Question>((await q.query("select q.id,q.org_id,o.name org,q.kind,q.target,q.text,q.why,q.status,q.answer,q.answered_by,q.visibility from question q join org o on o.id=q.org_id order by q.id")).rows);
});
export const getDates = cache(async () => {
  const q = await db();
  return j<KeyDate>((await q.query("select d.id,d.org_id,o.name org,d.label,to_char(d.day,'YYYY-MM-DD') as day,d.kind from key_date d left join org o on o.id=d.org_id order by d.day")).rows);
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
    peers: await n("select count(distinct peer)::int n from peer_cell"), process: [], counterarguments: await n("select count(*)::int n from audit where kind='counterargument'"),
    exports: (await q.query<{ format: string }>("select distinct format from export where not wip")).rows.map((r) => r.format),
    attestations: (await q.query<{ requirement: string; by_name: string; link: string | null }>("select requirement,by_name,link from attestation")).rows,
  });
});

export const getCounts = cache(async () => {
  const ps = await getProspects(), course = await getCourse(), inst = ps.filter((p) => p.cohort === "institution");
  return { longlist: inst.length, shortlist: inst.filter((p) => p.rank).length, deep: inst.filter((p) => p.claims.some((c) => c.field === "funds")).length, passed: course.filter((c) => c.state === "passed").length, course: course.length };
});

export async function shortlistCheck(rows: Ranked[]) {
  const ps = await getProspects(), r = checkShortlist(rows, ps), name = (s: string) => ps.reduce((t, p) => t.startsWith(p.id + " ") ? p.name + t.slice(p.id.length) : t, s);
  return { errors: r.errors.map(name), warnings: r.warnings.map(name) };
}
