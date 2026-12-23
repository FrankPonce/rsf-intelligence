/** Looks for help that already exists, need by need, without a funder in mind: who places interns, lends vans, opens gyms, gives gear. Everything kept is on the giver's own page. */
import crypto from "node:crypto";
import { CHANNELS, HERE, type Channel } from "@/domain/channels";
import { abroad, agencyOnly, doorway, oldNews, sameHelp, CHECKS, handy, homeOf, pickHelp, provenHelp, recheck, shutNow, sum, type Check, type Help } from "@/domain/help";
import { domainOf, entityKey } from "@/domain/research";
import { sameGroup } from "@/domain/ties";
import { WAYS, wayOf } from "@/domain/ways";
import { toFind, WANTS, type Want, type Wants } from "@/domain/wants";
import { REVIEWER, study } from "./ai";
import type { Filing } from "./irs";
import * as P from "./prompts";
import type { Profile } from "./run";
import type { Page } from "./site";
import { LISTS, web, type Hit } from "./web";

export type Found = { list: Help[]; /** Checked out too, with no room on the main list. */ more?: Help[]; passed: { name: string; org: string; need: Want; why: string; url: string }[]; stats: { places: number; opened: number; offers: number }; /** Problems RSF wrote, and the ways that were looked into for each. */ asked?: { text: string; ways: string[] }[] };
export type Ctx = { me: Profile; about: string; wants: string; wish: Wants; today: string; groups: Filing[]; page: (u: string) => Promise<Page>; say: (s: string) => void };
const sha = (x: string) => crypto.createHash("sha256").update(x).digest("hex").slice(0, 7), str = (v: unknown, n = 300) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), list = <T = Record<string, unknown>,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const each = async <T,>(xs: T[], width: number, f: (x: T) => Promise<unknown>) => { let i = 0; await Promise.all(Array.from({ length: Math.min(width, xs.length) }, async () => { while (i < xs.length) await f(xs[i++]); })); };
/** "Local" on a site that never names a place near here means local to somebody else. */
const WIDE = /\b(california|nationwide|national(ly)?|across (the )?(u\.?s|country|united states|america)|all (50|fifty) states|bay area|central coast)\b/i;
export type Place = { need: Want; via?: Channel; way?: string; for?: string; org: string; program: string; urls: string[]; what: string };

