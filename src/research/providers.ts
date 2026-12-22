import type { ProviderKey } from "@/domain/research";
import { fetchPublic, SourceError } from "./fetch";

/** `funder` marks a result that is itself a possible prospect. Everything else is reading material. */
export type Item = { title: string; url: string; detail: string; ein?: string; place?: string; program?: string; day?: string; funder?: boolean };
export type Provider = { key: ProviderKey; label: string; what: string; terms: string; gapMs: number; ready: () => boolean; costCents: () => number; run: (query: string) => Promise<Item[]> };
export type Reader = (url: string) => Promise<{ url: string; body: string }>;

const json = async <T,>(url: string, o: { json?: unknown; headers?: Record<string, string> } = {}): Promise<T> => {
  const r = await fetchPublic(url, { ...o, types: /json|text\/plain|text\/html/i });
  try { return JSON.parse(r.body) as T; } catch { throw new SourceError("The source sent back something unreadable.", true); }
};
const iso = (us?: string) => { const m = us?.match(/^(\d\d)\/(\d\d)\/(\d{4})/); return m ? `${m[3]}-${m[1]}-${m[2]}` : undefined; };
const cut = (s: string, n = 260) => (s.length > n ? s.slice(0, n).replace(/\s\S*$/, "") + "…" : s);

