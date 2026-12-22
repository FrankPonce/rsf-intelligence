/** Starts from what is happening here, not from a funder: reads the local papers, asks what RSF could add, and only then who might pay. Also gets to know the events that already run. */
import crypto from "node:crypto";
import { backers, MARKS, overYears, pick, provenEvent, provenNews, total, type Backer, type Chance, type Gathering, type Mark, type News } from "@/domain/nearby";
import type { Fact } from "@/domain/facts";
import { domainOf, entityKey } from "@/domain/research";
import type { Held } from "@/domain/signals";
import { sameGroup } from "@/domain/ties";
import { REVIEWER, study } from "./ai";
import type { Filing } from "./irs";
import * as P from "./prompts";
import type { Cand, Profile } from "./run";
import { press, PRESS, WIDER } from "./signals";
import type { Page } from "./site";

export type Nearby = { chances: Chance[]; passed: { title: string; org: string; why: string; url: string }[]; gatherings: Gathering[]; backers: Backer[]; stats: { stories: number; proven: number; looked: number; events: number } };
type Ctx = { me: Profile; about: string; today: string; order: Cand[]; groups: Filing[]; held: Held[]; page: (u: string) => Promise<Page>; say: (s: string) => void; telling: (f: Fact[]) => Fact[] };
const sha = (x: string) => crypto.createHash("sha256").update(x).digest("hex").slice(0, 7), str = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), list = <T = Record<string, unknown>,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const each = async <T,>(xs: T[], width: number, f: (x: T) => Promise<unknown>) => { let i = 0; await Promise.all(Array.from({ length: Math.min(width, xs.length) }, async () => { while (i < xs.length) await f(xs[i++]); })); };
/** What a local paper would write about. The second word has to be in the story, so a loose search does not drag in the whole paper. */
const LOOK: [string, string][] = [["youth sports", "youth"], ["new athletic field", "field"], ["new gym", "gym"], ["recreation center", "recreation"], ["teen center", "teen"], ["after-school program", "school"], ["youth center opening", "youth"], ["high school football", "football"], ["girls flag football", "flag"], ["mentoring program", "mentor"], ["career technical education", "career"], ["internships students", "intern"], ["college outreach high school", "college"], ["scholarship fund", "scholarship"], ["grant youth program", "grant"], ["nonprofit seeking partners", "nonprofit"], ["volunteers needed youth", "volunteer"], ["new executive director", "director"], ["new location opening jobs", "open"], ["expansion hiring", "expan"], ["measure funding children", "children"], ["parks master plan", "park"], ["stadium renovation", "stadium"], ["community foundation", "foundation"], ["health wellness students", "wellness"], ["athletic director", "athletic"]];
const DULL = /business filings|police (log|blotter)|obituar|letters? to the editor|crossword|horoscope|real estate transactions|weather|^sports roundup|scores?\b/i;

