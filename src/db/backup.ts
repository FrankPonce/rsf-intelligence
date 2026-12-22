import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { PGlite } from "@electric-sql/pglite";
import { audit, DATASET, db, dbDir, exportDir, replaceDb, sourceDir } from "./client";
import { need, Refused, tx } from "./mutations";
import { fileDir } from "./sources";
import { settled } from "@/research/engine";

export const backupDir = () => process.env.RSF_BACKUP_DIR ?? path.resolve("data/backups", DATASET);
const NAME = /^rsf-(?:backup|before-restore)-[\w-]+\.zip$/, sha = (b: Buffer) => crypto.createHash("sha256").update(b).digest("hex");
type Manifest = { app: "rsf-intelligence"; version: 1; dataset: string; at: string; by: string; counts: Record<string, number>; files: Record<string, string> };
/** Restoring only ever writes into these three folders. */
const ROOTS = (): Record<string, string> => ({ sources: sourceDir(), files: fileDir(), exports: exportDir(), photos: path.resolve("public/photos") });
const COUNTED = ["org", "claim", "person", "photo", "award", "interaction", "shortlist", "draft", "writing", "export", "audit", "doc", "finding", "candidate", "merge"];
const counts = async (q: Pick<PGlite, "query">) => { const out: Record<string, number> = {}; for (const t of COUNTED) out[t] = (await q.query<{ n: number }>(`select count(*)::int n from ${t}`)).rows[0].n; return out; };
async function walk(dir: string, base = dir): Promise<string[]> { const out: string[] = []; for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) { const p = path.join(dir, e.name); if (e.isDirectory()) out.push(...await walk(p, base)); else if (e.isFile()) out.push(path.relative(base, p).replaceAll("\\", "/")); } return out; }

/** One zip with the database, sources, imported files, exports and photos. It is opened and counted before it is called a backup. */
export async function makeBackup(by: string, kind: "backup" | "before-restore" = "backup") {
  const who = need(by, "Your name"), pg = await db(), zip = new JSZip(), files: Record<string, string> = {}, n = await counts(pg);
  const put = (p: string, b: Buffer) => { files[p] = sha(b); zip.file(p, b); };
  put("database.tar.gz", Buffer.from(await (await pg.dumpDataDir("gzip")).arrayBuffer()));
  for (const [k, dir] of Object.entries(ROOTS())) for (const f of await walk(dir)) put(`${k}/${f}`, await fs.readFile(path.join(dir, f)));
  const m: Manifest = { app: "rsf-intelligence", version: 1, dataset: DATASET, at: new Date().toISOString(), by: who, counts: n, files }; zip.file("manifest.json", JSON.stringify(m, null, 1));
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "STORE" }), name = `rsf-${kind}-${m.at.slice(0, 19).replace(/[:T]/g, "-")}.zip`;
  await open(buf);
  await fs.mkdir(backupDir(), { recursive: true }); const tmp = path.join(backupDir(), `${name}.part`); await fs.writeFile(tmp, buf); await fs.rename(tmp, path.join(backupDir(), name));
  await tx((q) => audit(q, "backup", "backup", `Saved and tested ${name}`, null, null, who));
  return { name, summary: `Saved ${name}. It was opened and checked: ${n.org} organizations, ${n.claim} facts, ${Object.keys(files).length - 1} files.` };
}
/** Checks every file against its fingerprint and starts the saved database in memory, so a bad backup is found today and not when it is needed. */
async function open(buf: Buffer) {
  let zip: JSZip; try { zip = await JSZip.loadAsync(buf); } catch { throw new Refused("This is not a backup file.", 422); }
  const raw = await zip.file("manifest.json")?.async("string"); let m: Manifest; try { m = JSON.parse(raw ?? ""); } catch { throw new Refused("This is not a backup from this app.", 422); }
  if (m.app !== "rsf-intelligence" || m.version !== 1) throw new Refused("This is not a backup from this app.", 422);
  const files = new Map<string, Buffer>();
  for (const [p, h] of Object.entries(m.files)) { const b = await zip.file(p)?.async("nodebuffer"); if (!b || sha(b) !== h) throw new Refused(`The backup is damaged: ${p} does not match.`, 422); files.set(p, b); }
  const pg = new PGlite("memory://", { loadDataDir: new Blob([new Uint8Array(files.get("database.tar.gz")!)]) });
  try { await pg.waitReady; const n = await counts(pg); for (const [t, x] of Object.entries(m.counts)) if (n[t] !== x) throw new Refused(`The backup is damaged: ${t} has ${n[t]} rows, not ${x}.`, 422); } catch (e) { if (e instanceof Refused) throw e; throw new Refused("The saved database does not open.", 422); } finally { await pg.close().catch(() => {}); }
  return { m, files };
}

export async function listBackups() {
  const out: { name: string; mb: number; day: string }[] = [];
  for (const f of await fs.readdir(backupDir()).catch(() => [] as string[])) if (NAME.test(f)) { const s = await fs.stat(path.join(backupDir(), f)); out.push({ name: f, mb: Math.max(0.1, Math.round(s.size / 104857.6) / 10), day: new Date(s.mtimeMs).toLocaleDateString("en-CA") }); }
  return out.sort((a, b) => b.name.slice(-23).localeCompare(a.name.slice(-23)));
}
export const readBackup = (name: string) => { if (!NAME.test(name)) throw new Refused("Not found.", 404); return fs.readFile(path.join(backupDir(), name)).catch(() => { throw new Refused("Not found.", 404); }); };
export async function checkBackup(name: string) { const { m } = await open(await readBackup(name)); return { summary: `Good. ${m.counts.org} organizations, ${m.counts.claim} facts and ${Object.keys(m.files).length - 1} files, saved ${m.at.slice(0, 10)} by ${m.by}.` }; }

/** Saves today's state first and sets the old database aside, so a restore can itself be undone. */
export async function restoreBackup(name: string, b: { by?: string; confirm?: string }) {
  const who = need(b.by, "Your name"); if (b.confirm !== "RESTORE") throw new Refused("Type RESTORE to confirm.");
  const { m, files } = await open(await readBackup(name)); if (m.dataset !== DATASET) throw new Refused(`This backup is from the ${m.dataset} data, and the app is using ${DATASET}.`, 409);
  if ((await (await db()).query("select 1 from job where state in('queued','running')")).rows.length) throw new Refused("Research is running. Stop it first.", 409);
  await settled();
  const safety = await makeBackup(who, "before-restore"), dir = dbDir(), aside = `${dir}-before-${Date.now()}`, mem = dir.startsWith("memory:");
  try {
    await replaceDb(new Blob([new Uint8Array(files.get("database.tar.gz")!)]), async () => { if (!mem) await fs.rename(dir, aside); }, async () => { if (!mem) { await fs.rm(dir, { recursive: true, force: true }); await fs.rename(aside, dir); } });
  } catch (e) { console.error(e); throw new Refused("The restore did not work, so your data was put back as it was.", 500); }
  const roots = ROOTS();
  for (const [p, body] of files) { const [k, ...rest] = p.split("/"), root = roots[k]; if (!root) continue; const to = path.resolve(root, ...rest); if (!to.startsWith(path.resolve(root) + path.sep)) continue; await fs.mkdir(path.dirname(to), { recursive: true }); await fs.writeFile(to, body); }
  await tx((q) => audit(q, "backup", "backup", `Restored ${name}. The state before it is in ${safety.name}`, null, null, who));
  return { summary: `Restored to ${m.at.slice(0, 10)}. What you had a moment ago is saved as ${safety.name}.` };
}
