/** Looks for reasons to get in touch now: their own site, local newspapers, Wikidata and event results in tax returns. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { decode, domainOf, htmlToText } from "@/domain/research";
import { celebration, milestone, nth, provenSignal, type Held, type Signal } from "@/domain/signals";
import { fetchPublic } from "@/research/fetch";
import { study } from "./ai";
import { DIR, filingUrl, title, XML, type Ref } from "./irs";
import * as P from "./prompts";
import type { Cand } from "./run";
import { allowed, robots, turn, type Page } from "./site";
import { LISTS, web } from "./web";

const sha = (x: string) => crypto.createHash("sha256").update(x).digest("hex").slice(0, 7), today = () => new Date().toISOString().slice(0, 10), list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
/** More newsrooms, the Salinas chamber and two farm trade papers. Funders are looked up here too, people who give are not. */
export const WIDER = ["pressbanner.com", "salinasvalleytribune.com", "kingcityrustler.com", "gilroydispatch.com", "santacruzlocal.org", "voicesofmontereybay.org", "ediblemontereybay.com", "www.salinaschamber.com", "agnetwest.com", "www.growingproduce.com"];
/** Newsrooms on this coast whose own search is open to everyone. Each one's robots file is read first. */
export const PRESS = ["lookout.co", "www.goodtimes.sc", "pajaronian.com", "tpgonlinedaily.com"], ok = new Map<string, Promise<boolean>>();
export async function press(q: string, must: string, n = 4, every = false, where = PRESS): Promise<Page[]> {
  const all = await Promise.all(where.map(async (h) => { try {
    const at = `/wp-json/wp/v2/posts?search=${encodeURIComponent(q)}&per_page=8&_fields=link,title,date,content`; if (!ok.has(h)) ok.set(h, turn(h, () => fetchPublic(`https://${h}/robots.txt`, { old: true })).then((r) => allowed(robots(r.body), "/wp-json/wp/v2/posts"), () => true)); if (!(await ok.get(h))) return [];
    const r = await turn(h, () => fetchPublic(`https://${h}${at}`, { types: /json/i, max: 6_000_000 })), d = JSON.parse(r.raw.toString("utf8")) as { link: string; date: string; title: { rendered: string }; content: { rendered: string } }[];
    return d.map((x) => ({ url: x.link, text: `${decode(x.title.rendered)}\nPublished ${x.date.slice(0, 10)}\n${htmlToText(x.content.rendered)}`, links: [], pdf: false, read: today(), day: x.date.slice(0, 10) }));
  } catch { return []; } }));
  return all.flat().filter((p) => (every || !/\b(misconduct|allegations?|lawsuit|arrest\w*|sentenced|murder|obituary|memorial)\b/i.test(p.text.split("\n")[0])) && p.text.toLowerCase().includes(must.toLowerCase()) && p.day > `${new Date().getFullYear() - 6}`).sort((a, b) => b.day.localeCompare(a.day)).slice(0, n);
}
/** The same kind of story from anywhere on the web, newest first. Only the organization is looked up, never a person. */
export async function wider(q: string, must: string, page: (u: string) => Promise<Page>, n = 4, since = "400d"): Promise<Page[]> {
  const hits = (await web(q, { since, n: 10 })).filter((h) => h.day && !LISTS.test(domainOf(h.url) ?? "")).slice(0, n + 2), got = await Promise.allSettled(hits.map(async (h) => { const p = await page(h.url); return { ...p, text: `${h.title}\nPublished ${h.day}\n${p.text}`, day: h.day }; }));
  return got.flatMap((r) => (r.status === "fulfilled" && r.value.text.toLowerCase().includes(must.toLowerCase()) ? [r.value] : [])).slice(0, n);
}
/** Founding year from Wikidata, only when its entry gives the same website. */
async function wikidata(c: Cand): Promise<{ year: number; url: string } | null> {
  if (!c.site) return null; try {
    const get = async <T,>(q: string) => JSON.parse((await turn("www.wikidata.org", () => fetchPublic(`https://www.wikidata.org/w/api.php?format=json&${q}`, { types: /json/i }))).body) as T, f = await get<{ search?: { id: string }[] }>(`action=wbsearchentities&language=en&limit=4&search=${encodeURIComponent(c.name.replace(/\b(foundation|inc|community|employee giving)\b.*$/i, "").trim() || c.name)}`), ids = (f.search ?? []).map((x) => x.id); if (!ids.length) return null;
    type E = { claims?: Record<string, { mainsnak?: { datavalue?: { value: unknown } } }[]> }; const e = await get<{ entities: Record<string, E> }>(`action=wbgetentities&props=claims&ids=${ids.join("%7C")}`);
    for (const id of ids) { const k = e.entities[id]?.claims ?? {}, web = (k.P856 ?? []).map((x) => String(x.mainsnak?.datavalue?.value ?? "")), y = Number(((k.P571?.[0]?.mainsnak?.datavalue?.value as { time?: string } | undefined)?.time ?? "").slice(1, 5)); if (y > 1800 && web.some((w) => domainOf(w) === domainOf(c.site!))) return { year: y, url: `https://www.wikidata.org/wiki/${id}` }; }
  } catch { /* no entry is fine */ } return null;
}
export async function signalsFor(c: Cand, page: (u: string) => Promise<Page>): Promise<Signal[]> {
  const people = [...new Set(c.facts.filter((f) => f.kind === "contact").map((f) => f.data.name!))].slice(0, 14), out: Signal[] = [], add = (x: Signal | { why: string }) => { if (!("why" in x) && !out.some((o) => o.quote === x.quote || (o.kind === "milestone" && x.kind === "milestone"))) out.push(x); };
  const links = c.site ? c.links.filter((l) => domainOf(l.url) === domainOf(c.site!) && !/\.(jpe?g|png|pdf)(\?|$)|login|cart/i.test(l.url)) : [], best = (re: RegExp, n: number) => links.filter((l) => re.test(`${l.text} ${new URL(l.url).pathname}`)).sort((a, b) => a.url.length - b.url.length).slice(0, n).map((l) => l.url);
  const urls = [...new Set([...best(/about|history|our.story|who.we.are|anniversar/i, 2), ...best(/team|staff|leadership|board|people/i, 2), ...best(/communit|volunteer|giving.back|sponsor|responsib/i, 2), ...best(/news|press|blog|stories|award/i, 2), ...best(/event|gala|golf|summit|conference/i, 1)])].slice(0, 9), own = (await Promise.allSettled([...(c.site ? [c.site] : []), ...urls].map((u) => page(u)))).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const short = c.name.replace(/\b(inc|incorporated|llc)\b\.?/gi, "").replace(/\s*\/.*$/, "").trim(), lead = c.facts.filter((f) => f.kind === "contact" && /president|chief|ceo|director|owner|founder|communit|philanthrop/i.test(f.data.title!)).map((f) => f.data.name!).filter((n, i, a) => a.indexOf(n) === i).slice(0, 5);
  const papers = [...await press(short, short, 6, false, [...PRESS, ...WIDER]), ...(await Promise.all(lead.map((n) => press(n, n, 3, false, [...PRESS, ...WIDER])))).flat(), ...(await Promise.all([wider(`"${short}" ${c.city} community investment expansion anniversary new program announcement`, short, page, 3), wider(`"${short}" sponsors charity event youth nonprofit partnership ${c.city}`, short, page, 2)])).flat()].filter((p, i, a) => a.findIndex((q) => q.url === p.url) === i).slice(0, 13);
  await Promise.all([...own.map((p) => ({ p, own: true })), ...papers.map((p) => ({ p, own: false }))].map(async ({ p, own }) => { const r = await study(P.SIGNALS, `Organization: ${c.name}\nPeople who work there: ${people.join(", ") || "none known"}\nPage: ${p.url}\n\n${p.text.slice(0, 13_000)}`, 1800).catch(() => ({}) as Record<string, unknown>); const day = p.text.match(/\nPublished (\d{4}-\d\d-\d\d)/)?.[1]; for (const x of list(r.signals)) { const g = provenSignal(x, p, c.name, people, own, "s" + sha(p.url + String(x.quote))); add("why" in g || !day ? g : { ...g, when: day }); } }));
  if (!out.some((x) => x.kind === "milestone")) { const w = await wikidata(c); if (w) out.push({ id: "s" + sha(w.url), kind: "milestone", text: `Founded in ${w.year}, by its Wikidata entry.`, quote: "", url: w.url, read: today(), year: w.year, person: null, stated: false }); }
  // Only a birthday that is coming up is a reason to call. The sum is done here, never by the model.
  return out.flatMap((x) => { if (x.kind !== "milestone") return [x]; const m = milestone(x.year!, today()); return m ? [{ ...x, plans: celebration(x.year!, m.year, [...own, ...papers]), text: `${c.name} marks ${m.n} years in ${m.year}, counting from ${x.year}.` }] : []; }).slice(0, 14);
}

