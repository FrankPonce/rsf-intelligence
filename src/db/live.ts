/** Searches started from the site. The site cannot run for an hour, so a small private machine does the work in turns of under 45 minutes and picks up where it stopped. */
import crypto from "node:crypto";
import { linesOf } from "@/domain/rsf";
import { mayStart, nextDay, silent, type Search } from "@/domain/progress";
import type { Run } from "@/intel/run";
import { getAbout } from "./about";
import { audit, db, keep, SAVES } from "./client";
import { need, Refused } from "./mutations";
import { PRE } from "./journal";
import { onFile } from "./onfile";
import { accept, latestRun, RESEARCH } from "./runs";
import { day } from "@/domain/format";

const token = () => process.env.BLOB_READ_WRITE_TOKEN!, REPO = "https://github.com/FrankPonce/rsf-intelligence.git", TURN = 44 * 60_000;
export const canSearch = () => SAVES && !!process.env.RSF_AI_KEY;
export const passFor = (n: number) => crypto.createHmac("sha256", process.env.RSF_PASSCODE ?? crypto.randomUUID()).update(`search-${n}`).digest("hex");
const sdk = () => import("@vercel/blob"), box = async () => (await import("@vercel/sandbox")).Sandbox, name = (n: number) => `${PRE.replace(/\W/g, "")}rsf-search-${n}`;
async function readBlob<T>(p: string): Promise<T | null> { const r = await (await sdk()).get(p, { access: "private", token: token(), useCache: false }); return r && r.statusCode === 200 && r.stream ? ((await new Response(r.stream).json()) as T) : null; }
const write = async (s: Search) => { await (await sdk()).put(`${PRE}search/state.json`, JSON.stringify(s), { access: "private", token: token(), addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" }); return s; };
export const getSearch = async (): Promise<Search | null> => (process.env.BLOB_READ_WRITE_TOKEN && !process.env.RSF_PUBLIC ? readBlob<Search>(`${PRE}search/state.json`).catch(() => null) : null);

/** One turn. Everything the last turn read or asked is still on the machine's disk, so nothing is paid for twice. */
async function turn(n: number, site: string) {
  const s = await (await box()).get({ name: name(n) });
  await s.runCommand({ cmd: "bash", args: ["-c", "cd /vercel/app && npx tsx scripts/live-run.ts > /vercel/run.log 2>&1"], detached: true, env: { RSF_AI_KEY: process.env.RSF_AI_KEY!, ...(process.env.RSF_AI_URL ? { RSF_AI_URL: process.env.RSF_AI_URL } : {}), BLOB_READ_WRITE_TOKEN: token(), RSF_SEARCH: String(n), RSF_SEARCH_PASS: passFor(n), RSF_SITE: site, RSF_STORE_PREFIX: PRE } });
}
export async function startSearch(b: { by?: string }, site: string): Promise<{ summary: string }> {
  if (!SAVES) throw new Refused("Searches start on the live site.", 409); if (!process.env.RSF_AI_KEY) throw new Refused("Searches are not switched on yet. The site needs its AI key first.", 503);
  const by = need(b.by, "Your name"), old = await getSearch(), now = new Date().toISOString();
  if (!mayStart(old, now)) throw new Refused(old!.state === "running" ? "A search is already running." : `The last search is recent. The next one can start on ${day(nextDay(old)!)}.`, 409);
  const n = (old?.n ?? 0) + 1, about = await getAbout(), input = { known: await onFile(), own: linesOf(about, now.slice(0, 10)), partners: about.partners, wants: { needs: about.needs, limits: about.limits, problems: about.problems, offers: about.offers }, was: (await latestRun())?.data };
  // Storage gives each number out once, so two presses cannot start two searches.
  try { await (await sdk()).put(`${PRE}search/started-${n}.json`, JSON.stringify({ by, now }), { access: "private", token: token(), addRandomSuffix: false, contentType: "application/json" }); } catch { throw new Refused("A search is already starting.", 409); }
  const s: Search = { n, by, started: now, state: "running", step: "Getting ready", at: now, slices: 1 }; await write(s);
  try {
    const m = await (await box()).create({ name: name(n), persistent: true, timeout: TURN, runtime: "node24", resources: { vcpus: 2 } } as never);
    await m.writeFiles([{ path: "/vercel/input.json", content: Buffer.from(JSON.stringify(input)) }]);
    const made = await m.runCommand("bash", ["-c", `git clone -q --depth 1 ${REPO} /vercel/app && cd /vercel/app && npm ci --no-audit --no-fund --silent`]); if (made.exitCode) throw new Error((await made.stderr()).slice(-300));
    await turn(n, site);
  } catch (e) { console.error("search", e); await write({ ...s, state: "failed", why: "The search machine did not start.", at: new Date().toISOString() }); throw new Refused("The search could not start. Try again in a few minutes.", 502); }
  return { summary: "Started. It takes an hour or two, and you can close this page." };
}
/** The machine asks for its next turn, or says it is finished. */
export async function stepSearch(b: { n?: number; more?: boolean; run?: string; why?: string }, site: string) {
  const s = await getSearch(), n = Number(b.n); if (!s || s.n !== n || s.state !== "running") throw new Refused("No such search.", 404); const now = new Date().toISOString();
  if (b.more) { if (s.slices >= 8) { await end(n); return write({ ...s, state: "failed", why: "It took far too long.", at: now }); } await write({ ...s, slices: s.slices + 1, at: now }); const m = await (await box()).get({ name: name(n) }); await m.stop().catch(() => {}); await turn(n, site); return { ok: true }; }
  if (b.why) { await end(n); return write({ ...s, state: "failed", why: String(b.why).slice(0, 200), at: now, ended: now }); }
  const run = await readBlob<Run>(`${PRE}search/run-${n}.json`); if (!run || run.stage !== "done") throw new Refused("The result could not be read.", 502);
  const found = run.opps?.filter((o) => o.verdict !== "drop").length ?? 0;
  await keep(RESEARCH, async () => { await accept([run]); await audit(await db(), "research", `search-${n}`, `Added what the search found: ${found} ideas. Started by ${s.by}`, null, null, RESEARCH); }); await write({ ...s, state: "done", at: now, ended: now, run: run.id, found }); await end(n); return { ok: true };
}
const end = async (n: number) => { try { await (await (await box()).get({ name: name(n) })).delete(); } catch (e) { console.error("search machine", (e as Error).message); } };
/** Looks at how it is going. If the machine went quiet, it gets another turn. */
export async function checkSearch(site: string): Promise<Search | null> { const s = await getSearch(), now = new Date().toISOString(); if (canSearch() && silent(s, now)) await stepSearch({ n: s!.n, more: true }, site).catch((e) => console.error("search", (e as Error).message)); return s; }
