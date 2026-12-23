/**
 * Keeps every copy of the app on the same records. Each save becomes one small numbered file in private storage, holding the rows as they were and as they are now.
 * A copy that is behind reads the files it has not seen. Storage refuses a number that is already taken, so two people saving at once can never erase each other.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { Refused } from "./refused";

type Row = Record<string, unknown>;
export type Change = { tbl: string; was: Row | null; now: Row | null };
export type Entry = { seq: number; at: string; by: string; what: string; undoes?: number; changes: Change[] };
/** Where the files live. Tests use a plain map. */
export type Store = { read(seq: number): Promise<Entry | null>; write(e: Entry): Promise<boolean>; last(): Promise<number> };
type Q = Pick<PGlite | Transaction, "query" | "exec">;

export const JOURNAL = /* sql */ `
create table if not exists journal(seq int primary key, at timestamptz not null, by_name text not null, what text not null, undoes int, changes jsonb);
create table if not exists change(id serial primary key, tbl text not null, was jsonb, now jsonb);
create or replace function note_change() returns trigger language plpgsql as $$ begin
  if tg_op='UPDATE' and to_jsonb(old)=to_jsonb(new) then return null; end if;
  insert into change(tbl,was,now) values(tg_table_name, case when tg_op<>'INSERT' then to_jsonb(old) end, case when tg_op<>'DELETE' then to_jsonb(new) end); return null; end $$;
do $$ declare t text; begin for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname not in('journal','change') loop
  execute format('drop trigger if exists note_change on %I',t); execute format('create trigger note_change after insert or update or delete on %I for each row execute function note_change()',t); end loop; end $$;`;

const id = (s: string) => `"${s.replace(/"/g, '""')}"`;
type Shape = { cols: Set<string>; key: string[]; serial: string | null };
async function shapes(q: Q): Promise<Map<string, Shape>> {
  const m = new Map<string, Shape>(), at = (t: string) => { if (!m.has(t)) m.set(t, { cols: new Set(), key: [], serial: null }); return m.get(t)!; };
  for (const r of (await q.query<{ t: string; c: string; d: string | null }>("select table_name t,column_name c,column_default d from information_schema.columns where table_schema='public'")).rows) { at(r.t).cols.add(r.c); if (r.d?.startsWith("nextval")) at(r.t).serial = r.c; }
  for (const r of (await q.query<{ t: string; c: string }>("select c.relname t,a.attname c from pg_index i join pg_class c on c.oid=i.indrelid join pg_attribute a on a.attrelid=c.oid and a.attnum=any(i.indkey) where i.indisprimary order by a.attnum")).rows) m.get(r.t)?.key.push(r.c);
  return m;
}
const where = (s: Shape, tbl: string) => s.key.map((k) => `t.${id(k)}=r.${id(k)}`).join(" and ") || `false /* ${tbl} */`;
const rowNow = async (q: Q, s: Shape, tbl: string, r: Row) => (await q.query<{ j: Row }>(`select to_jsonb(t) j from ${id(tbl)} t, jsonb_populate_record(null::${id(tbl)},$1::jsonb) r where ${where(s, tbl)}`, [JSON.stringify(r)])).rows[0]?.j ?? null;
async function put(q: Q, s: Shape, tbl: string, r: Row) {
  const cols = Object.keys(r).filter((c) => s.cols.has(c)), rest = cols.filter((c) => !s.key.includes(c));
  await q.query(`insert into ${id(tbl)}(${cols.map(id).join(",")}) select ${cols.map((c) => "r." + id(c)).join(",")} from jsonb_populate_record(null::${id(tbl)},$1::jsonb) r on conflict(${s.key.map(id).join(",")}) do ${rest.length ? `update set ${rest.map((c) => `${id(c)}=excluded.${id(c)}`).join(",")}` : "nothing"}`, [JSON.stringify(r)]);
}
const drop = (q: Q, s: Shape, tbl: string, r: Row) => q.query(`delete from ${id(tbl)} t using jsonb_populate_record(null::${id(tbl)},$1::jsonb) r where ${where(s, tbl)}`, [JSON.stringify(r)]);
const stable = (v: unknown): string => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${k}:${stable((v as Row)[k])}`).join()}}` : JSON.stringify(v) ?? "null");
const same = (a: Row | null, b: Row | null) => stable(a) === stable(b);
/** Copies rows in without waking the triggers or the order that foreign keys expect. */
const quietly = <T,>(pg: PGlite, f: (q: Transaction) => Promise<T>) => pg.transaction(async (q) => { await q.exec("set local session_replication_role='replica'"); return f(q); }) as Promise<T>;
async function lift(q: Q, m: Map<string, Shape>, tables: Set<string>) { for (const t of tables) { const c = m.get(t)?.serial; if (c) await q.query(`select setval(pg_get_serial_sequence($1,$2),greatest((select coalesce(max(${id(c)}),1) from ${id(t)}),1))`, [t, c]); } }
/** History lines only ever get added. When two copies wrote one at the same time, the later one takes the next number. */
const LINES = new Set(["audit"]);