async function stories(x: Ctx): Promise<Page[]> {
  const from = new Date(Date.parse(x.today) - 300 * 864e5).toISOString().slice(0, 10), got = (await Promise.all(LOOK.map(([q, must]) => press(q, must, 60, false, [...PRESS, ...WIDER])))).flat() as (Page & { day: string })[], seen = new Set<string>();
  const words = /youth|student|kids|teen|school|athlet|sport|football|recreation|mentor|nonprofit|scholar|field|gym|park|jobs|intern/gi;
  return got.filter((p) => p.day >= from && !DULL.test(p.text.split("\n")[0]) && !seen.has(p.url) && !!seen.add(p.url)).map((p) => ({ p, n: new Set((p.text.slice(0, 6000).match(words) ?? []).map((w) => w.toLowerCase())).size + (p.day >= new Date(Date.parse(x.today) - 120 * 864e5).toISOString().slice(0, 10) ? 2 : 0) })).sort((a, b) => b.n - a.n).slice(0, 220).map((y) => y.p);
}
async function chances(x: Ctx): Promise<Pick<Nearby, "chances" | "passed"> & { stories: number; proven: number }> {
  const pages = await stories(x), news: News[] = [], why: Record<string, number> = {}; x.say(`Local papers: ${pages.length} stories from the last ten months to read`);
  await each(pages, 12, async (p) => { const r = await study(P.NEWS, `Today: ${x.today}\nPage: ${p.url}\n\n${p.text.slice(0, 11_000)}`, 1600).catch(() => ({}) as Record<string, unknown>); for (const v of list(r.news)) { const g = provenNews(v, p as Page & { day: string }, "n" + sha(p.url + String(v.quote)), x.today); if ("why" in g) why[g.why] = (why[g.why] ?? 0) + 1; else news.push(g); } });
  // The same opening told twice counts once, by its newest story.
  const fresh = news.sort((a, b) => b.day.localeCompare(a.day)).filter((g, i, a) => a.findIndex((h) => h.kind === g.kind && entityKey(h.org) === entityKey(g.org)) === i && !/reggie stephens/i.test(g.org)).slice(0, 90); x.say(`${news.length} developments the papers really describe, ${fresh.length} different ones. Left out: ${Object.entries(why).map(([k, n]) => `${n} ${k}`).join(", ") || "none"}`);
  const funders = x.order.filter((c) => c.judged && c.lane !== "blocked").slice(0, 28), known = new Map(funders.map((c) => [c.id, new Set(c.facts.map((f) => f.id))])), pay = funders.map((c) => `[${c.id}] ${c.name}, ${c.city}: ${x.telling(c.facts).filter((f) => ["focus", "rule", "amount"].includes(f.kind)).slice(0, 4).map((f) => `[${f.id}] ${f.text.slice(0, 130)}`).join(" ")}`).join("\n");
  const out: Chance[] = [], passed: Nearby["passed"] = [], tie = (org: string) => (x.me.ties ?? []).find((t) => t.kind === "org" && t.sure && sameGroup(t.name, org))?.text ?? null, site = (org: string) => x.groups.find((f) => sameGroup(f.name, org))?.website ?? x.order.find((c) => sameGroup(c.name, org))?.site ?? null;
  await each(fresh, 12, async (g) => { try {
    const story = `WHAT HAPPENED (${g.day}, ${domainOf(g.url)})\n${g.org}, ${g.where}: ${g.text}\n“${g.quote}”${g.need ? `\nThey say they want: ${g.need}` : ""}${g.person ? `\nNamed in the story: ${g.person.name}, ${g.person.title}` : ""}`, r = await study(P.CHANCE, `Today: ${x.today}\nNONPROFIT\n${x.about}\n\n${story}\n\nFUNDERS\n${pay}`, 1400, { temperature: 0.4 }); if (r.worth !== true || !str(r.title) || !/^Ask\b/.test(str(r.ask))) return;
    const h = list<number>(r.hours).map(Number), c: Chance = { ...g, title: str(r.title, 90), add: str(r.add, 400), helps: str(r.helps, 240), ask: str(r.ask, 240), to: str(r.to, 120), hours: h.length === 2 && h[0] > 0 && h[1] >= h[0] && h[1] <= 200 ? [h[0], h[1]] : [2, 8], doubt: str(r.doubt, 240), marks: { real: 1, fit: 1, need: 0, small: 1, leads: 1 }, site: site(g.org), tie: tie(g.org),
      payers: list(r.payers).flatMap((p) => { const c = funders.find((f) => f.id === String(p.id).replace(/[[\]]/g, "")), ids = list<string>(p.facts).map((f) => String(f).replace(/[[\]]/g, "")).filter((f) => c && known.get(c.id)!.has(f)); return c && ids.length ? [{ cand: c.id, name: c.name, why: str(p.why, 160), facts: ids }] : []; }).slice(0, 3) };
    const v = await study(P.VET, `Today: ${x.today}\nNONPROFIT\n${x.about}\n\n${story}\n\nSUGGESTED: ${c.title}. ${c.add} ${c.helps}\nFirst question: ${c.ask}\nHours: ${c.hours.join(" to ")}`, 6000, { model: REVIEWER(), ms: 240_000 });
    for (const k of Object.keys(MARKS) as Mark[]) { const n = Number(v[k]); c.marks[k] = [0, 1, 2].includes(n) ? n : 0; } if (!g.need) c.marks.need = Math.min(1, c.marks.need); if (str(v.doubt)) c.doubt = str(v.doubt, 240); if (/^Ask\b/.test(str(v.ask))) c.ask = str(v.ask, 240); out.push(c);
  } catch (e) { if (/key|credit/.test((e as Error).message)) throw e; } });
  const best = pick(out); for (const c of out) if (!best.includes(c)) passed.push({ title: c.title, org: c.org, why: `${total(c.marks)} of 10. ${c.doubt}`, url: c.url });
  x.say(`${out.length} had something RSF could add. ${best.length} kept after a second opinion`); return { chances: best, passed, stories: pages.length, proven: fresh.length };
}

