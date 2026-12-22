import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema";
import { commitImport, loadSources } from "@/import/run";

export type Db = Pick<PGlite, "query" | "exec">;
/** A viewing copy on the web: the database is loaded from a saved file into memory and never written back. */
const HOSTED = !!process.env.RSF_HOSTED;
/** The open portfolio copy. It can only ever open the fictional records, whatever else is set. */
export const PUBLIC = HOSTED && !!process.env.RSF_PUBLIC;
export const DATASET: "demo" | "private" = PUBLIC ? "demo" : HOSTED ? "private" : process.env.RSF_DATASET === "demo" || !fs.existsSync(path.resolve("data/private/annotations.json")) ? "demo" : "private";
export const ACTOR = process.env.RSF_ACTOR || "Researcher";
export const sourceDir = (d = DATASET) => (d === "demo" ? path.resolve("fixtures/demo") : path.resolve("data/private"));
export const exportDir = (d = DATASET) => process.env.RSF_EXPORT_DIR ?? (HOSTED ? "/tmp/exports" : path.resolve("data/exports", d));

const g = globalThis as unknown as { __rsf?: Promise<PGlite> };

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
    return pg;
  } catch (e) { await pg.close().catch(() => {}); throw e; }
}

/** One embedded Postgres per process. A failed open is retried on the next request. */
export function db(): Promise<PGlite> {
  g.__rsf ??= open().catch((e) => { g.__rsf = undefined; throw e; });
  return g.__rsf;
}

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