/** Someone else's save, copied in. */
async function apply(pg: PGlite, e: Entry) {
  await quietly(pg, async (q) => {
    const m = await shapes(q), touched = new Set<string>();
    for (const c of e.changes) { const s = m.get(c.tbl); if (!s) continue; touched.add(c.tbl);
      if (!c.now) await drop(q, s, c.tbl, c.was!); else if (LINES.has(c.tbl) && s.serial && !c.was) { const old = await rowNow(q, s, c.tbl, c.now); if (old && !same(old, c.now)) { await lift(q, m, new Set([c.tbl])); const { [s.serial]: _, ...line } = old; const { rows: [n] } = await q.query<{ n: number }>(`select nextval(pg_get_serial_sequence($1,$2))::int n`, [c.tbl, s.serial]); await put(q, s, c.tbl, { ...line, [s.serial]: n.n }); } await put(q, s, c.tbl, c.now); }
      else await put(q, s, c.tbl, c.now); }
    await lift(q, m, touched); await note(q, e);
  });
}
const note = (q: Q, e: Entry) => { const body = JSON.stringify(e.changes); return q.query("insert into journal(seq,at,by_name,what,undoes,changes) values($1,$2,$3,$4,$5,$6) on conflict(seq) do update set at=excluded.at,by_name=excluded.by_name,what=excluded.what,undoes=excluded.undoes,changes=excluded.changes", [e.seq, e.at, e.by, e.what, e.undoes ?? null, body.length < 400_000 ? body : null]); };
/** Takes this copy's unsent rows back out. */
async function retract(pg: PGlite, changes: Change[]) { await quietly(pg, async (q) => { const m = await shapes(q); for (const c of [...changes].reverse()) { const s = m.get(c.tbl); if (!s) continue; if (c.was) await put(q, s, c.tbl, c.was); else await drop(q, s, c.tbl, c.now!); } await q.exec("delete from change"); }); }
const seqOf = async (q: Q) => (await q.query<{ n: number }>("select coalesce(max(seq),0)::int n from journal")).rows[0].n;

