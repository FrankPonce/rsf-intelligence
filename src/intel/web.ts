/** Finds pages with a real web search (Keenable) instead of asking a model to remember addresses. It works without a key. What it finds is only a place to look: every page is still opened, read and checked by this app. */
import { domainOf } from "@/domain/research";
import { memo } from "./memo";
export type Hit = { title: string; url: string; snippet: string; day: string };
type Raw = Record<string, unknown>;
/** Without a key everyone on one address shares a thousand requests an hour, so a run stops well short of that, and it never sends more than six a second. */
const MOST = 850, WIDE = 5, GAP = 170; let used = 0, busy = 0, shut = false, next = 0; const queue: (() => void)[] = [];
const slot = async <T,>(f: () => Promise<T>): Promise<T> => { if (busy >= WIDE) await new Promise<void>((r) => queue.push(r)); busy++; try { return await f(); } finally { busy--; queue.shift()?.(); } };
async function ask(what: "search" | "fetch", body: Raw, tries = 0): Promise<Raw> {
  const at = Math.max(Date.now(), next); next = at + GAP; if (at > Date.now()) await new Promise((r) => setTimeout(r, at - Date.now()));
  const key = process.env.RSF_WEB_KEY, r = await fetch(`https://api.keenable.ai/v1/${what}${key ? "" : "/public"}`, { method: "POST", signal: AbortSignal.timeout(20_000), headers: { "content-type": "application/json", "x-keenable-title": "grant-research", ...(key ? { "x-api-key": key } : {}) }, body: JSON.stringify(body) });
  const wait = Number(r.headers.get("retry-after")) || 99; if (r.status === 429 && wait < 30 && tries < 3) { await r.arrayBuffer(); await new Promise((ok) => setTimeout(ok, wait * 1000 + 300)); return ask(what, body, tries + 1); }
  if (r.status === 429 || r.status === 402) shut = true; if (!r.ok) throw new Error(`web search answered ${r.status}`); return (await r.json()) as Raw;
}
const rows = (v: unknown) => (Array.isArray(v) ? (v as Raw[]) : []), str = (v: unknown, n = 400) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
export const searches = () => ({ used, shut });
/** Never throws. A search that fails leaves the older ways of looking, which still run. */
export async function web(query: string, o: { site?: string; since?: string; n?: number } = {}): Promise<Hit[]> {
  if (process.env.RSF_NO_WEB || shut || used >= MOST) return []; const q = { query, ...(o.site ? { site: o.site } : {}), ...(o.since ? { published_after: o.since } : {}) };
  try { return (await memo("web", q, () => slot(async () => { used++; return rows((await ask("search", q)).results).map((r) => ({ title: str(r.title, 160), url: str(r.url, 500), snippet: str(r.snippet), day: str(r.published_at, 10) })).filter((h) => /^https:\/\/[^/]+\.[a-z]/i.test(h.url)); }))).slice(0, o.n ?? 10); } catch { return []; }
}
/** For an open page that is drawn by scripts, so a plain read comes back empty. Never used for a site that turned this app away or asks robots to stay out. */
export async function drawn(url: string): Promise<string> {
  if (process.env.RSF_NO_WEB || shut || used >= MOST) return ""; try { return await memo("drawn", url, () => slot(async () => { used++; const r = rows((await ask("fetch", { urls: [url] })).results)[0]; return r && !r.error && typeof r.content === "string" && domainOf(str(r.url)) === domainOf(url) ? r.content.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*#]{1,4}/g, "").slice(0, 60_000) : ""; })); } catch { return ""; }
}
/** Sites that resell or list other people's pages. The page wanted is the owner's. */
export const LISTS = /(^|\.)(californiabids|govcb|civiciq|govtribe|bidnet|starbridge|govly|proposalworkspace|highergov|instrumentl|grantwatch|fundsnetservices|doublethedonation|causeiq|guidestar|candid|charitynavigator|propublica|wikipedia|reddit|youtube|facebook|linkedin|instagram|yelp|indeed|glassdoor|ziprecruiter|eventbrite|scribd|coursehero|governmentcontracts|inksight|govwin|bidprime|demandstar|merx|grantstation|usagrants)\.(com|org|io|ai|co|us|net)$/;
