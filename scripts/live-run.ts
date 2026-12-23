/** One turn of a search started from the site. Runs on the site's own small machine, see src/db/live.ts. It never opens the records: what it needs comes in one file. */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
const work = process.env.RSF_WORK ?? "/vercel/work", minutes = Number(process.env.RSF_TURN_MIN ?? 38), n = Number(process.env.RSF_SEARCH), token = process.env.BLOB_READ_WRITE_TOKEN!, pre = process.env.RSF_STORE_PREFIX ?? "";
Object.assign(process.env, { RSF_DB_DIR: "memory://", RSF_NO_RUNS: "1", RSF_MEMO_DIR: `${work}/memo`, RSF_INTEL_DIR: `${work}/intel`, RSF_IRS_DIR: `${work}/irs` });
const tell = async (b: Record<string, unknown>) => { for (let i = 0; i < 5; i++) { try { const r = await fetch(`${process.env.RSF_SITE}/api/research/step`, { method: "POST", headers: { "content-type": "application/json", "x-rsf-search": process.env.RSF_SEARCH_PASS! }, body: JSON.stringify({ n, ...b }), signal: AbortSignal.timeout(280_000) }); if (r.ok || r.status === 404) return; } catch { /* tried again below */ } await new Promise((r) => setTimeout(r, 8000)); } };
(async () => {
  const { put, get } = await import("@vercel/blob"), priv = { access: "private" as const, token, addRandomSuffix: false, allowOverwrite: true }, { stageOf, STAGES } = await import("../src/domain/progress"), { research } = await import("../src/intel/run"), input = JSON.parse(fs.readFileSync(process.env.RSF_INPUT ?? "/vercel/input.json", "utf8"));
  fs.mkdirSync(`${work}/intel`, { recursive: true }); fs.mkdirSync(`${work}/irs`, { recursive: true }); const returns = `${work}/irs/filings.jsonl`, stageFile = `${work}/stage`;
  // Tax returns already read in an earlier search are public and do not change, so they are not fetched again.
  if (!fs.existsSync(returns)) { const r = await get("irs/filings.jsonl.gz", { access: "private", token }).catch(() => null); if (r?.stream) fs.writeFileSync(returns, zlib.gunzipSync(Buffer.from(await new Response(r.stream).arrayBuffer()))); }
  let stage = fs.existsSync(stageFile) ? Number(fs.readFileSync(stageFile, "utf8")) : 0, last = 0, over = false;
  const report = async () => { const r = await get(`${pre}search/state.json`, { access: "private", token, useCache: false }).catch(() => null); if (!r?.stream || over) return; const s = JSON.parse(await new Response(r.stream).text()); if (s.n !== n || s.state !== "running") process.exit(0); await put(`${pre}search/state.json`, JSON.stringify({ ...s, step: STAGES[stage], at: new Date().toISOString() }), { ...priv, contentType: "application/json" }).catch(() => {}); };
  const log = (l: string) => { console.log(l); const to = stageOf(l, stage); if (to !== stage) { stage = to; fs.writeFileSync(stageFile, String(stage)); last = Date.now(); void report(); } };
  setInterval(() => { if (Date.now() - last > 110_000) { last = Date.now(); void report(); } }, 15_000).unref();
  setTimeout(async () => { over = true; await tell({ more: true }); process.exit(0); }, minutes * 60_000).unref(); await report();
  const files = () => fs.readdirSync(`${work}/intel`).filter((f) => f.endsWith(".json")).sort(), open = (f?: string) => (f ? JSON.parse(fs.readFileSync(path.join(work, "intel", f), "utf8")) : undefined);
  let r = open(files().at(-1)); const both = { was: input.was, own: input.own as string[], partners: input.partners as string[], wants: input.wants, log };
  if (!r || (r.stage !== "done" && !r.cands.some((c: { org?: string }) => c.org))) r = await research({ ...both, resume: r, hold: true });
  if (r.stage !== "done" || !r.cands.some((c: { org?: string }) => c.org)) r = await research({ ...both, resume: r, known: input.known });
  over = true; await put(`${pre}search/run-${n}.json`, JSON.stringify(r), { ...priv, contentType: "application/json" }); await put("irs/filings.jsonl.gz", zlib.gzipSync(fs.readFileSync(returns)), { ...priv, contentType: "application/gzip" }).catch(() => {});
  await tell({ run: r.id }); process.exit(0);
})().catch(async (e) => { console.error(e); await tell({ why: /key|credit/i.test((e as Error).message) ? (e as Error).message : "Something went wrong while searching." }); process.exit(1); });