export class Journal {
  private line: Promise<unknown> = Promise.resolve(); private looked = 0; private saving = 0; private inside = new AsyncLocalStorage<boolean>();
  constructor(private pg: PGlite, private store: Store, private every = 700) {}
  static async open(pg: PGlite, store: Store) { await pg.exec(JOURNAL); await pg.exec("delete from change"); const j = new Journal(pg, store); await j.catchUp(); return j; }
  /** For the copy on a desk: it takes in what was saved on the site, and what is done here goes out with the next publish. */
  static async follow(pg: PGlite, store: Store) { const j = await Journal.open(pg, store); await pg.exec("do $$ declare t text; begin for t in select tgrelid::regclass::text from pg_trigger where tgname='note_change' loop execute 'drop trigger note_change on '||t; end loop; end $$"); j.every = 30_000; return j; }
  private one<T>(f: () => Promise<T>): Promise<T> { const r = this.line.then(() => this.inside.run(true, f)); this.line = r.catch(() => {}); return r; }
  private async pull(from?: number) { let n = from ?? (await seqOf(this.pg)); for (;;) { const e = await this.store.read(n + 1); if (!e) break; await apply(this.pg, e); n++; } this.looked = Date.now(); return n; }
  /** On opening there may be many to read, so they come together. */
  private catchUp() { return this.one(async () => { const at = await seqOf(this.pg), last = await this.store.last(); for (let n = at + 1; n <= last; n += 12) for (const e of await Promise.all(Array.from({ length: Math.min(12, last - n + 1) }, (_, i) => this.store.read(n + i)))) { if (!e) throw new Error("A saved change could not be read."); await apply(this.pg, e); } this.looked = Date.now(); }); }
  /** Before anything is shown. Pages that load together share one look, and none waits for a save that is still being written. If storage does not answer, the page shows what is already here. */
  async fresh() { if (this.inside.getStore() || this.saving || Date.now() - this.looked < this.every) return; await this.one(async () => { if (Date.now() - this.looked >= this.every) await this.pull().catch((e) => { this.looked = Date.now(); console.error("history", (e as Error).message); }); }); }
  /** Runs one save and sends it. If it cannot be sent, it did not happen here either, so nobody is told something was saved when it was not. */
  save<T>(by: string, f: () => Promise<T>, undoes?: number): Promise<T> {
    this.saving++; return this.one(async () => {
      let n = await this.pull(), out: T; try { out = await f(); } catch (e) { await retract(this.pg, await this.unsent()).catch(() => {}); throw e; }
      let changes = await this.unsent(); if (!changes.length) return out;
      const line = changes.findLast((c) => c.tbl === "audit")?.now as { summary?: string; actor?: string } | undefined;
      for (let i = 0; i < 5; i++) {
        const e: Entry = { seq: n + 1, at: new Date().toISOString(), by: by || line?.actor || "Someone", what: line?.summary ?? "Saved a change", ...(undoes ? { undoes } : {}), changes };
        let sent: boolean; try { sent = await this.store.write(e); } catch { await retract(this.pg, changes); throw new Refused("It could not be saved just now. Try again in a minute.", 503); }
        if (sent) { await this.pg.transaction(async (q) => { await note(q, e); await q.exec("delete from change"); }); this.looked = Date.now(); return out; }
        // Somebody saved first. Step back, take theirs in, then put ours on top if they touched different rows.
        await retract(this.pg, changes); const before = n; n = await this.pull(n); changes = await this.again(changes, before);
      }
      await retract(this.pg, changes); throw new Refused("Several people are saving at once. Try again in a moment.", 409);
    }).finally(() => { this.saving--; });
  }
  private async unsent(): Promise<Change[]> { return (await this.pg.query<Change>("select tbl,was,now from change order by id")).rows; }
  private async again(changes: Change[], since: number): Promise<Change[]> {
    const clash = () => { throw new Refused("Someone else changed this at the same moment. Look at it again, then save.", 409); };
    await this.pg.transaction(async (q) => {
      const m = await shapes(q), made = new Set<string>();
      for (const c of changes) { const s = m.get(c.tbl)!, r = (c.now ?? c.was)!, k = `${c.tbl}|${s.key.map((x) => r[x]).join("|")}`;
        if (LINES.has(c.tbl) && s.serial && !c.was) { const { [s.serial]: _, ...line } = c.now!; const { rows: [x] } = await q.query<{ n: number }>("select nextval(pg_get_serial_sequence($1,$2))::int n", [c.tbl, s.serial]); await put(q, s, c.tbl, { ...line, [s.serial]: x.n }); continue; }
        if (!made.has(k) && !same(await rowNow(q, s, c.tbl, r), c.was)) clash(); made.add(k); if (c.now) await put(q, s, c.tbl, c.now); else await drop(q, s, c.tbl, c.was!); }
      void since;
    });
    return this.unsent();
  }
  /** Puts the rows of one save back the way they were, as a new save. Only if nobody has changed them since. */
  undo(seq: number, by: string) {
    return this.save(by, async () => {
      const { rows: [e] } = await this.pg.query<{ what: string; changes: Change[] | null }>("select what,changes from journal where seq=$1", [seq]); if (!e?.changes) throw new Refused("That change cannot be undone.", 404); if ((await this.pg.query("select 1 from journal where undoes=$1", [seq])).rows.length) throw new Refused("That change was already undone.", 409);
      await this.pg.transaction(async (q) => {
        const m = await shapes(q), mine = e.changes!.filter((c) => !LINES.has(c.tbl) && m.has(c.tbl)), last = new Map<string, Change>(), key = (c: Change) => `${c.tbl}|${m.get(c.tbl)!.key.map((k) => (c.now ?? c.was)![k]).join("|")}`; for (const c of mine) last.set(key(c), c);
        for (const c of last.values()) if (!same(await rowNow(q, m.get(c.tbl)!, c.tbl, (c.now ?? c.was)!), c.now)) throw new Refused("Someone changed this again afterwards. Undo the newer change first.", 409);
        for (const c of [...mine].reverse()) if (c.was) await put(q, m.get(c.tbl)!, c.tbl, c.was); else await drop(q, m.get(c.tbl)!, c.tbl, c.now!);
        await q.query("insert into audit(actor,kind,subject,summary) values($1,'undo',$2,$3)", [by, String(seq), `Undid: ${e.what}`]);
      });
      return { summary: "Put back the way it was." };
    }, seq);
  }
}
/** A trial copy keeps its files apart from the real ones. */
export const PRE = process.env.RSF_STORE_PREFIX ?? "";
/** The private storage that belongs to the live site. */
export function blobs(token: string): Store {
  const at = (n: number) => `${PRE}log/${String(n).padStart(7, "0")}.json`, sdk = () => import("@vercel/blob");
  return {
    async read(n) { const r = await (await sdk()).get(at(n), { access: "private", token, useCache: false }); return r && r.statusCode === 200 && r.stream ? ((await new Response(r.stream).json()) as Entry) : null; },
    async write(e) { try { await (await sdk()).put(at(e.seq), JSON.stringify(e), { access: "private", token, addRandomSuffix: false, contentType: "application/json" }); return true; } catch (x) { if (/already exists/i.test((x as Error).message)) return false; throw x; } },
    async last() { let cursor: string | undefined, top = 0; do { const r = await (await sdk()).list({ prefix: `${PRE}log/`, token, cursor, limit: 1000 }); for (const b of r.blobs) top = Math.max(top, Number(b.pathname.match(/(\d+)\.json$/)?.[1] ?? 0)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor); return top; },
  };
}