/** The events a group like RSF could join or learn from: youth and sport first, then any with several years on file. */
async function gatherings(x: Ctx): Promise<{ all: Gathering[]; read: number }> {
  const all = overYears(x.held), group = new Map(x.groups.map((f) => [entityKey(f.name), f])), near = /youth|sport|athlet|kids|boys|girls|school|golf|run|walk|race|football/i, worth = all.filter((g) => g.type && g.years[0].took > 5000 && group.get(entityKey(g.org))?.website).sort((a, b) => (near.test(b.org + b.name) ? 2 : 0) + b.years.length - ((near.test(a.org + a.name) ? 2 : 0) + a.years.length) || b.years[0].took - a.years[0].took).slice(0, 70); let read = 0;
  await each(worth, 10, async (g) => { try {
    const home = await x.page(group.get(entityKey(g.org))!.website!), words = entityKey(g.name).split(" ").filter((w) => w.length > 3), like = home.links.filter((l) => domainOf(l.url) === domainOf(home.url) && !/\.(jpe?g|png|docx?)(\?|$)|login|cart/i.test(l.url)).map((l) => { const t = `${l.text} ${new URL(l.url).pathname}`.toLowerCase(); return { l, n: words.filter((w) => t.includes(w)).length * 3 + (/event|gala|golf|run|walk|tournament|sponsor|fundrais/.test(t) ? 1 : 0) }; }).filter((y) => y.n > 0).sort((a, b) => b.n - a.n).slice(0, 5).map((y) => y.l.url);
    for (const p of [home, ...(await Promise.allSettled([...new Set(like)].map((u) => x.page(u)))).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))]) {
      const outside = p.links.filter((l) => l.text && domainOf(l.url) !== domainOf(p.url)).map((l) => l.text), text = `${p.text}\n${outside.join("\n")}`; if (![...words, ...(g.type ?? "").toLowerCase().split(/\W+/)].some((w) => w.length > 3 && text.toLowerCase().includes(w)) || !/sponsor|ticket|register|join us|benefit|annual/i.test(text)) continue;
      const r = await study(P.EVENT, `Event: ${g.name} (${g.type}), run by ${g.org}\nPage: ${p.url}\n\n${text.slice(0, 13_000)}`, 2200); if (r.is_event !== true) continue; const e = provenEvent(r, { url: p.url, text }); if (!e.sponsors.length && !e.ways.length && !e.venue) continue;
      g.page ??= p.url; g.venue ||= e.venue; g.when ||= e.when; g.contact ??= e.contact; g.sponsors = [...new Map([...g.sponsors, ...e.sponsors].map((n) => [entityKey(n), n])).values()].slice(0, 30); g.ways = [...g.ways, ...e.ways.filter((w) => !g.ways.some((y) => y.quote === w.quote))].slice(0, 5);
    } if (g.page) read++;
  } catch (e) { if (/key|credit/.test((e as Error).message)) throw e; } }); return { all, read };
}
export async function nearby(x: Ctx): Promise<Nearby> {
  const [c, g] = await Promise.all([chances(x), gatherings(x)]), thanked = new Map<string, Set<string>>(); // Sponsors that local youth groups thank on their own sites count next to the ones on event pages.
  for (const d of x.order) for (const f of d.facts) if (f.kind === "sponsor" && f.data.who && f.data.name && !/reggie stephens/i.test(f.data.who)) thanked.set(f.data.who, (thanked.get(f.data.who) ?? new Set()).add(f.data.name));
  const b = backers([...g.all, ...[...thanked].map(([org, s]) => ({ org, name: "", sponsors: [...s] }))], x.me.ties ?? []), many = g.all.filter((y) => y.years.length > 1).length;
  x.say(`Events here: ${g.all.length} on tax returns, ${many} with more than one year, ${g.read} with their own page read. ${b.length} companies pay for several or already know RSF`);
  return { chances: c.chances, passed: c.passed, gatherings: g.all.filter((y) => y.page || y.years.length > 1).sort((a, z) => Number(!!z.page) - Number(!!a.page) || z.sponsors.length + z.ways.length - a.sponsors.length - a.ways.length).slice(0, 80), backers: b, stats: { stories: c.stories, proven: c.proven, looked: c.passed.length + c.chances.length, events: g.all.length } };
}
/** Events that already run here, for the people thinking up ideas: joining one beats starting one. */
export const running = (n: Nearby | undefined) => (n?.gatherings ?? []).filter((g) => g.ways.length || g.venue).slice(0, 14).map((g) => `- ${g.name}, run by ${g.org}${g.venue ? ` at ${g.venue}` : ""}${g.when ? `, ${g.when}` : ""}. Kept ${g.years.slice(0, 3).map((y) => `$${Math.round(y.took - y.cost).toLocaleString("en-US")} in ${y.year}`).join(", ")}.${g.ways[0] ? ` Way in: ${g.ways[0].text}` : ""}`).join("\n");
