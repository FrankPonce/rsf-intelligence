/** Looks for help that already exists, need by need, without a funder in mind: who places interns, lends vans, opens gyms, gives gear. Everything kept is on the giver's own page. */
import crypto from "node:crypto";
import { CHECKS, homeOf, pickHelp, provenHelp, sum, type Check, type Help } from "@/domain/help";
import { domainOf, entityKey } from "@/domain/research";
import { sameGroup } from "@/domain/ties";
import { toFind, WANTS, type Want, type Wants } from "@/domain/wants";
import { REVIEWER, study } from "./ai";
import type { Filing } from "./irs";
import * as P from "./prompts";
import type { Profile } from "./run";
import type { Page } from "./site";

export type Found = { list: Help[]; passed: { name: string; org: string; need: Want; why: string; url: string }[]; stats: { places: number; opened: number; offers: number } };
type Ctx = { me: Profile; about: string; wants: string; wish: Wants; today: string; groups: Filing[]; page: (u: string) => Promise<Page>; say: (s: string) => void };
const sha = (x: string) => crypto.createHash("sha256").update(x).digest("hex").slice(0, 7), str = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), list = <T = Record<string, unknown>,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const each = async <T,>(xs: T[], width: number, f: (x: T) => Promise<unknown>) => { let i = 0; await Promise.all(Array.from({ length: Math.min(width, xs.length) }, async () => { while (i < xs.length) await f(xs[i++]); })); };
type Place = { need: Want; org: string; program: string; urls: string[]; what: string };