/** Turns search results into places to look. The AI only points at a number: the address always comes from the search. */
export async function fromWeb(queries: { q: string; since?: string }[], kind: string, make: { need: Want; via?: Channel; way?: string; for?: string }): Promise<Place[]> {
  const seen = new Set<string>(), hits: Hit[] = []; for (const h of (await Promise.all(queries.map((y) => web(y.q, { since: y.since })))).flat()) if (!seen.has(h.url) && !LISTS.test(domainOf(h.url) ?? "")) { seen.add(h.url); hits.push(h); }
  const out: Place[] = []; for (let i = 0; i < hits.length; i += 36) { const part = hits.slice(i, i + 36), r = await study(P.PICK_WEB, `KIND OF HELP: ${kind}\n\nRESULTS\n${part.map((h, n) => `${n + 1}. ${h.title} | ${domainOf(h.url)}${h.day ? ` | ${h.day}` : ""} | ${h.snippet.slice(0, 220)}`).join("\n")}`, 1600); for (const p of list(r.pick)) { const h = part[Number(p.n) - 1], org = str(p.org, 90); if (h && org.length > 2 && !out.some((o) => o.urls[0] === h.url)) out.push({ ...make, org, program: str(p.program, 90), what: str(p.what, 160), urls: [h.url] }); } }
  return out;
}
const SEEK: Record<Want, string[]> = {
  money: ["restaurant fundraiser night nonprofit apply Santa Cruz", "nonprofit concession stand fundraising program California stadium", "community giving nomination local nonprofit Santa Cruz Monterey County"], people: ["host site internship nonprofit apply CSU Monterey Bay service learning community partner", "UC Santa Cruz internship community organization host students", "AmeriCorps host site application nonprofit Central Coast California", "skills based volunteering free help for small nonprofits apply"],
  rides: ["free bus transportation grant youth nonprofit field trips California", "Santa Cruz METRO youth ride free group passes nonprofit", "donated van program nonprofit youth transportation apply"], places: ["school facility use nonprofit youth free Civic Center Act Pajaro Valley Unified", "Santa Cruz County parks field reservation nonprofit youth rate", "free meeting room nonprofits Santa Cruz Watsonville Monterey"],
  gear: ["youth sports equipment grant nonprofit application 2026", "flag football equipment grant girls program apply", "free refurbished computers nonprofits California apply"], intros: ["giving circle Santa Cruz Monterey apply nonprofit pitch", "Rotary club speaker request Santa Cruz County", "board matching program nonprofits Santa Cruz Monterey"], learning: ["free college visit program high school students Santa Cruz Monterey County", "paid youth internship program Santa Cruz County high school", "scholarship student athletes Santa Cruz County apply 2027"],
};
/** One problem in RSF's own words. The AI only thinks of ways to solve it and what to search for. What exists is read from pages, like everything else. */
async function solve(problem: string, x: Ctx): Promise<{ places: Place[]; ways: string[] }> {
  const r = await study(P.WAYS, `NONPROFIT\n${x.about}\n\nTHE PROBLEM, IN THEIR WORDS\n${problem}`, 2200), need: Want = str(r.need) in WANTS ? (str(r.need) as Want) : "money", ways = list(r.ways).map((w) => ({ way: str(w.way, 60), find: str(w.find, 200), q: list<string>(w.q).map((q) => str(q, 160)).filter((q) => q.length > 8).slice(0, 2) })).filter((w) => w.way && w.q.length).slice(0, 7), places: Place[] = [];
  await each(ways, 4, async (w) => { places.push(...(await fromWeb(w.q.map((q) => ({ q })), `${w.way}: ${w.find}. The problem to solve: ${problem}`, { need, way: w.way, for: problem }))); });
  return { places, ways: ways.map((w) => w.way) };
}
export async function resources(x: Ctx, only = false): Promise<Found> {
  const needs = only ? [] : toFind(x.wish), asked: NonNullable<Found["asked"]> = [], places: Place[] = [], halt = (e: unknown) => { if (/key|credit/.test((e as Error).message)) throw e; };
  await each(needs, 7, async (k) => { try {
    const seen = new Set<string>(), add = (p: Place) => { const at = entityKey(`${p.org} ${p.program}`); if (p.org.length < 3 || !p.urls.length || seen.has(at) || sameGroup(p.org, x.me.name)) return; seen.add(at); places.push(p); };
    // Asked twice, because the second list goes past the first names that come to mind.
    const ask = (more: string) => study(P.HELPERS, `NONPROFIT\n${x.about}\n\nKIND OF HELP: ${WANTS[k].label}. For example: ${WANTS[k].look}.${more}`, 2600, { temperature: 0.6 }), put = (r: Record<string, unknown>) => list(r.places).forEach((p) => add({ need: k, org: str(p.org, 90), program: str(p.program, 90), what: str(p.what, 160), urls: [str(p.url, 300), str(p.site, 300)].filter((u) => /^https?:\/\/[^/]+\.[a-z]/i.test(u)) }));
    put(await ask("")); put(await ask(`\nAlready on the list, so name others: ${places.filter((p) => p.need === k).map((p) => p.org).join("; ")}`));
    for (const p of await fromWeb(SEEK[k].map((q) => ({ q })), `${WANTS[k].label}. For example: ${WANTS[k].look}`, { need: k })) add(p);
    // Every way of solving it gets its own search. One search for "volunteers" never brings back the program that pays for a worker.
    await each(WAYS[k].filter((w) => w.q.length), 3, async (w) => { for (const p of await fromWeb(w.q.map((q) => ({ q })), `${w.label}, to help with ${WANTS[k].label.toLowerCase()}`, { need: k, way: w.key })) add(p); });
    // Local groups whose own mission mentions this kind of help.
    for (const f of x.groups.filter((g) => g.website && WANTS[k].re.test(g.mission) && /volunteer|nonprofits?|lend|provid|free|connect/i.test(g.mission)).sort((a, b) => (b.revenue ?? 0) - (a.revenue ?? 0)).slice(0, 5)) add({ need: k, org: f.name, program: "", what: f.mission.slice(0, 160), urls: [f.website!] });
  } catch (e) { halt(e); } });
  await each(x.wish.problems ?? [], 2, async (text) => { try { const s = await solve(text, x); asked.push({ text, ways: s.ways }); places.push(...s.places); } catch (e) { halt(e); } });
  const { found, opened, passed } = await explore(places, x); await vet(found, x, true);
  const best = pickHelp(recheck(found), x.wish, 6, (h) => (h.for ? h.way ?? "" : wayOf(h, h.need)?.key ?? "")); for (const h of found) if (!best.some((b) => b.id === h.id)) passed.push({ name: h.name, org: h.org, need: h.need, why: `${sum(h)} of 10. ${h.doubt}`, url: h.url });
  x.say(`Help that already exists: ${places.length} places to look, ${opened} opened, ${found.length} offers in their own words, ${best.length} kept`); return { list: best, more: recheck(found).filter((h) => handy(h) && !best.some((b) => b.id === h.id)), passed, ...(asked.length ? { asked } : {}), stats: { places: places.length, opened, offers: found.length } };
}
/** Opens each place, walks to the page that matters and keeps only what that page says in its own words. */
export async function explore(places: Place[], x: Ctx): Promise<{ found: Help[]; opened: number; passed: Found["passed"] }> {
  const halt = (e: unknown) => { if (/key|credit/.test((e as Error).message)) throw e; };
  let opened = 0; const found: Help[] = [], passed: Found["passed"] = [], had = new Set<string>(), called = new Map<string, Map<string, number>>();
  await each(places, 14, async (p) => { try {
    const want = p.via ? CHANNELS[p.via] : WANTS[p.need], tag = p.for ?? p.via ?? p.need, w = entityKey(p.org).split(" ").filter((y) => y.length > 3); let at: Page | null = null as Page | null;
    for (const u of [...new Set([...p.urls, ...p.urls.map((u) => new URL(u).origin)])]) try { const g = await x.page(u.replace(/^http:/, "https:")); const t = (g.text + g.url).toLowerCase(); /* A namesake in another state shares a word or two, not all of them. */ if (w.filter((y) => t.includes(y)).length >= w.length * 0.75) { at = g; break; } } catch { /* next address */ }
    if (!at) return; opened++; const home: Page = at, pages = [home], seen = new Set([home.url]); let from = [home];
    // The site is searched for the page itself first. Walking its menu is the slow way, and often ends at the wrong office.
    const inside = (await web(`${p.program || p.what || want.label} ${p.via === "deliver" ? "outside provider partnership proposal request for proposals youth program" : p.via === "local" ? "community grants funding nonprofit application" : p.via === "deals" ? "nonprofit fundraiser request donation" : "nonprofit community organizations apply request"}`, { site: domainOf(home.url) ?? undefined, n: 4 })).map((h) => h.url).filter((u) => !seen.has(u)).slice(0, 3); inside.forEach((u) => seen.add(u)); const direct = (await Promise.allSettled(inside.map((u) => x.page(u)))).flatMap((y) => (y.status === "fulfilled" ? [y.value] : [])); pages.push(...direct); if (direct.length) from = [home, ...direct];
    // Two steps in: the office that does this is rarely on the first page.
    for (let hop = direct.length ? 1 : 0; hop < 2; hop++) { const root = (domainOf(home.url) ?? "").split(".").slice(-2).join("."), links = from.flatMap((g) => g.links).filter((l) => (domainOf(l.url) ?? "").endsWith(root) && !seen.has(l.url) && !/\.(jpe?g|png|gif|zip|docx?|xlsx?)(\?|$)|login|cart|\/(news|blog|tag)\//i.test(l.url)).map((l) => ({ l, n: (want.re.test(l.text) ? 2 : 0) + (want.re.test(new URL(l.url).pathname) ? 1 : 0) + (/partner|communit|nonprofit|employer|apply|request/i.test(l.text) ? 1 : 0) })).sort((a, b) => b.n - a.n).slice(0, 70).map((y) => y.l); if (!links.length) break;
      const r = await study(P.PICK, `Organization: ${p.org}\nQuestion: Where does it offer this to outside charities, community groups or young people: ${p.program || p.what || want.label}? The kind of help is ${want.look}.\nWhy it matters: a small youth nonprofit wants to use it.\n\nLinks:\n${links.map((l) => `${l.url} | ${l.text}`).join("\n")}`, 400), go = list<string>(r.urls).filter((u) => links.some((l) => l.url === u)).slice(0, 2); go.forEach((u) => seen.add(u));
      from = (await Promise.allSettled(go.map((u) => x.page(u)))).flatMap((y) => (y.status === "fulfilled" ? [y.value] : [])); if (!from.length) break; pages.push(...from); }
    // What a place calls itself is on its pages. What somebody else calls it is not.
    for (const g of pages) if (g.text.toLowerCase().includes(p.org.toLowerCase())) { const m = called.get(homeOf(g.url)) ?? new Map<string, number>(); m.set(p.org, (m.get(p.org) ?? 0) + 1); called.set(homeOf(g.url), m); }
    const wide = pages.some((g) => HERE.test(g.text) || WIDE.test(g.text));
    for (const g of pages) { /* Teams of one league share a web address. An offer on another team's page is not this one's. */ if (w.length && w.filter((y) => `${g.text} ${g.url}`.toLowerCase().includes(y)).length < w.length / 2) continue; if (!want.re.test(g.text) || had.has(tag + g.url) || oldNews(g.url, x.today) || abroad(g.url)) continue; had.add(tag + g.url); const read = (t: string, how = P.HELP) => study(how, `Organization: ${p.org}\nKind of help: ${p.for ? `${p.way}, to solve this problem: ${p.for}` : `${want.label}, such as ${want.look}`}\nPage: ${g.url}\n\n${t}`, 2200); let r = await read(g.text.slice(0, 13_000)); if (!list(r.offers).length) { const near = doorway(g.text); if (near && near.length < g.text.length * 0.95) r = await read(near, P.HELP_NEAR); }
      for (const v of list(r.offers)) { const h = provenHelp(v, g, p.need, p.org, "h" + sha(entityKey(`${p.org} ${str(v.name)}`) + (p.for ? `|${p.for}` : ""))); if ("why" in h) continue; if (!wide && /\blocal\b/i.test(`${h.gives} ${h.who}`)) { passed.push({ name: h.name, org: h.org, need: h.need, why: "It is for local groups somewhere else", url: h.url }); continue; } const twin = found.find((y) => y.id === h.id || y.for === p.for && y.quotes[0].said === h.quotes[0].said); if (twin) { if (h.demand === "asking" && twin.demand !== "asking") Object.assign(twin, h); continue; }
        /* Only the part of the page around the offer counts. Another program on the same page may be closed. */ const spot = g.text.replace(/\s+/g, " "), near = spot.toLowerCase().indexOf(h.quotes[0].said.toLowerCase().slice(0, 40)), shut = shutNow(near < 0 ? "" : spot.slice(Math.max(0, near - 900), near + 1400), x.today); const part = near < 0 ? "" : spot.slice(Math.max(0, near - 900), near + 1400); if (agencyOnly(`${h.gives}\n${h.who}\n${part}`)) { passed.push({ name: h.name, org: h.org, need: h.need, why: "It is for public agencies. The page names nobody else.", url: h.url }); continue; } found.push({ ...h, ...(p.via ? { via: p.via } : {}), ...(p.way ? { way: p.way } : {}), ...(p.for ? { for: p.for } : {}), ...(shut ? { shut } : {}), ask: "", hours: [1, 3], doubt: "", marks: { real: 0, open: 0, here: 0, worth: 0, small: 0 }, tie: (x.me.ties ?? []).find((t) => t.kind === "org" && t.sure && sameGroup(t.name, p.org))?.text ?? null }); } }
  } catch (e) { halt(e); } });
  for (const h of found) h.org = [...(called.get(homeOf(h.url)) ?? [])].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0]?.[0] ?? h.org;
  // One page of a program says the window has closed. Its other pages rarely repeat it.
  for (const h of found) if (!h.shut) { const twin = found.find((y) => y.shut && y !== h && sameHelp(y, h)); if (twin) h.shut = twin.shut; }
  return { found, opened, passed };
}
/** A cheap reader goes first. The dearer one only sees what the first could not rule out. */
export async function vet(found: Help[], x: Ctx, screen = false): Promise<void> {
  const halt = (e: unknown) => { if (/key|credit/.test((e as Error).message)) throw e; };
  await each(found, 12, async (h) => { try {
    const about = `Today: ${x.today}\nNONPROFIT\n${x.about}\n\nWHAT IT NEEDS AND CAN OFFER\n${x.wants}${h.for ? `\n\nTHE PROBLEM TO SOLVE, IN THEIR WORDS: ${h.for}\nJudge worth only by how far this would solve it.` : ""}\n\nTHE HELP: ${h.name}, from ${h.org} (${h.url})\nWhat it gives: ${h.gives}\nWho can use it: ${h.who || "the page does not say"}\nHow: ${h.how || "the page does not say"}${h.when ? `\nWhen: ${h.when}` : ""}${h.shut ? `\nClosed at the moment, by its page: ${h.shut}` : ""}${h.asks ? `\nThey are looking for: ${h.asks}` : ""}${h.person ? `\nContact: ${h.person.name}, ${h.person.title}` : ""}\nIN THEIR WORDS\n${h.quotes.map((q) => `- “${q.said}”`).join("\n")}${h.holds ? `\nTHE MONEY THEY ALREADY HAVE\n$${h.holds.amount.toLocaleString("en-US")} for ${h.holds.program}, until ${h.holds.until}. Working with this nonprofit is an idea. They have not asked for it.` : ""}`;
    const first = screen ? await study(P.CHECK_HELP, about, 1200) : null; if (first && (Number(first.open) < 1 || Number(first.real) < 1 || Number(first.worth) < 1 || (Object.keys(CHECKS) as Check[]).reduce((a, k) => a + (Number(first[k]) || 0), 0) < 6)) { for (const k of Object.keys(CHECKS) as Check[]) h.marks[k] = Math.min(1, Number(first[k]) || 0); h.doubt = str(first.doubt, 240); return; }
    const v = await study(P.CHECK_HELP, about, 6000, { model: REVIEWER(), ms: 240_000 });
    for (const k of Object.keys(CHECKS) as Check[]) { const n = Number(v[k]); h.marks[k] = [0, 1, 2].includes(n) ? n : 0; } h.doubt = str(v.doubt, 240); h.ask = /^Ask\b/.test(str(v.ask)) ? str(v.ask, 240) : `Ask ${h.org} how a small nonprofit can use ${h.name}.`; const t = list<number>(v.hours).map(Number); if (t.length === 2 && t[0] > 0 && t[1] >= t[0] && t[1] <= 200) h.hours = [t[0], t[1]];
  } catch (e) { halt(e); } });
}
