import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema";
import { blobs, Journal } from "./journal";
import { Refused } from "./refused";
import { commitImport, loadSources } from "@/import/run";

export type Db = Pick<PGlite, "query" | "exec">;
/** The copy on the web opens a saved database in memory. What people change there is kept in private storage, see journal.ts. */
const HOSTED = !!process.env.RSF_HOSTED;
/** The open portfolio copy. It can only ever open the fictional records, whatever else is set. */
export const PUBLIC = HOSTED && !!process.env.RSF_PUBLIC;
export const DATASET: "demo" | "private" = PUBLIC ? "demo" : HOSTED ? "private" : process.env.RSF_DATASET === "demo" || !fs.existsSync(path.resolve("data/private/annotations.json")) ? "demo" : "private";
export const ACTOR = process.env.RSF_ACTOR || "Researcher";
export const sourceDir = (d = DATASET) => (d === "demo" ? path.resolve("fixtures/demo") : path.resolve("data/private"));
export const exportDir = (d = DATASET) => process.env.RSF_EXPORT_DIR ?? (HOSTED ? "/tmp/exports" : path.resolve("data/exports", d));

const g = globalThis as unknown as { __rsf?: Promise<PGlite>; __log?: Journal | null };
const token = process.env.BLOB_READ_WRITE_TOKEN;
/** The live site saves. The open demo never does, and has no key to try. */
export const SAVES = HOSTED && !PUBLIC && !!token;
/** Look, do not touch: the open demo, and the live site if its storage is ever missing. */
export const LOOK = HOSTED && !SAVES;

export const dbDir = () => process.env.RSF_DB_DIR ?? path.resolve("data/db", DATASET);
async function open(from?: Blob) {
  const dir = HOSTED ? "memory://" : dbDir();
  if (HOSTED) from ??= new Blob([new Uint8Array(fs.readFileSync(path.join(process.cwd(), PUBLIC ? "hosted/demo.tar.gz" : "hosted/db.tar.gz")))]);
  if (!dir.startsWith("memory:")) fs.mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir, from ? { loadDataDir: from } : {});
  try {
    await pg.exec(SCHEMA);
    const { rows } = await pg.query<{ n: number }>("select count(*)::int n from import_run");
    if (rows[0].n === 0) await commitImport(pg, await loadSources(sourceDir()), ACTOR);
    g.__log = SAVES ? await Journal.open(pg, blobs(token!)) : !HOSTED && DATASET === "private" && token && !dir.startsWith("memory:") && !process.env.RSF_DB_DIR && !process.env.RSF_OFFLINE ? await Journal.follow(pg, blobs(token)).catch((e) => { console.error("The site could not be reached, so its latest changes are not here yet:", (e as Error).message); return null; }) : null;
    return pg;
  } catch (e) { await pg.close().catch(() => {}); throw e; }
}

/** One embedded Postgres per process. A failed open is retried on the next request. */
export async function db(): Promise<PGlite> {
  g.__rsf ??= open().catch((e) => { g.__rsf = undefined; throw e; });
  const pg = await g.__rsf; await g.__log?.fresh(); return pg;
}
/** Whether this copy has everything that was saved on the live site. */
export const following = () => !!g.__log;
/** Every change made through the app runs in here. On the live site it is kept for good before anyone is told it was saved. */
export async function keep<T>(by: string, f: () => Promise<T>): Promise<T> { await db(); return SAVES && g.__log ? g.__log.save(by, f) : f(); }
export type Saved = { seq: number; at: string; by: string; what: string; can: boolean; undone: boolean };
/** The last saves on the live site. A finished search is too big to take back, and so is an undo. */
export async function getSaves(): Promise<Saved[]> { const q = await db(); if (!(await q.query<{ t: string | null }>("select to_regclass('journal')::text t")).rows[0].t) return []; return (await q.query<Saved & { at: Date }>("select seq,at,by_name as by,what,(changes is not null and undoes is null and not exists(select 1 from journal u where u.undoes=j.seq)) as can,exists(select 1 from journal u where u.undoes=j.seq) as undone from journal j order by seq desc limit 60")).rows.map((r) => ({ ...r, at: r.at.toISOString() })); }
export async function undoSave(seq: number, by: string) { await db(); if (!SAVES || !g.__log) throw new Refused("Changes are undone on the live site.", 409); return g.__log.undo(seq, by); }

/** Swaps the database while requests wait. If the new one does not open, the old one comes back. */
export async function replaceDb(from: Blob, aside: () => Promise<void>, back: () => Promise<void>) {
  const old = db(); await old; let failed: unknown = null;
  g.__rsf = (async () => {
    await (await old).close();
    try { await aside(); } catch (e) { failed = e; return open(); }
    try { return await open(from); } catch (e) { failed = e; await back(); return open(); }
  })();
  await g.__rsf; if (failed) throw failed;
}

export async function audit(q: Db, kind: string, subject: string, summary: string, before: unknown = null, after: unknown = null, actor = ACTOR) {
  await q.query("insert into audit(actor,kind,subject,summary,before,after) values($1,$2,$3,$4,$5,$6)", [actor, kind, subject, summary, JSON.stringify(before), JSON.stringify(after)]);
}
