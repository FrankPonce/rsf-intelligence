import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema";
import { commitImport, loadSources } from "@/import/run";

export type Db = Pick<PGlite, "query" | "exec">;
export const DATASET: "demo" | "private" = process.env.RSF_DATASET === "demo" || !fs.existsSync(path.resolve("data/private/annotations.json")) ? "demo" : "private";
export const ACTOR = process.env.RSF_ACTOR || "Researcher";
export const sourceDir = (d = DATASET) => (d === "demo" ? path.resolve("fixtures/demo") : path.resolve("data/private"));
export const exportDir = (d = DATASET) => process.env.RSF_EXPORT_DIR ?? path.resolve("data/exports", d);

const g = globalThis as unknown as { __rsf?: Promise<PGlite> };

async function open() {
  const dir = process.env.RSF_DB_DIR ?? path.resolve("data/db", DATASET);
  if (!dir.startsWith("memory:")) fs.mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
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

export async function audit(q: Db, kind: string, subject: string, summary: string, before: unknown = null, after: unknown = null, actor = ACTOR) {
  await q.query("insert into audit(actor,kind,subject,summary,before,after) values($1,$2,$3,$4,$5,$6)", [actor, kind, subject, summary, JSON.stringify(before), JSON.stringify(after)]);
}