const val = (x: string, t: string) => decode(x.match(new RegExp(`<${t}(?: [^>]*)?>([^<]*)</${t}>`))?.[1] ?? "").trim();
export function parseEvents(x: string, org: string, year: string, url: string): Held[] {
  const g = x.match(/<FundraisingEventInformationGrp(?: [^>]*)?>([\s\S]*?)<\/FundraisingEventInformationGrp>/)?.[1]; if (!g) return [];
  return ["1", "2"].flatMap((n) => { const name = val(g, `Event${n}Nm`), took = Number(val(g, `GrossReceiptsEvent${n}Amt`)) || 0, cost = [...g.matchAll(new RegExp(`<(\\w+)Event${n}Amt(?: [^>]*)?>(\\d+)<`, "g"))].filter((m) => !/^(GrossReceipts|GrossRevenue|Charitable)/.test(m[1])).reduce((a, m) => a + Number(m[2]), 0); return name && took > 0 ? [{ name: title(name), org, took, cost, year, url }] : []; });
}
/** What neighbours' events really took in and cost. Tax returns are read once and remembered. */
export async function eventsOf(rs: { name: string; ein: string; ref: Ref }[]): Promise<Held[]> {
  const file = path.join(DIR, "events.json"), had = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Held[]>) : {}, todo = rs.filter((r) => !had[r.ref.id]); let i = 0;
  await Promise.all(Array.from({ length: 24 }, async () => { while (i < todo.length) { const r = todo[i++]; try { const a = await fetch(XML(r.ref.id), { signal: AbortSignal.timeout(25_000) }); if (a.ok) had[r.ref.id] = parseEvents(await a.text(), r.name, r.ref.period.slice(0, 4), filingUrl(r.ein)); else await a.arrayBuffer(); } catch { /* read next time */ } } }));
  if (todo.length) fs.writeFileSync(file, JSON.stringify(had)); return rs.flatMap((r) => had[r.ref.id] ?? []);
}
