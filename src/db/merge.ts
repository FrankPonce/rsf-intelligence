import { audit, type Db } from "./client";
import { need, Refused, tx } from "./mutations";
import type { In } from "./records";

/** Everything that belongs to an organization and can sit under another one. Ratings and drafts stay behind on the hidden record. */
const TABLES = [["claim", "id"], ["gate", "id"], ["amount", "id"], ["person", "id"], ["edge", "id"], ["key_date", "id"], ["question", "id"], ["finding", "id"], ["concept", "id"], ["interaction", "id"], ["award", "id"], ["photo", "person_id"], ["candidate", "id"]] as const;
type Moved = Record<string, string[]>;

async function move(q: Db, from: string, to: string, had: Moved = {}) {
  const out: Moved = {};
  for (const [t, k] of TABLES) {
    const { rows } = await q.query<{ id: string }>(`update ${t} set org_id=$2 where org_id=$1 returning ${k}::text id`, [from, to]);
    const ids = [...new Set([...(had[t] ?? []), ...rows.map((r) => r.id)])]; if (ids.length) out[t] = ids;
  }
  // The kept record's own next step wins. An empty one takes over the other's, so nothing planned gets lost.
  const has = (await q.query("select 1 from action where org_id=$1", [to])).rows.length, a = has ? [] : (await q.query<{ id: string }>("update action set org_id=$2 where org_id=$1 returning id", [from, to])).rows;
  const ids = [...new Set([...(had.action ?? []), ...a.map((r) => r.id)])]; if (ids.length) out.action = ids;
  return out;
}

export async function mergeOrgs(b: In) {
  const from = need(b.from, "The duplicate"), to = need(b.to, "The record to keep"), who = need(b.by, "Your name"), reason = need(b.reason, "How you know they are the same");
  if (from === to) throw new Refused("Choose two different records.");
  return tx(async (q) => {
    const get = async (id: string) => { const o = (await q.query<{ id: string; name: string; cohort: string; merged_into: string | null }>("select id,name,cohort,merged_into from org where id=$1 for update", [id])).rows[0]; if (!o) throw new Refused("That organization does not exist.", 404); if (o.merged_into) throw new Refused(`${o.name} was already merged. Undo that first.`, 409); if (o.cohort === "event") throw new Refused("Events cannot be merged."); return o; };
    const f = await get(from), t = await get(to);
    if ((f.cohort === "individual") !== (t.cohort === "individual")) throw new Refused("A person and an organization cannot be the same record.");
    if ((await q.query("select 1 from org where merged_into=$1", [from])).rows.length) throw new Refused(`${f.name} already holds a merged record. Keep ${f.name} and merge ${t.name} into it instead.`, 409);
    const rows = (await q.query<{ rows: { orgId: string }[] }>("select rows from shortlist order by revision desc limit 1")).rows[0]?.rows ?? [];
    if (rows.some((r) => r.orgId === from)) throw new Refused(`${f.name} is on the shortlist, so keep that one and merge the other into it.`, 409);
    if ((await q.query("select 1 from action where org_id=$1 and status='suppressed'", [from])).rows.length) {
      const stop = (await q.query("update action set status='suppressed', text=$2, ask='', caution='Carried over from a merged record that asked for no contact.', updated_at=now() where org_id=$1 returning id", [to, `Do not contact ${t.name}`])).rows.length;
      if (!stop) await q.query("insert into action(id,org_id,text,caution,status) values($1,$2,$3,'Carried over from a merged record that asked for no contact.','suppressed')", [`${to}/next`, to, `Do not contact ${t.name}`]);
    }
    const moved = await move(q, from, to);
    await q.query("update org set merged_into=$2 where id=$1", [from, to]);
    await q.query("insert into merge(from_id,to_id,moved,reason,by_name) values($1,$2,$3,$4,$5)", [from, to, JSON.stringify(moved), reason, who]);
    await audit(q, "merge", to, `Merged ${f.name} into ${t.name}. ${reason}`, null, moved, who);
    return { summary: `${f.name} is now part of ${t.name}` };
  });
}

export async function undoMerge(id: number, b: In) {
  const who = need(b.by, "Your name");
  return tx(async (q) => {
    const m = (await q.query<{ from_id: string; to_id: string; moved: Moved }>("select * from merge where id=$1 and undone_at is null for update", [id])).rows[0];
    if (!m) throw new Refused("That merge was already undone.", 409);
    for (const [t, k] of [...TABLES, ["action", "id"] as const]) if (m.moved[t]?.length) await q.query(`update ${t} set org_id=$1 where org_id=$2 and ${k}::text = any($3::text[])`, [m.from_id, m.to_id, m.moved[t]]);
    await q.query("update org set merged_into=null where id=$1", [m.from_id]);
    await q.query("update merge set undone_at=now() where id=$1", [id]);
    const n = (await q.query<{ id: string; name: string }>("select id,name from org where id = any($1::text[])", [[m.from_id, m.to_id]])).rows, name = (x: string) => n.find((o) => o.id === x)?.name;
    await audit(q, "merge", m.to_id, `Separated ${name(m.from_id)} from ${name(m.to_id)} again`, null, null, who);
    return { summary: `${name(m.from_id)} is its own record again. Anything added since the merge stayed with ${name(m.to_id)}.` };
  });
}

/** A workbook import rebuilds its rows under the original names, so merges are applied once more afterwards. */
export async function reapplyMerges(q: Db) {
  for (const m of (await q.query<{ id: number; from_id: string; to_id: string; moved: Moved }>("select id,from_id,to_id,moved from merge where undone_at is null order by id")).rows)
    await q.query("update merge set moved=$2 where id=$1", [m.id, JSON.stringify(await move(q, m.from_id, m.to_id, m.moved))]);
}