const NEAR = new Set("santa cruz,aptos,capitola,soquel,scotts valley,watsonville,felton,ben lomond,boulder creek,freedom,monterey,salinas,seaside,marina,pacific grove,carmel,carmel by the sea,carmel valley,pebble beach,castroville,moss landing,soledad,king city,gonzales,greenfield,hollister,san juan bautista,gilroy,morgan hill,san jose,santa clara,sunnyvale,cupertino,campbell,los gatos,saratoga,milpitas,mountain view,palo alto,los altos,menlo park,redwood city,woodside,portola valley,san mateo,half moon bay,san francisco,oakland,berkeley".split(","));
/** Student scholarship funds pay students, and small registered funders rarely give far from home. Both stay in the log but are not put forward. */
export const worthALook = (name: string, city: string) => !/scholarship|memorial|publications/i.test(name) && NEAR.has(city.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim());
export const LIVE: Provider[] = [
  { key: "filings", label: "Nonprofit filings", what: "ProPublica Nonprofit Explorer, California", terms: "Free public API. Link back to the filing.", gapMs: 1500, ready: () => true, costCents: () => 0, run: async (q) => {
    const d = await json<{ organizations?: { ein: number; name: string; city: string; state: string; ntee_code: string | null }[] }>(`https://projects.propublica.org/nonprofits/api/v2/search.json?q=${encodeURIComponent(q)}&state%5Bid%5D=CA&ntee%5Bid%5D=7`);
    // Category T is grantmaking. Other results stay in the log for a person to judge.
    return (d.organizations ?? []).slice(0, 25).map((o) => ({ title: o.name, url: `https://projects.propublica.org/nonprofits/organizations/${o.ein}`, detail: /^T/.test(o.ntee_code ?? "") ? "Registered as a grantmaker. Check what it funds and whether it takes applications." : "Registered nonprofit, not listed as a grantmaker.", ein: String(o.ein).padStart(9, "0"), place: `${o.city}, ${o.state}`, funder: /^T/.test(o.ntee_code ?? "") && worthALook(o.name, o.city) }));
  } },
  { key: "federal", label: "Federal grants", what: "Grants.gov, open and forecast", terms: "Free public API.", gapMs: 1500, ready: () => true, costCents: () => 0, run: async (q) => {
    const d = await json<{ data?: { oppHits?: { id: string; title: string; agency: string; closeDate: string; oppStatus: string }[] } }>("https://api.grants.gov/v1/api/search2", { json: { keyword: q, oppStatuses: "posted|forecasted", rows: 15 } });
    return (d.data?.oppHits ?? []).map((o) => ({ title: o.agency, program: o.title, url: `https://www.grants.gov/search-results-detail/${o.id}`, detail: `${o.title}. ${o.closeDate ? `Closes ${o.closeDate}.` : "No closing date listed."}`, day: iso(o.closeDate), funder: !/^U\.?S\.? Mission/i.test(o.agency) }));
  } },
  { key: "state", label: "California grants", what: "California Grants Portal, open and forecast", terms: "Open data, updated daily.", gapMs: 1500, ready: () => true, costCents: () => 0, run: async (q) => {
    const d = await json<{ result?: { records: Record<string, string | null>[] } }>(`https://data.ca.gov/api/3/action/datastore_search?resource_id=111c8c88-21f6-453c-ae2c-b4785a0624f5&q=${encodeURIComponent(q)}&filters=${encodeURIComponent('{"Status":["active","forecasted"]}')}&limit=100`);
    return (d.result?.records ?? []).filter((r) => r.Status !== "closed" && /nonprofit/i.test(r.ApplicantType ?? "")).slice(0, 20).map((r) => ({ title: r.AgencyDept ?? "State agency", program: r.Title ?? undefined, url: r.GrantURL && /^https:/.test(r.GrantURL) ? r.GrantURL : `https://www.grants.ca.gov/?s=${encodeURIComponent(r.Title ?? "")}`, detail: cut(`${r.Title}. ${r.Purpose ?? ""}${r.ApplicationDeadline ? ` Deadline ${r.ApplicationDeadline.slice(0, 10)}.` : ""}`), day: r.ApplicationDeadline?.match(/^\d{4}-\d\d-\d\d/)?.[0], funder: true }));
  } },
  { key: "news", label: "News", what: "GDELT, the last three months", terms: "Free. Asks for one request every five seconds.", gapMs: 6500, ready: () => true, costCents: () => 0, run: async (q) => {
    const d = await json<{ articles?: { url: string; title: string; domain: string; seendate: string }[] }>(`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q + " sourcelang:english")}&mode=artlist&format=json&maxrecords=25&timespan=3m`);
    // The same story reprinted by several outlets counts once.
    const seen = new Set<string>();
    return (d.articles ?? []).filter((a) => { const k = a.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60); return !seen.has(k) && seen.add(k); }).slice(0, 12).map((a) => ({ title: a.title.trim(), url: a.url, detail: `${a.domain}, ${a.seendate.slice(0, 4)}-${a.seendate.slice(4, 6)}-${a.seendate.slice(6, 8)}` }));
  } },
  { key: "web", label: "Web search", what: "Brave Search, if you add a key", terms: "Paid. Set the price per search yourself.", gapMs: 1200, ready: () => !!process.env.RSF_SEARCH_KEY && Number(process.env.RSF_SEARCH_COST_CENTS) >= 0 && process.env.RSF_SEARCH_COST_CENTS !== undefined, costCents: () => Math.ceil(Number(process.env.RSF_SEARCH_COST_CENTS) || 0), run: async (q) => {
    const d = await json<{ web?: { results: { title: string; url: string; description: string }[] } }>(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=12`, { headers: { "x-subscription-token": process.env.RSF_SEARCH_KEY! } });
    return (d.web?.results ?? []).map((r) => ({ title: r.title.replace(/<[^>]+>/g, ""), url: r.url, detail: r.description.replace(/<[^>]+>/g, "") }));
  } },
];
export const liveReader: Reader = (url) => fetchPublic(url);

type Fixture = { searches: Record<string, Item[]>; pages: Record<string, string> };
/** The demo answers from a file. It never touches the network or spends anything. */
export async function fixture(path: string): Promise<{ providers: Provider[]; read: Reader }> {
  const f = JSON.parse(await (await import("node:fs/promises")).readFile(path, "utf8")) as Fixture;
  return {
    providers: LIVE.filter((p) => p.key !== "web").map((p) => ({ ...p, what: "Sample results, no network", gapMs: 0, run: async (q) => { const hit = f.searches[`${p.key}:${q}`]; if (!hit && p.key === "federal") throw new SourceError("Sample failure: this source is switched off in the demo."); return hit ?? []; } })),
    read: async (url) => { const b = f.pages[url]; if (b === undefined) throw new SourceError("The page is gone (not found)."); return { url, body: b }; },
  };
}