export async function resources(x: Ctx): Promise<Found> {
  const needs = toFind(x.wish), places: Place[] = [], halt = (e: unknown) => { if (/key|credit/.test((e as Error).message)) throw e; };
  await each(needs, 7, async (k) => { try {
    const seen = new Set<string>(), add = (p: Place) => { const at = entityKey(`${p.org} ${p.program}`); if (p.org.length < 3 || !p.urls.length || seen.has(at) || sameGroup(p.org, x.me.name)) return; seen.add(at); places.push(p); };
    // Asked twice, because the second list goes past the first names that come to mind.
    const ask = (more: string) => study(P.HELPERS, `NONPROFIT\n${x.about}\n\nKIND OF HELP: ${WANTS[k].label}. For example: ${WANTS[k].look}.${more}`, 2600, { temperature: 0.6 }), put = (r: Record<string, unknown>) => list(r.places).forEach((p) => add({ need: k, org: str(p.org, 90), program: str(p.program, 90), what: str(p.what, 160), urls: [str(p.url, 300), str(p.site, 300)].filter((u) => /^https?:\/\/[^/]+\.[a-z]/i.test(u)) }));
    put(await ask("")); put(await ask(`\nAlready on the list, so name others: ${places.filter((p) => p.need === k).map((p) => p.org).join("; ")}`));
    // Local groups whose own mission mentions this kind of help.
    for (const f of x.groups.filter((g) => g.website && WANTS[k].re.test(g.mission) && /volunteer|nonprofits?|lend|provid|free|connect/i.test(g.mission)).sort((a, b) => (b.revenue ?? 0) - (a.revenue ?? 0)).slice(0, 5)) add({ need: k, org: f.name, program: "", what: f.mission.slice(0, 160), urls: [f.website!] });
  } catch (e) { halt(e); } });
  let opened = 0; const found: Help[] = [], passed: Found["passed"] = [], had = new Set<string>(), called = new Map<string, Map<string, number>>();
  await each(places, 14, async (p) => { try {
    const want = WANTS[p.need], w = entityKey(p.org).split(" ").filter((y) => y.length > 3); let at: Page | null = null as Page | null;
    for (const u of [...new Set([...p.urls, ...p.urls.map((u) => new URL(u).origin)])]) try { const g = await x.page(u.replace(/^http:/, "https:")); const t = (g.text + g.url).toLowerCase(); /* A namesake in another state shares a word or two, not all of them. */ if (w.filter((y) => t.includes(y)).length >= w.length * 0.75) { at = g; break; } } catch { /* next address */ }
    if (!at) return; opened++; const home: Page = at, pages = [home], seen = new Set([home.url]); let from = [home];
    // Two steps in: the office that does this is rarely on the first page.
    for (let hop = 0; hop < 2; hop++) { const root = (domainOf(home.url) ?? "").split(".").slice(-2).join("."), links = from.flatMap((g) => g.links).filter((l) => (domainOf(l.url) ?? "").endsWith(root) && !seen.has(l.url) && !/\.(jpe?g|png|gif|zip|docx?|xlsx?)(\?|$)|login|cart|\/(news|blog|tag)\//i.test(l.url)).map((l) => ({ l, n: (want.re.test(l.text) ? 2 : 0) + (want.re.test(new URL(l.url).pathname) ? 1 : 0) + (/partner|communit|nonprofit|employer|apply|request/i.test(l.text) ? 1 : 0) })).sort((a, b) => b.n - a.n).slice(0, 70).map((y) => y.l); if (!links.length) break;
      const r = await study(P.PICK, `Organization: ${p.org}\nQuestion: Where does it offer this to outside charities, community groups or young people: ${p.program || p.what || want.label}? The kind of help is ${want.look}.\nWhy it matters: a small youth nonprofit wants to use it.\n\nLinks:\n${links.map((l) => `${l.url} | ${l.text}`).join("\n")}`, 400), go = list<string>(r.urls).filter((u) => links.some((l) => l.url === u)).slice(0, 2); go.forEach((u) => seen.add(u));
      from = (await Promise.allSettled(go.map((u) => x.page(u)))).flatMap((y) => (y.status === "fulfilled" ? [y.value] : [])); if (!from.length) break; pages.push(...from); }
    // What a place calls itself is on its pages. What somebody else calls it is not.
    for (const g of pages) if (g.text.toLowerCase().includes(p.org.toLowerCase())) { const m = called.get(homeOf(g.url)) ?? new Map<string, number>(); m.set(p.org, (m.get(p.org) ?? 0) + 1); called.set(homeOf(g.url), m); }
    for (const g of pages) { if (!want.re.test(g.text) || had.has(p.need + g.url)) continue; had.add(p.need + g.url); const r = await study(P.HELP, `Organization: ${p.org}\nKind of help: ${want.label}, such as ${want.look}\nPage: ${g.url}\n\n${g.text.slice(0, 13_000)}`, 2200);
      for (const v of list(r.offers)) { const h = provenHelp(v, g, p.need, p.org, "h" + sha(entityKey(`${p.org} ${str(v.name)}`))); if ("why" in h) continue; const twin = found.find((y) => y.id === h.id || y.quotes[0].said === h.quotes[0].said); if (twin) { if (h.demand === "asking" && twin.demand !== "asking") Object.assign(twin, h); continue; }
        found.push({ ...h, ask: "", hours: [1, 3], doubt: "", marks: { real: 0, open: 0, here: 0, worth: 0, small: 0 }, tie: (x.me.ties ?? []).find((t) => t.kind === "org" && t.sure && sameGroup(t.name, p.org))?.text ?? null }); } }
  } catch (e) { halt(e); } });
  for (const h of found) h.org = [...(called.get(homeOf(h.url)) ?? [])].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0]?.[0] ?? h.org;
  await each(found, 12, async (h) => { try {
    const v = await study(P.CHECK_HELP, `Today: ${x.today}\nNONPROFIT\n${x.about}\n\nWHAT IT NEEDS AND CAN OFFER\n${x.wants}\n\nTHE HELP: ${h.name}, from ${h.org} (${h.url})\nWhat it gives: ${h.gives}\nWho can use it: ${h.who || "the page does not say"}\nHow: ${h.how || "the page does not say"}${h.when ? `\nWhen: ${h.when}` : ""}${h.asks ? `\nThey are looking for: ${h.asks}` : ""}${h.person ? `\nContact: ${h.person.name}, ${h.person.title}` : ""}\nIN THEIR WORDS\n${h.quotes.map((q) => `- “${q.said}”`).join("\n")}`, 6000, { model: REVIEWER(), ms: 240_000 });
    for (const k of Object.keys(CHECKS) as Check[]) { const n = Number(v[k]); h.marks[k] = [0, 1, 2].includes(n) ? n : 0; } h.doubt = str(v.doubt, 240); h.ask = /^Ask\b/.test(str(v.ask)) ? str(v.ask, 240) : `Ask ${h.org} how a small nonprofit can use ${h.name}.`; const t = list<number>(v.hours).map(Number); if (t.length === 2 && t[0] > 0 && t[1] >= t[0] && t[1] <= 200) h.hours = [t[0], t[1]];
  } catch (e) { halt(e); } });
  const best = pickHelp(found, x.wish); for (const h of found) if (!best.includes(h)) passed.push({ name: h.name, org: h.org, need: h.need, why: `${sum(h)} of 10. ${h.doubt}`, url: h.url });
  x.say(`Help that already exists: ${places.length} places to look, ${opened} opened, ${found.length} offers in their own words, ${best.length} kept`); return { list: best, passed, stats: { places: places.length, opened, offers: found.length } };
}
