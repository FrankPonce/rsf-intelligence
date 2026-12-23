/**
 * Research that starts from RSF's own public pages and ends with a ranked, sourced list of funders.
 * It never opens the workbook or the records in the app, so its results can be compared with them fairly.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { checked, conflicts, middle, proven, score, sizeOf, without, worth, type Fact, type Gate, type Objective, type Rated, type Raw, type Topic } from "@/domain/facts";
import { bare, guard, windows } from "@/domain/door";
import { admit, aside, distinct, finish, reopen, settle } from "@/domain/settle";
import { about as aboutLines } from "@/domain/about";
import { past as onceThere, personKey as who, trace, warmth, type Link as Way, type Tie } from "@/domain/ties";
import { invented } from "@/domain/letter";
import { domainOf, entityKey, host } from "@/domain/research";
import { Refused } from "@/db/refused";
import { LIVE } from "@/research/providers";
import { byModel, MODEL, study, usage } from "./ai";
import { ensureLists, filingUrl, filingsByEin, isPerson, listed, local, readFilings, title, type Filing, type Ref } from "./irs";
import { courseDrafts, type Course } from "./course";
import * as P from "./prompts";
import { channels, type Channels } from "./channels";
import { rightContact, sayThey, sayTrue, strategy, writeNotes, type Told } from "./strategy";
import { donorsOf } from "./donors";
import type { Donor } from "@/domain/donors";
import { newest } from "@/domain/nearby";
import { nearby, running, type Nearby } from "./nearby";
import { resources, type Found } from "./resources"; import { shapeWants, wantLines, type Wants } from "@/domain/wants";
import { eventsOf, signalsFor } from "./signals";
import { sound } from "@/domain/evidence";
import type { Opportunity } from "@/domain/opportunity";
import { batches, pieces, pointed, sheet } from "@/domain/pieces";
import { eventTable, habits, type EventRow, type Signal } from "@/domain/signals";
import { drawn } from "./web";
import { bringBack, says, type Kept, type Look } from "@/domain/keep"; import { closedToo, dated, itsOwn, listing, ownerOf, square, undated, windowOn } from "@/domain/square"; import { shutNow } from "@/domain/help";
import { doors, promising, readPage, type Link, type Page, type Topic as PageTopic } from "./site";

export const FITS = /youth|boys|girls|athlet|sport|football|soccer|basketball|baseball|little league|recreation|scholar|school|education|college|student|kids|child|teen|ymca|after.?school|mentor|workforce|career|pop warner|police activities/i;
export type Known = { title: string; why: string; purpose: string; quote: string };
export type Profile = { name: string; ein: string; facts: string[]; deep?: { text: string; quote: string; url: string }[]; programs: { name: string; what: string; quote: string }[]; partners: string[]; people: { name: string; title: string }[]; needs: Known[]; pages: string[]; ties?: Tie[]; own?: string[]; wants?: Wants };
export type Route = Way;
export type Dossier = { profile: string; why_now: string; framing: string; need: string; ask: { first: string; money: string; basis: string }; person: { name: string; title: string; why: string; email?: string; url: string } | null; actions: string[]; unsure: string[]; ideas: { title: string; what: string; builds_on: string; with: string[]; effort: string; costs: string[]; precedent: string; risk: string }[]; warnings: string[] };
export type Cand = {
  id: string; name: string; kind: "foundation" | "company" | "agency"; ein: string | null; city: string; site: string | null; found: string[]; period: string | null; preselected: boolean;
  past: { count: number; median: number | null; low: number | null; high: number | null; total: number; local: number; fitting: number }; facts: Fact[]; ratings: Record<string, Rated>; gates: Gate[]; shut: string[]; pick?: string[]; case: string; against: string; routes: Route[];
  points: number; lane: "eligible" | "provisional" | "blocked"; seed: number; judged: number; links: Link[]; read: string[]; dossier: Dossier | null;
  /** Why its own website could not be read, when it could not. */
  unread?: string;
  /** Set when this funder is already on the longlist: its record, and the rules people left open there. */
  org?: string; /** The day it was first found, when it came back from an earlier search. */ kept?: string; asks?: { id: string; rule: string }[];
};
export type Step = { at: number; org: string; topic: string; question: string; why: string; did: string; got: string; value: number };
/** What the app already holds. It is only used after the blind search is over, to finish the longlist. */
export type OnFile = { orgs: { id: string; name: string; site: string | null; kind: "foundation" | "company"; rank: number | null; gates: { id: string; rule: string }[] }[]; peers: { name: string; notes: string; revenue: string; url: string }[]; ties: { name: string; text: string; sure: boolean }[] };
export type Run = { /** Every idea and offer was held to its pages once more. */ checked?: boolean; /** What came back from the search before, once that was looked at. */ kept?: Kept; donors?: Donor[]; reviews?: Record<string, Told>; channels?: Channels; course?: Course; opps?: Opportunity[]; signals?: Record<string, Signal[]>; events?: EventRow[]; nearby?: Nearby; help?: Found; settled?: { met: number; dated: number; step: number; closed: number; dropped: number; ask: number }; id: string; started: string; ended: string | null; stage: string; profile: Profile | null; cands: Cand[]; objectives: Objective[]; steps: Step[]; log: string[]; stats: { funders: number; returns: number; localGivers: number; pages: number; failed: number; misses?: Record<string, number>; proposed: number; refused: Record<string, number>; citedAway: number; cut?: number; seconds: number; calls: number; input: number; output: number; by?: Record<string, { calls: number; input: number; output: number }>; model: string }; stop: string; limits: Limits };
export type Limits = { steps: number; pages: number; calls: number; minutes: number; seeds: number };
export const LIMITS: Limits = { steps: 260, pages: 480, calls: 650, minutes: 40, seeds: 28 };
export const HOME = process.env.RSF_INTEL_DIR ?? path.resolve("data/intel");

const sha = (...x: unknown[]) => crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 10);
const each = async <T,>(xs: T[], width: number, f: (x: T, i: number) => Promise<unknown>) => { let i = 0; await Promise.all(Array.from({ length: Math.min(width, xs.length) }, async () => { while (i < xs.length) { const k = i++; await f(xs[k], k); } })); };
const str = (v: unknown, n = 1500) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), list = <T = Raw,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
/** Rules, routes in and money first, so a long page cannot push out the one line that decides. */
const ORDER = ["rule", "apply", "deadline", "amount", "contact", "sponsor", "award", "filing", "news", "focus"], telling = (facts: Fact[]) => { const n: Record<string, number> = {}; return [...facts].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).filter((f) => (n[f.kind] = (n[f.kind] ?? 0) + 1) <= 11).slice(0, 80); };
const usd = (x: number) => "$" + x.toLocaleString("en-US");
const RSF = { ein: "823969806", site: "https://reggiestephens.org/" };

/** A whole search. The last thing it does is open the pages of what an earlier search found and this one missed. Code does that, so it costs nothing. */
export async function research(o: Ask = {}): Promise<Run> {
  const r = await round(o); if (!["done", "keep"].includes(r.stage) || r.checked) return r;
  const today = new Date().toISOString().slice(0, 10), pages = new Map<string, Promise<string>>(), open = (u: string) => { let p = pages.get(u); if (!p) pages.set(u, (p = readPage(u).then(async (x) => (x.text.length < 150 ? await drawn(u) : x.text)))); return p; }, say = (t: string) => { const s = `${r.stats.seconds}s ${t}`; r.log.push(s); o.log?.(s); };
  const look: Look = async (u, said) => { let t: string; try { t = await open(u); } catch { return { state: "shut out" }; } if (t.length < 150) return { state: "shut out" }; if (!says(t, said)) return { state: "gone" }; const x = t.replace(/\s+/g, " "), i = x.toLowerCase().indexOf(said[0].toLowerCase().slice(0, 40)); return { state: "there", closed: i < 0 ? "" : shutNow(x.slice(Math.max(0, i - 900), i + 1400), today) }; };
  if (o.was && !r.kept && o.was.id !== r.id) { const k = (r.kept = await bringBack(r, o.was, today, look)); say(`Kept from the search before, after opening each page again: ${k.offers} offers, ${k.ideas} ideas, ${k.funders} funders, ${k.reasons} reasons, ${k.people} donors, ${k.stories} local stories. ${k.gone} no longer hold`); }
  // One last look, at what came back as much as at what is new.
  const since = Number([...(r.profile?.facts ?? []), ...(r.profile?.deep ?? []).map((d) => d.text)].join(" ").match(/(?:charity|501\(c\)\(3\)|exempt|ruling)[^.]{0,60}\b(?:since|in) (?:\w+ )?(20\d\d|19\d\d)/i)?.[1]) || null, q = square(r.opps ?? [], r.cands, since, today); r.opps = q.opps;
  let dates = 0; for (const y of undated(r.opps, r.cands)) for (const u of y.urls) { const w = windowOn(await open(u).catch(() => ""), today), i = r.opps.findIndex((o) => o.id === y.o.id); if (w && i >= 0) { r.opps[i] = dated(r.opps[i], y.x, y.c, w, u, today); dates++; break; } } r.opps.sort((a, b) => b.points - a.points);
  let late = 0; await Promise.all([r.channels, r.help].flatMap((y) => y?.list ?? []).filter((h) => !h.shut && !h.holds && h.quotes.length).map(async (h) => { const v = await look(h.url, [h.quotes[0].said]); if (v.closed) { h.shut = v.closed; late++; } }));
  let named = 0, twins = 0; for (const key of ["channels", "help"] as const) { const to = r[key]; if (!to) continue; for (const part of ["list", "more"] as const) for (const h of to[part] ?? []) if (!h.holds && !itsOwn(h.org, h.url)) { const t = await open(h.url).catch(() => ""), who = t ? ownerOf(h.org, h.url, t) : h.org; if (who !== h.org) { h.ask = h.ask.replaceAll(h.org, who); h.org = who; named++; } } }
  const all = [r.channels, r.help].flatMap((x) => [...(x?.list ?? []), ...(x?.more ?? [])]), shut = new Map(closedToo(all).map((h) => [h.id, h.shut])); for (const key of ["channels", "help"] as const) { const to = r[key]; if (!to) continue; for (const part of ["list", "more"] as const) to[part] = (to[part] ?? []).filter((h) => { const k = listing(h, all); if (k) { twins++; (to.passed as { name: string; org: string; need: string; via?: string; why: string; url: string }[]).push({ name: h.name, org: h.org, need: h.need, ...(h.via ? { via: h.via } : {}), why: `${k.org} runs this itself, and its own page is on the list`, url: h.url }); } return !k; }).map((h) => (shut.get(h.id) ? { ...h, shut: shut.get(h.id) } : h)); }
  r.checked = true; say(`Last look: ${q.sizes} gift sizes moved to the right program, ${q.rules} rules added that a plan had left out, ${q.prices} prices for a space, ${named} offers now under the name of whoever runs the page, ${twins} second-hand listings dropped, ${late} not open right now, ${dates} application windows read from the page`);
  r.stage = "done"; fs.mkdirSync(HOME, { recursive: true }); const f = path.join(HOME, `${r.id}.json`); fs.writeFileSync(f + ".part", JSON.stringify(r)); fs.renameSync(f + ".part", f); return r;
}
type Ask = { limits?: Partial<Limits>; resume?: Run; known?: OnFile; hold?: boolean; donorsOnly?: boolean; ideasOnly?: boolean; problemsOnly?: boolean; own?: string[]; partners?: string[]; wants?: Wants; /** The search before this one. */ was?: Run; log?: (s: string) => void };
async function round(o: Ask): Promise<Run> {
  const today = new Date().toISOString().slice(0, 10), t0 = Date.now(), before = o.resume?.stats.seconds ?? 0, L = { ...LIMITS, ...o.limits }, u0 = { ...usage }, m0 = structuredClone(byModel);
  const run: Run = o.resume ?? { id: new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-"), started: new Date().toISOString(), ended: null, stage: "start", profile: null, cands: [], objectives: [], steps: [], log: [], stats: { funders: 0, returns: 0, localGivers: 0, pages: 0, failed: 0, proposed: 0, refused: {}, citedAway: 0, seconds: 0, calls: 0, input: 0, output: 0, model: MODEL() }, stop: "", limits: L };
  if (run.stage !== "done" && run.stage !== "keep") delete run.checked; const c0 = { calls: run.stats.calls, input: run.stats.input, output: run.stats.output, by: structuredClone(run.stats.by) };
  const tick = () => { run.stats.seconds = before + Math.round((Date.now() - t0) / 1000); run.stats.calls = c0.calls + usage.calls - u0.calls; run.stats.input = c0.input + usage.input - u0.input; run.stats.output = c0.output + usage.output - u0.output; for (const [k, v] of Object.entries(byModel)) { const a = c0.by?.[k], b = m0[k]; (run.stats.by ??= {})[k] = { calls: (a?.calls ?? 0) + v.calls - (b?.calls ?? 0), input: (a?.input ?? 0) + v.input - (b?.input ?? 0), output: (a?.output ?? 0) + v.output - (b?.output ?? 0) }; } };
  const save = () => { tick(); fs.mkdirSync(HOME, { recursive: true }); const f = path.join(HOME, `${run.id}.json`); fs.writeFileSync(f + ".part", JSON.stringify(run.stage === "done" && !run.checked ? { ...run, stage: "keep" } : run)); fs.renameSync(f + ".part", f); };
  const say = (s: string) => { tick(); const l = `${run.stats.seconds}s ${s}`; run.log.push(l); o.log?.(l); };
  const spent = () => { tick(); return run.stats.calls >= L.calls ? "Reached the AI limit." : run.stats.pages >= L.pages ? "Reached the page limit." : run.stats.seconds >= L.minutes * 60 ? "Reached the time limit." : ""; };
  const page = async (url: string): Promise<Page> => { run.stats.pages++; try { let p = await readPage(url); if (p.text.length < 150) { const t = await drawn(url); if (t.length >= 150) p = { ...p, text: t }; } if (p.text.length < 150) throw new Error("almost no readable text"); return p; } catch (e) { run.stats.failed++; const why = (e as Error).message, m = (run.stats.misses ??= {}); m[why] = (m[why] ?? 0) + 1; throw e; } };
  const keep = (raw: Raw[], p: Page, into: Fact[]) => { let n = 0; for (const r of raw) { run.stats.proposed++; const v = proven(r, p, "f" + sha(p.url, r.quote, r.kind, r.text).slice(0, 7)); if ("why" in v) { const k = v.why.replace(/number \S+/, "a number"); run.stats.refused[k] = (run.stats.refused[k] ?? 0) + 1; } else if (!into.some((f) => f.id === v.fact.id || (f.quote === v.fact.quote && f.kind === v.fact.kind && f.text === v.fact.text))) { into.push(v.fact); n++; } } return n; };

  if (o.known && (run.stage === "done" || run.stage === "settle") && !run.cands.some((c) => c.org)) {
    if (run.stage === "done") run.id = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-"); run.ended = null; run.stop = ""; run.stage = "work"; const s = run.stats; Object.assign(L, { steps: run.steps.length + 150, pages: s.pages + 260, calls: s.calls + 600, minutes: Math.round(s.seconds / 60) + 25 });
    for (const x of o.known.orgs) { const k = entityKey(x.name), twin = run.cands.find((c) => { const y = entityKey(c.name); return y === k || (k.length > 5 && y.startsWith(k + " ")) || (y.length > 5 && k.startsWith(y + " ")) || (!!c.site && !!x.site && domainOf(c.site) === domainOf(x.site)); }) ?? (() => { const c = blank({ id: "li-" + x.id.slice(0, 40), name: x.name, kind: x.kind, city: "", site: x.site, found: ["Already on the longlist"], seed: 12 }); run.cands.push(c); return c; })(); twin.org = x.id; twin.asks = x.gates; if (twin.read[0] === "none") { twin.read = []; for (const y of run.objectives) if (y.org === twin.id && y.state === "stuck") Object.assign(y, { state: "open", tries: 0 }); } }
    say(`Finishing the longlist: ${run.cands.filter((c) => c.org && !c.judged).length} not researched yet, ${run.cands.filter((c) => c.org && c.judged).length} already covered`); save();
  }

  // 1. Who RSF is, from its own pages and the IRS list.
  if (!run.profile) {
    const home = await page(RSF.site), more = home.links.filter((l) => host(l.url) === host(RSF.site) && !/\.(jpe?g|png|pdf)|\/(cart|login)/i.test(l.url)).filter((l, i, a) => a.findIndex((x) => x.url.replace(/\/$/, "") === l.url.replace(/\/$/, "")) === i).slice(0, 26), pages = [home];
    await each(more, 4, async (l) => { try { pages.push(await page(l.url)); } catch { /* counted in stats */ } });
    const text = pages.map((p) => `PAGE ${p.url}\n${p.text.slice(0, 7000)}`).join("\n\n"), r = await study(P.PROFILE, text.slice(0, 45_000)), all = pages.map((p) => p.text).join("\n"), flat = (x: string) => x.replace(/\s+/g, " ").toLowerCase(), ok = (q: unknown) => str(q).length > 5 && flat(all).includes(flat(str(q)));
    await ensureLists(say); const irs = listed().find((x) => x.ein === RSF.ein);
    run.profile = { name: "Reggie Stephens Foundation", ein: RSF.ein, pages: pages.map((p) => p.url), programs: list<Raw>(r.programs).filter((x) => ok(x.quote)).map((x) => ({ name: str(x.name), what: str(x.what), quote: str(x.quote) })), partners: list<Raw>(r.partners).filter((x) => ok(x.name)).map((x) => str(x.name)), people: list<Raw>(r.people).filter((x) => ok(x.name)).map((x) => ({ name: str(x.name), title: str(x.title) })), needs: list<Raw>(r.needs).filter((x) => ok(x.quote)).map((x) => ({ title: str(x.title), why: str(x.why), purpose: str(x.purpose), quote: str(x.quote) })),
      facts: [irs ? `Registered 501(c)(3) public charity since ${irs.ruling.slice(0, 4)}, EIN 82-3969806, based in ${irs.city === "SANTA CRUZ" ? "Santa Cruz" : irs.city}, California (IRS list).` : "", "Files the short IRS return for small nonprofits, so its yearly revenue is not published there."].filter(Boolean) };
    say(`Read ${pages.length} RSF pages: ${run.profile.programs.length} programs, ${run.profile.partners.length} partners, ${run.profile.needs.length} needs`); run.stage = "filings"; save();
  }
  // What funders' rules ask about: who founded it, since when, whom it serves. Every line is backed by a passage on RSF's own site.
  if (!run.profile!.deep) {
    const p0 = run.profile!, home = await page(RSF.site), urls = home.links.filter((l) => host(l.url) === host(RSF.site) && !/\.(jpe?g|png)|\/(cart|login)/i.test(l.url)).map((l) => l.url.replace(/\/$/, "") + (/\.pdf$/i.test(l.url) ? "" : "/")), pages: Page[] = [];
    await each([...new Set(urls)].slice(0, 34), 4, async (u) => { try { pages.push(await page(u)); } catch { /* counted in stats */ } });
    const menu = new Set(home.text.split("\n").map((l) => l.trim())), lean = pages.map((p) => ({ p, t: p.text.split("\n").filter((l) => !menu.has(l.trim())).join("\n") })).filter((x) => x.t.length > 200), parts: string[] = [""]; for (const x of lean) { const s = `PAGE ${x.p.url}\n${x.t.slice(0, 7000)}\n\n`; if (parts.at(-1)!.length + s.length > 30_000) parts.push(""); parts[parts.length - 1] += s; }
    const got: Fact[] = []; await each(parts, 4, async (s) => { for (const x of list((await study(P.BACKGROUND, s, 3000)).facts)) { const hit = lean.map((y) => proven({ ...x, kind: "focus" }, y.p, "b" + sha(x.quote).slice(0, 7))).find((v) => "fact" in v); if (hit && "fact" in hit && !got.some((g) => g.quote === hit.fact.quote)) got.push(hit.fact); } });
    p0.deep = got.map((g) => ({ text: g.text, quote: g.quote, url: g.url })); say(`${pages.length} RSF pages read for background: ${got.length} facts`); save();
  }
  // What RSF wrote about itself in the app. It is their word, so it stands beside what the site says.
  if (o.own) run.profile!.own = o.own; if (o.wants) run.profile!.wants = o.wants; for (const n of o.partners ?? []) if (!run.profile!.partners.some((x) => entityKey(x) === entityKey(n))) run.profile!.partners.push(n);
  const me = run.profile!, about = aboutLines(me).map((x) => x.text).join("\n"), wish = shapeWants(me.wants), wants = wantLines(wish).join("\n");

  // 2. Follow the money: who already pays for youth work on this coast.
  await ensureLists(say); const L0 = listed(), byEin = new Map(L0.map((x) => [x.ein, x])), givers = L0.filter((x) => ["02", "03", "04"].includes(x.foundation) || /^T/.test(x.ntee)), near = L0.filter((x) => local(x.city) && !/^[TX]/.test(x.ntee) && !givers.includes(x));
  const refs = filingsByEin(new Set([...givers, ...near].map((x) => x.ein))), ids = (at: number, skip?: Map<string, Filing>) => [...refs.values()].filter((r) => !skip || !r.slice(0, at).some((y) => skip.has(y.id))).flatMap((r) => r[at]?.id ?? []), returns = await readFilings(ids(0), say);
  for (const [k, v] of await readFilings(ids(1, returns), say)) returns.set(k, v);
  const latest = (ein: string) => refs.get(ein)?.map((r) => returns.get(r.id)).find((f) => !!f);
  run.stats.funders = givers.length; run.stats.returns = returns.size;
  // A race or a club that hands out grants is a funder too, whatever the IRS filed it under.
  const localTo = (f: Filing) => f.grants.filter((g) => g.state === "CA" && local(g.city, g.zip) && !g.person && !isPerson(g.to, g.purpose)), fits = (g: { to: string; purpose: string }) => FITS.test(g.to + " " + g.purpose);
  const others = near.filter((x) => { const f = latest(x.ein); return !!f && localTo(f).filter((g) => entityKey(g.to) !== entityKey(f.name)).length >= 4; });
  const neighbours = near.map((x) => latest(x.ein)).filter((f): f is Filing => !!f);
  /** Youth and sport groups here with a website: they thank the people and companies who pay for them. */
  const peers = () => neighbours.filter((f) => f.website && /youth|sport|athlet|girls|boys|kids|football|soccer|running|surf|aquatic|play|recreation|mentor|scholar/i.test(f.name + " " + f.mission) && (f.revenue ?? 0) > 40_000).sort((a, b) => (/football|girls|sport|athlet|running|soccer|surf/i.test(b.name + b.mission) ? 1 : 0) - (/football|girls|sport|athlet|running|soccer|surf/i.test(a.name + a.mission) ? 1 : 0) || (b.revenue ?? 0) - (a.revenue ?? 0)).slice(0, 60);
  const filed = (f: Filing): Fact[] => {
    const url = filingUrl(f.ein), yr = f.period.slice(0, 4), mk = (text: string, data: Fact["data"] = {}, kind: Fact["kind"] = "filing"): Fact => ({ id: "t" + sha(f.id, text).slice(0, 7), kind, text, quote: "", url, read: new Date().toISOString().slice(0, 10), from: "return", data }), here = localTo(f), m = middle(f.grants.map((g) => g.amount));
    return [mk(`Tax year ending ${f.period}: ${f.count ? `${f.count} grants listed` : "no usable grant list"}, ${usd(f.total)} in all${m.median ? `. Half were ${usd(m.median)} or less` : ""}.${f.attached ? " Some are only in an attachment the app cannot read." : ""}`),
      ...(f.type === "990PF" ? [mk(f.preselected ? "Its return says it only gives to groups it picks and does not take unsolicited requests." : "Its return does not say it is closed to unsolicited requests.", { effect: f.preselected ? "excludes" : "allows" }, "rule")] : []),
      ...(f.apply && (f.apply.how || f.apply.limits || f.apply.deadline) ? [mk(`How to ask, from its return: ${[f.apply.who && `write to ${f.apply.who}`, f.apply.how, f.apply.deadline && `deadline: ${f.apply.deadline}`, f.apply.limits && `limits: ${f.apply.limits}`].filter(Boolean).map((x) => String(x).replace(/[.\s]+$/, "")).join(". ")}.`, {}, "apply")] : []),
      ...(f.apply && !/foundation|trust|inc\b|fund|office|director/i.test(f.apply.who) && /^[A-Z][\w.'-]+( [A-Z][\w.'-]+){1,3}$/.test(title(f.apply.who)) ? [mk(`${title(f.apply.who)} is the person its return names for grant requests${f.phone ? `, phone ${f.phone}` : ""}.`, { name: title(f.apply.who), title: "Contact for grant requests", phone: f.phone }, "contact")] : []),
      ...f.people.filter((p) => p.title && !/^(former|ex-)/i.test(p.title)).slice(0, 3).map((p) => mk(`${nice(p.name)} is listed as ${nice(p.title)} on its return for ${yr}.`, { name: nice(p.name), title: nice(p.title), phone: f.phone }, "contact")),
      ...[...here.filter(fits), ...here.filter((g) => !fits(g))].slice(0, 9).map((g) => mk(`Gave ${usd(g.amount)} to ${g.to} (${g.city}) in the year ending ${yr}${g.purpose ? ` for ${g.purpose.slice(0, 90)}` : ""}.`, { who: g.to, max: g.amount }, "award")),
      ...(here.length ? [mk(`${here.length} of its grants went to groups in Santa Cruz or Monterey County, ${here.filter(fits).length} of them for youth, schools or sport.`)] : [])];
  };
  function blank(x: Pick<Cand, "id" | "name" | "kind" | "city" | "site"> & Partial<Cand>): Cand { return { ein: null, found: [], period: null, preselected: false, past: { ...middle([]), total: 0, local: 0, fitting: 0 }, facts: [], ratings: {}, gates: [], shut: [], case: "", against: "", routes: [], points: 0, lane: "provisional", seed: 0, judged: 0, links: [], read: [], dossier: null, ...x }; }
  const community = (f: Filing) => local(f.city) && f.attached && /^T3/.test(byEin.get(f.ein)?.ntee ?? ""), givesHere = (f?: Filing) => !!f && f.ein !== RSF.ein && (localTo(f).length > 0 || (local(f.city) && f.total > 25_000) || community(f));
  const counted = () => { run.stats.localGivers = [...givers, ...others].filter((x) => givesHere(latest(x.ein))).length; say(`${givers.length} California grantmakers, ${run.stats.localGivers} give on this coast. Kept ${run.cands.length}`); };
  // An older run counted students and a town of the same name in another county, so the number is checked every time.
  if (run.stage !== "filings" && run.stage !== "pages" && [...givers, ...others].filter((x) => givesHere(latest(x.ein))).length !== run.stats.localGivers) counted();
  if (run.stage === "filings") {
    const seeds = [...givers, ...others].flatMap((x): Cand[] => {
      const f = latest(x.ein); if (!f || !givesHere(f)) return []; const here = localTo(f), good = here.filter(fits);
      const all = f.grants.map((g) => g.amount), m = middle(good.length >= 3 ? good.map((g) => g.amount) : all), seed = Math.log2(1 + good.length) * 2.2 + Math.log2(1 + here.length) + (local(f.city) ? 2.5 : 0) + (m.median && m.median >= 2500 && m.median <= 150_000 ? 1.5 : 0) + (f.preselected ? -3.5 : 1) + (f.website ? 1 : 0) + (f.total > 100_000 ? 1 : 0) + (f.attached && local(f.city) ? Math.max(0, Math.log10((community(f) ? f.expenses ?? f.total : f.total) + 1) - 3) * 2 : 0) - (/donor.?advised|charitable gift fund|national philanthropic|jewish|church|ministr/i.test(f.name) ? 4 : 0);
      return [blank({ id: "ein-" + f.ein, name: f.name.replace(/(foundation|fund|trust)\s+c\/?o\s.*$/i, "$1"), kind: "foundation", ein: f.ein, city: `${f.city}, ${f.state}`, site: f.website, found: [good.length ? `Tax return shows ${good.length} grants to youth, school or sport groups in Santa Cruz or Monterey County` : here.length ? `Tax return shows ${here.length} grants in Santa Cruz or Monterey County` : "Local foundation. Its grant list is in an attachment"], period: f.period, preselected: f.preselected, past: { ...m, total: f.total, local: here.length, fitting: good.length }, facts: filed(f), seed: Math.round(seed * 10) / 10 })];
    }).sort((a, b) => b.seed - a.seed);
    // Clubs, races and hospitals that also give get their own few places, so they never push out a real grantmaker.
    const side = new Set(others.map((x) => x.ein));
    // Foundations that only give to groups they pick are kept, but only the ones an introduction could open.
    run.cands = [...seeds.filter((c) => !c.preselected && !side.has(c.ein!)).slice(0, L.seeds), ...seeds.filter((c) => side.has(c.ein!) && c.past.fitting >= 4).slice(0, 6), ...seeds.filter((c) => c.preselected && c.past.fitting >= 3).slice(0, 8)];
    counted(); run.stage = "sponsors"; save();
  }

  // 3. Who sponsors the neighbours: businesses never show up in grant returns.
  if (run.stage === "sponsors") {
    const seen: { f: Fact; site: string | null }[] = [];
    await each(peers(), 16, async (f) => { if (spent()) return; try {
      const home = await page(f.website!), pages = [home, ...(await Promise.allSettled(promising(home.links, "sponsors", home.url, 2, new Set([home.url])).map((l) => page(l.url)))).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))];
      for (const p of pages) { if (!/sponsor|partner|supporter|thank/i.test(p.text + p.links.map((l) => l.text).join(" "))) continue; const logos = p.links.filter((l) => l.text && host(l.url) !== host(p.url)).map((l) => l.text), text = p.text + (logos.length ? "\n" + logos.join("\n") : ""), got: Fact[] = [], r = await study(P.SPONSORS, `Group: ${f.name}, ${f.city}\n${text.slice(0, 14_000)}`, 3500); keep(list(r.facts).map((x) => ({ ...x, who: f.name })), { ...p, text }, got); for (const g of got) seen.push({ f: g, site: p.links.find((l) => host(l.url) !== host(p.url) && !JUNK.test(l.url) && entityKey(l.text) === entityKey(g.data.name!))?.url ?? null }); }
    } catch { /* counted in stats */ } });
    const by = new Map<string, typeof seen>(); for (const x of seen) { const k = entityKey(x.f.data.name!); if (k.length > 2) by.set(k, [...(by.get(k) ?? []), x]); }
    const groups = [...by].map(([k, v]) => ({ k, v, who: [...new Set(v.map((x) => x.f.data.who!))] })).sort((a, b) => b.who.length - a.who.length || Number(!!b.v[0].site) - Number(!!a.v[0].site)); let added = 0, joined = 0;
    // Businesses RSF already thanks in public come first: a second conversation is easier than a first.
    for (const name of me.partners) { const k = entityKey(name), twin = run.cands.find((c) => entityKey(c.name) === k), f: Fact = { id: "p" + sha(name).slice(0, 7), kind: "sponsor", text: `RSF names ${name} as a partner on its own website.`, quote: name, url: me.pages.find((p) => /partner/.test(p)) ?? RSF.site, read: new Date().toISOString().slice(0, 10), from: "page", data: { name, who: "Reggie Stephens Foundation" } }; if (twin) { twin.facts.push(f); twin.found.push("Already a partner on RSF's website"); } else if (!/university|college|school/i.test(name)) run.cands.push(blank({ id: "co-" + k.replace(/ /g, "-").slice(0, 40), name, kind: "company", city: "", site: null, found: ["Already a partner on RSF's website"], facts: [f], seed: 9 })); }
    for (const g of groups) {
      const name = g.v[0].f.data.name!, site = g.v.find((x) => x.site)?.site ?? null, facts = g.who.slice(0, 5).map((w) => g.v.find((x) => x.f.data.who === w)!.f), twin = run.cands.find((c) => entityKey(c.name) === g.k || (site && c.site && domainOf(site) === domainOf(c.site)));
      if (twin) { twin.facts.push(...facts); twin.found.push(`Named as a supporter by ${g.who.join(", ")}`); joined++; continue; }
      if (added >= 14 || (g.who.length < 2 && !site) || near.some((x) => entityKey(x.name) === g.k) || /^(city|county) of|school|university|college|usa |ncaa|nike|google|facebook|paypal|venmo|instagram|wix|squarespace|mailchimp|league|club\b|elementary|academy/i.test(name)) continue;
      run.cands.push(blank({ id: "co-" + g.k.replace(/ /g, "-").slice(0, 40), name, kind: "company", city: "", site: site ? new URL(site).origin + "/" : null, found: [`Named as a sponsor by ${g.who.length} local youth groups: ${g.who.slice(0, 4).join(", ")}`], facts, seed: 3 + g.who.length * 1.6 })); added++;
    }
    say(`Read ${peers().length} neighbour sites, ${seen.length} sponsor mentions: ${added} businesses added, ${joined} matched a funder already found`); run.stage = "search"; save();
  }

  // 4. Open grants and, with a key, the wider web. Results are read for who is paying, not just stored.
  if (run.stage === "search") {
    const qs = [...LIVE.filter((p) => p.key === "state" && p.ready()).flatMap((p) => ["youth sports", "youth"].map((q) => ({ p, q }))), ...LIVE.filter((p) => p.key === "web" && p.ready()).flatMap((p) => ["youth sports grants Santa Cruz County nonprofits apply", "girls flag football grant nonprofit California", "community sponsorship request Monterey Bay company nonprofit", "scholarship nonprofit grants Monterey County foundation apply"].map((q) => ({ p, q }))), ...LIVE.filter((p) => p.key === "news").flatMap((p) => ['"girls flag football" (grant OR sponsor)'].map((q) => ({ p, q })))]; let n = 0;
    for (const { p, q } of qs) try {
      const items = await p.run(q); if (!items.length) continue; const direct = items.filter((i) => i.funder && i.program && FITS.test(i.program + i.detail)).slice(0, 3).map((i) => ({ name: `${i.title}: ${i.program}`, i }));
      const read = p.key === "state" ? direct : list(await study(P.NAMES, items.map((i, k) => `${k + 1}. ${i.title}\n${i.detail}`).join("\n")).then((r) => r.funders)).flatMap((x) => { const i = items[Number(x.n) - 1], name = str(x.name, 90); return i && name && (i.title + " " + i.detail).toLowerCase().includes(name.toLowerCase()) ? [{ name, i }] : []; });
      for (const { name, i } of read) { if (run.cands.some((c) => entityKey(c.name) === entityKey(name)) || n >= 8) continue; n++; run.cands.push(blank({ id: "se-" + sha(name), name, kind: p.key === "state" ? "agency" : "foundation", city: "", site: p.key === "state" ? i.url : null, found: [`${p.label}: ${q}`], seed: 3 })); }
    } catch (e) { say(`${p.label} did not answer: ${(e as Error).message}`); }
    // Companies are in no public list, so the model suggests where to look. A name stays only if its own site is there and has a page about giving.
    const ideas = list(await study(P.NEARBY, about + "\nCounties: Santa Cruz and Monterey, California", 3500).then((r) => r.names, () => [])).map((x) => ({ name: str(x.name, 80), site: str(x.site, 200) })).filter((x) => x.name && /^https?:\/\//.test(x.site) && !JUNK.test(x.site) && !run.cands.some((c) => entityKey(c.name) === entityKey(x.name) || (c.site && domainOf(c.site) === domainOf(x.site)))); let real = 0;
    await each(ideas, 12, async (x) => { try { const p = await page(x.site.replace(/^http:/, "https:")), k = entityKey(x.name).split(" ").filter((w) => w.length > 3), give = p.links.filter((l) => /grant|giving|community|foundation|sponsor|donation|philanthrop|social.?impact|responsib/i.test(l.text + " " + l.url)); if (k.length && !k.some((w) => p.text.toLowerCase().includes(w)) || !give.length) return; real++; run.cands.push(blank({ id: "co-" + entityKey(x.name).replace(/ /g, "-").slice(0, 40), name: x.name, kind: /foundation|fund\b/i.test(x.name) ? "foundation" : "company", city: "", site: p.url, found: ["Suggested by the AI as a place to look, then its own giving page was found"], seed: 5 })); } catch { /* not real, or not readable */ } });
    say(`${n} more from open searches, ${real} of ${ideas.length} suggested organizations have a giving page`); run.stage = "work"; save();
  }

  // 5. Investigate. Each round spends effort on the open question most likely to change who gets called first.
  const rank = () => { for (const c of run.cands) if (c.judged) { const s = score({ ratings: c.ratings, gates: c.gates, contact: c.facts.some((f) => f.kind === "contact"), howToApply: c.facts.some((f) => f.kind === "apply" && f.from === "page"), dated: c.facts.some((f) => f.kind === "deadline" && f.data.day && f.data.day >= today), gifts: c.past.fitting, soon: c.gates.some((g) => g.day && g.day <= new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10)) }); c.points = s.points; c.lane = s.lane; } else c.points = c.seed; return [...run.cands].sort((a, b) => Number(!!b.judged) - Number(!!a.judged) || b.points - a.points); };
  const answered = (c: Cand, t: Topic) => ({ rules: c.preselected || c.facts.some((f) => f.from === "page" && f.kind === "rule"), size: c.past.count >= 3 || c.facts.some((f) => f.kind === "amount" && ["range", "program_cap"].includes(f.data.amount!)), who: c.facts.some((f) => f.kind === "contact" && f.from === "page"), when: c.facts.some((f) => f.kind === "deadline" || (f.kind === "apply" && /any time|rolling|year.round|ongoing|no deadline/i.test(f.quote))), history: c.past.local > 0 || c.facts.filter((f) => f.kind === "award").length > 1, ask: true })[t];
  const Q: Record<Topic, [string, string]> = { rules: ["Who can apply, and what do they refuse to fund?", "A no here ends the conversation"], size: ["What does one grantee usually get?", "Sets a realistic ask"], who: ["Which person handles this?", "A name beats an inbox"], when: ["When can we apply?", "Decides whether this is for now or later"], history: ["Whom have they paid near here?", "Past gifts show what they really fund"], ask: ["", ""] };
  const DO: Record<Topic, PageTopic> = { rules: "rules", size: "size", who: "who", when: "when", history: "history", ask: "rules" };
  const plan = () => { const order = rank(); for (const [i, c] of order.entries()) { if (i >= 24 && c.judged && !c.org) continue; for (const t of ["rules", "size", "who", "when", "history"] as Topic[]) { const id = c.id + "/" + t; let x = run.objectives.find((y) => y.id === id); if (!x) run.objectives.push((x = { id, org: c.id, topic: t, question: Q[t][0], why: Q[t][1], value: 0, tries: 0, state: "open", origin: "gap" })); if (x.state === "open" && answered(c, t)) x.state = "answered"; }
      for (const k of conflicts(c.facts)) { const id = `${c.id}/x${sha(k.a.id, k.b.id)}`; if (!run.objectives.some((y) => y.id === id)) run.objectives.push({ id, org: c.id, topic: "size", question: `Two pages give different limits for ${k.a.data.program}: ${usd(k.a.data.max!)} and ${usd(k.b.data.max!)}. Which is current?`, why: "The ask depends on it", value: 0, tries: 0, state: "open", origin: "conflict" }); } }
    const place = new Map(order.map((c, i) => [c.id, c.org ? Math.min(i, 9) : i])); for (const x of run.objectives) x.value = x.state === "open" ? worth(x, place.get(x.org) ?? 99) : 0; return run.objectives.filter((x) => x.state === "open").sort((a, b) => b.value - a.value); };
  const whyNot = (e: unknown) => { const m = (e as Error).message ?? ""; return /robots/i.test(m) ? "it asks apps not to read it" : /40[13]|refus|forbid/i.test(m) ? "it turns apps away" : /readable/i.test(m) ? "it had almost no text" : "it did not answer"; };
  const digest = async (c: Cand, p: Page) => { c.read.push(p.url); c.links.push(...p.links.filter((l) => !c.links.some((x) => x.url === l.url)).slice(0, 250)); let n = 0; for (const b of batches(pieces(p.text)).slice(0, 2)) n += keep(list((await study(P.EXTRACT, `Organization: ${c.name}\nPage: ${p.url}\n\n${sheet(b)}`, 4000)).facts).map((r) => pointed(r, b)), p, c.facts); c.facts = sound(c.name, c.facts, []).facts; return n; };
  const open = async (c: Cand) => { if (c.links.length || c.read.length) return; let tries = c.site ? [c.site] : [];
    if (!tries.length) tries = list<string>((await study(P.SITES, `${c.name}${c.city ? `, ${c.city}` : ", active near Santa Cruz, California"}`, 200)).sites).filter((x) => typeof x === "string").slice(0, 3);
    for (const u of tries) try { const p = await page(u.replace(/^http:/, "https:")), k = entityKey(c.name).split(" ").filter((w) => w.length > 3), t = p.text.toLowerCase(); if (!c.site && !(k.length && k.every((w) => t.includes(w)))) continue; c.site = p.url; delete c.unread; const n = await digest(c, p); await enter(c); return n; } catch (e) { if (u === c.site) c.unread = whyNot(e); }
    if (!c.read.length) c.read.push("none"); };
  // A big company's home page is all products, so its giving pages are looked for by name. They count only once they open and name the company.
  const giving = async (c: Cand) => { const w = entityKey(c.name.split(/\/| - /)[0]).split(" ").filter((x) => x.length > 2 && !/^(charitable|giving|foundation|company|community|the|employee|org)$/.test(x))[0]; if (!w) return;
    const tries = list<string>((await study(P.GIVING, `${c.name}${c.city ? `, ${c.city}` : ""}`, 400)).pages).filter((u) => typeof u === "string" && /^https?:/.test(u) && !JUNK.test(u) && !c.read.includes(u)).slice(0, 5);
    await each(tries, 3, async (u) => { try { const p = await page(u.replace(/^http:/, "https:")); if (!p.text.toLowerCase().includes(w) || !(host(p.url).includes(w) || domainOf(p.url) === domainOf(c.site ?? ""))) return; if (c.read[0] === "none") c.read = []; if (!c.site || c.unread) { c.site = p.url; delete c.unread; } await digest(c, p); } catch { /* next address */ } }); await enter(c); };
  /** Every site is followed to where asking starts: its grants page, then each program listed there. A home page alone never settles how a funder takes requests. */
  const enter = async (c: Cand) => {
    // An old web address that no longer opens gives way to the one whose pages did.
    const of = (d: string) => c.links.filter((l) => domainOf(l.url) === d).length, seen = c.read.filter((u) => /^http/.test(u)), real = [...new Set(seen.map((u) => domainOf(u)!))].sort((a, b) => of(b) - of(a))[0]; if (c.site && real && !seen.some((u) => domainOf(u) === domainOf(c.site)) && of(real) > 9) c.site = new URL(seen.find((u) => domainOf(u) === real)!).origin + "/";
    if (!c.site) return; if (!seen.some((u) => u.replace(/\/$/, "") === c.site!.replace(/\/$/, ""))) try { await digest(c, await page(c.site)); } catch { /* counted in stats */ }
    for (const n of [2, 6]) { const next = doors(c.links, [c.site, ...c.read.filter((u) => /^http/.test(u) && domainOf(u) === domainOf(c.site))], new Set(c.read), n); if (!next.length) return; await each(next, 2, async (l) => { c.read.push(l.url); try { await digest(c, await page(l.url)); } catch { /* counted in stats */ } }); }
  };
  const act = async (x: Objective) => {
    const c = run.cands.find((y) => y.id === x.org)!, n0 = c.facts.length, note = (did: string, got: string) => run.steps.push({ at: run.stats.seconds, org: c.id, topic: x.topic, question: x.question, why: x.why, did, got, value: x.value }); x.tries++;
    try {
      if (!c.read.length) { await open(c); if ((c.kind === "company" || c.org) && c.facts.filter((f) => f.from === "page").length < 4) await giving(c); if (c.read[0] === "none") { x.state = "stuck"; for (const y of run.objectives) if (y.org === c.id && y.state === "open") y.state = "stuck"; return note("Looked for its website", "No website could be confirmed"); } if (x.origin === "gap" && answered(c, x.topic)) return note(`Read ${host(c.site!)}`, `${c.facts.length - n0} facts. Answered`); }
      const skip = new Set(c.read); let picks: Link[] = [], why = "";
      if (x.tries === 1 && x.origin === "gap") picks = promising(c.links, DO[x.topic], c.site!, 2, skip);
      if (!picks.length) { const left = c.links.filter((l) => domainOf(l.url) === domainOf(c.site!) && !skip.has(l.url)).slice(0, 90); if (left.length) { const r = await study(P.PICK, `Organization: ${c.name}\nQuestion: ${x.question}\nWhy it matters: ${x.why}\nAlready known:\n${c.facts.filter((f) => f.from === "page").slice(-14).map((f) => "- " + f.text).join("\n")}\n\nLinks:\n${left.map((l) => `${l.url} | ${l.text}`).join("\n")}`, 400); why = str(r.reason, 160); picks = list<string>(r.urls).flatMap((u) => left.filter((l) => l.url === u)).slice(0, 2); } }
      if (!picks.length) { x.state = "stuck"; return note(why || "Checked the remaining links", "Nothing left that could answer it"); }
      const res = await Promise.allSettled(picks.map(async (l) => { c.read.push(l.url); return digest(c, await page(l.url)); })), got = c.facts.length - n0;
      if (x.origin !== "gap" ? got > 0 : answered(c, x.topic)) x.state = "answered"; else if (x.tries >= 3) x.state = "stuck";
      note(`Read ${picks.map((l) => new URL(l.url).pathname).join(" and ")} on ${host(c.site!)}`, res.every((r) => r.status === "rejected") ? `Could not be read: ${(res[0] as PromiseRejectedResult).reason?.message}` : `${got} new facts${x.state === "answered" ? ". Answered" : ""}`);
    } catch (e) { if (e instanceof Refused && /key|credit/.test(e.message)) throw e; if (x.tries >= 2) x.state = "stuck"; note("Tried to read its pages", (e as Error).message); }
  };
  const judge = async (c: Cand) => {
    c.routes = routes(c); const facts = telling(c.facts), ids = new Set(facts.map((f) => f.id)), r = await study(P.JUDGE, `NONPROFIT\n${about}\nNeeds: ${me.needs.map((n) => `${n.title} (${n.purpose})`).join("; ")}\n\nFUNDER: ${c.name}${c.city ? `, ${c.city}` : ""} (${c.kind})\nFacts:\n${facts.map((f) => `[${f.id}] ${f.kind}${f.data.effect ? `, ${f.data.effect}` : ""}${f.data.amount ? `, ${f.data.amount}` : ""}: ${f.text}${f.quote ? ` “${f.quote.slice(0, 260)}”` : ""}`).join("\n")}\nPossible introductions: ${c.routes.map((x) => x.note).join(" ") || "none found"}\nToday: ${new Date().toISOString().slice(0, 10)}`, 3500), k = checked(r, ids);
    c.ratings = { ...k.ratings, warm: warmth(c.routes, me.ties?.length ?? 0) }; run.stats.citedAway += k.dropped; c.gates = k.gates; const closed = c.facts.find((f) => f.from === "return" && f.data.effect === "excludes");
    if (closed) c.gates = [{ rule: "Takes requests it did not ask for", state: "fail", reason: "Its tax return says it only gives to groups it picks. A personal introduction is the only way in.", facts: [closed.id] }, ...c.gates.filter((g) => !/unsolicit|applic|request/i.test(g.rule))];
    c.shut = list<string>(r.shut).filter((x) => ids.has(x)); c.pick = list<string>(r.program).filter((x) => ids.has(x)); c.case = str(r.case, 500); c.against = str(r.against, 400); c.judged++;
    if (c.judged <= 2) for (const q of list(r.next).slice(0, 3)) { const question = str(q.question, 200), topic = (["rules", "size", "who", "when", "history", "ask"] as const).find((t) => t === q.topic) ?? "rules", id = `${c.id}/q${sha(question)}`; if (question && !run.objectives.some((y) => y.id === id)) run.objectives.push({ id, org: c.id, topic, question, why: str(q.why, 200), value: 0, tries: 0, state: "open", origin: "challenge" }); }
  };
  // Who sits on which local board, so a name at a funder can be followed to a group RSF knows.
  const boards = new Map<string, { org: string; title: string; url: string }[]>(); for (const f of neighbours) for (const p of f.people.filter((p) => p.name.trim().includes(" "))) { const k = who(p.name); boards.set(k, [...(boards.get(k) ?? []), { org: f.name, title: p.title, url: filingUrl(f.ein) }]); }
  const routes = (c: Cand): Route[] => {
    const f = c.ein ? latest(c.ein) : undefined, at = f ? filingUrl(f.ein) : "";
    const found = trace({ name: c.name, people: [...(f?.people ?? []).map((p) => ({ name: nice(p.name), title: nice(p.title), url: at })), ...c.facts.filter((x) => x.kind === "contact").map((x) => ({ name: x.data.name!, title: x.data.title!, url: x.url }))],
      grants: [...(f?.grants ?? []).filter((g) => g.state === "CA" && !g.person && !isPerson(g.to, g.purpose)).map((g) => ({ to: g.to, amount: g.amount, url: at, youth: local(g.city, g.zip) && fits(g) })), ...c.facts.filter((x) => x.kind === "award" && x.from === "page" && x.data.who && x.data.max).map((x) => ({ to: x.data.who!, amount: x.data.max!, url: x.url, youth: false }))],
      namedBy: c.facts.filter((x) => x.kind === "sponsor" && x.data.who).map((x) => ({ who: x.data.who!, url: x.url })) }, me.ties ?? [], boards), old = found.some((l) => l.way !== "lead") ? null : onceThere(c.name, me.deep ?? [], me.people.find((p) => /founder/i.test(p.title))?.name ?? ""); return old ? [old, ...found] : found;
  };

  // Ten workers share one queue. Each finished step can change what is worth doing next, so nothing waits for a batch.
  let quiet = 0, top = "", halt: unknown = null; const busy = new Set<string>();
  const next = (): (() => Promise<void>) | null => {
    const why = spent(); if (why || run.steps.length >= L.steps) { run.stop ||= why || "Reached the step limit."; return null; }
    const q = plan(), waiting = new Set(q.filter((x) => x.topic === "rules" && !x.tries).map((x) => x.org)), pressing = new Set(q.filter((x) => x.value > 1.5).map((x) => x.org)), moved = (c: Cand) => c.facts.length !== seenAt.get(c.id);
    const c = rank().find((c) => !busy.has(c.id) && !waiting.has(c.id) && (!c.judged || (c.judged < 4 && !pressing.has(c.id) && moved(c))));
    if (c) return async () => { busy.add(c.id); seenAt.set(c.id, c.facts.length); try { await judge(c); } catch (e) { if (e instanceof Refused && /key|credit/.test(e.message)) halt = e; say(`Could not judge ${c.name}: ${(e as Error).message}`); if (!c.judged && (tried.set(c.id, (tried.get(c.id) ?? 0) + 1), tried.get(c.id)! >= 3)) c.judged = 1; else seenAt.delete(c.id); } finally { busy.delete(c.id); } const five = rank().slice(0, 5).map((x) => x.id).join(); quiet = five === top ? quiet + 1 : 0; if (five !== top) say(`${run.steps.length} steps, ${run.cands.filter((x) => x.judged).length}/${run.cands.length} judged. Leading: ${rank().slice(0, 5).map((x) => x.name).join(", ")}`); top = five; };
    // Stop when more reading has stopped changing the answer, not when a fixed list of steps runs out.
    if (quiet >= 12 && run.cands.every((x) => x.judged) && !rank().slice(0, 7).some((x) => pressing.has(x.id))) { run.stop ||= "The top five stopped changing, and what is still open about them needs a person."; return null; }
    const x = q.find((y) => !busy.has(y.org)); return x ? async () => { busy.add(x.org); try { await act(x); } catch (e) { halt = e; } finally { busy.delete(x.org); } } : null;
  };
  // An older run read again with better rules: returns are recounted, blocked sites retried, grants pages followed. Only funders that learned something are judged again.
  if (run.stage === "pages") {
    L.pages = run.stats.pages + 420; L.calls = run.stats.calls + 900; L.minutes = Math.round(run.stats.seconds / 60) + 40; let moved = 0, news = 0, shut = 0; counted();
    await each(run.cands.filter((c) => c.judged), 12, async (c) => {
      const n0 = c.facts.length, was = JSON.stringify(c.past), f = c.ein ? latest(c.ein) : undefined; if (f) { const here = localTo(f), good = here.filter(fits), all = f.grants.map((g) => g.amount); if (here.length !== c.past.local || good.length !== c.past.fitting) { c.past = { ...middle(good.length >= 3 ? good.map((g) => g.amount) : all), total: f.total, local: here.length, fitting: good.length }; c.facts = [...c.facts.filter((x) => x.from !== "return"), ...filed(f)]; c.found = [`Tax return shows ${good.length} grants to youth, school or sport groups in Santa Cruz or Monterey County`]; } }
      if (spent()) return; try { if (c.site && !c.facts.some((x) => x.from === "page" && x.kind !== "sponsor")) { try { const p = await page(c.site.replace(/^http:/, "https:")); c.read = c.read.filter((x) => x !== "none"); await digest(c, p); } catch (e) { c.unread = whyNot(e); await giving(c); } } await enter(c); } catch (e) { if (e instanceof Refused && /key|credit/.test(e.message)) throw e; say(`Could not reread ${c.name}: ${(e as Error).message}`); }
      if (c.unread) shut++; if (c.facts.length === n0 && JSON.stringify(c.past) === was) return; news += c.facts.length - n0; moved++; try { await judge(c); } catch (e) { say(`Could not judge ${c.name}: ${(e as Error).message}`); }
    });
    say(`Followed every site to its grants pages: ${news} new facts, ${moved} judged again, ${shut} sites that would not open`); run.stage = "settle"; save();
  }
  if (run.stage === "work") await Promise.all(Array.from({ length: 10 }, async () => { let idle = 0; while (!halt && idle < 240) { const f = next(); if (f) { idle = 0; await f(); if (run.steps.length % 5 === 0) save(); } else if (run.stop || !busy.size) return; else { idle++; await new Promise((r) => setTimeout(r, 1000)); } } }));
  if (halt) { save(); throw halt; } if (run.stage === "work") run.stop ||= "Nothing left that public pages could answer and that would change the order.";
  if (run.stage === "work") { await each(run.cands.filter((c) => !c.judged), 8, async (c) => { try { await judge(c); } catch { c.judged = 0; } }); say(run.stop); run.stage = "settle"; save(); }

  // The longlist joins here, so nothing below is done twice.
  if (o.hold && run.stage === "settle") return run;

  // Who RSF really knows, from its own pages, its people's other boards and its records. Warm links start here, not at the funder.
  if (run.stage === "settle" && !me.ties) {
    const seen = new Map<string, Page>(), open = async (us: string[]) => each(us.filter((u) => !seen.has(u)), 4, async (u) => { try { seen.set(u, await page(u)); } catch { /* counted in stats */ } }), inside = (p: Page) => p.links.map((l) => l.url.replace(/[#?].*$/, "").replace(/\/$/, "") + "/").filter((u) => host(u) === host(RSF.site) && !/\.(jpe?g|png|pdf|webp)\/$|\/(cart|login|wp-|feed|tag|author)/i.test(u));
    await open([RSF.site]); for (let hop = 0; hop < 2; hop++) await open([...new Set([...seen.values()].flatMap(inside))].slice(0, 70));
    const menu = new Set([...(seen.get(RSF.site)?.text ?? "").split("\n")].map((l) => l.trim()).filter((l) => l.length < 60)), parts: string[] = [""]; for (const p of seen.values()) { const t = p.text.split("\n").filter((l) => p.url === RSF.site || !menu.has(l.trim())).join("\n").slice(0, 9000); if (t.length < 80) continue; const s = `PAGE ${p.url}\n${t}\n\n`; if (parts.at(-1)!.length + s.length > 26_000) parts.push(""); parts[parts.length - 1] += s; }
    const ties: Tie[] = [], put = (t: Tie) => { if (t.name.length > 3 && !/reggie stephens foundation|^rsf\b/i.test(t.name) && !ties.some((x) => x.kind === t.kind && x.name.toLowerCase() === t.name.toLowerCase())) ties.push(t); }, squash = (x: string) => x.replace(/\s+/g, " ").toLowerCase();
    for (const t of o.known?.ties ?? []) put({ name: t.name, kind: "org", text: t.text, url: null, from: "records", sure: t.sure });
    await each(parts.filter(Boolean), 5, async (s) => { for (const x of list((await study(P.TIES, s, 4000).catch(() => ({}) as Raw)).ties)) { const name = str(x.name, 120), quote = str(x.quote, 400), text = str(x.text, 220), p = quote.length > 7 && squash(quote).includes(squash(name)) ? [...seen.values()].find((y) => squash(y.text).includes(squash(quote))) : undefined; if (p && text && x.close === true) put({ name, kind: x.kind === "person" ? "person" : "org", text, url: p.url, from: "site", sure: true }); } });
    for (const p of me.people) put({ name: p.name, kind: "person", text: `RSF lists ${p.name} as ${p.title}`, url: null, from: "site", sure: true });
    for (const p of ties.filter((t) => t.kind === "person" && /RSF lists|board|staff|advisor|director|coach|founder/i.test(t.text))) for (const b of boards.get(who(p.name)) ?? []) put({ name: b.org, kind: "org", text: `${p.name} of RSF has the same name as someone on its board`, url: b.url, from: "return", sure: false });
    me.ties = ties; say(`${seen.size} RSF pages read for ties: ${ties.filter((t) => t.kind === "org").length} groups and ${ties.filter((t) => t.kind === "person").length} people`); save();
  }
  if (run.stage === "settle") { const js = run.cands.filter((c) => c.judged); for (const c of js) { c.routes = routes(c); c.ratings.warm = warmth(c.routes, me.ties!.length); } const n = (w: string) => js.filter((c) => c.routes[0]?.way === w).length; rank(); say(`Warm links: ${n("direct")} direct, ${n("step")} one step away, ${js.length - n("direct") - n("step")} cold`); save(); }

  // 6. Close what the reading left open. A date, a first step or a way to word the ask is an answer, not a doubt.
  const brief = (c: Cand) => { const facts = telling(c.facts), lines = about.split("\n"); return `Today: ${today}\nNONPROFIT\n${lines.map((l, i) => `[r${i + 1}] ${l}`).join("\n")}\n\nFUNDER: ${c.name}${c.city ? `, ${c.city}` : ""} (${c.kind})\n${facts.map((f) => `[${f.id}] ${f.kind}${f.data.effect ? `, ${f.data.effect}` : ""}: ${f.text}${f.quote ? ` “${f.quote.slice(0, 280)}”` : ""}`).join("\n")}\nPossible introductions: ${c.routes.map((x) => x.note).join(" ") || "none found"}`; };
  /** The last word on one funder: seasons first, then its rules, then whether there is a door at all. */
  const close = (c: Cand) => { c.gates = guard({ ...c, gates: finish(windows(bare(c.gates), c.facts, today), c.facts, c.shut, c.pick ?? [], today, about) }, run.cands, about); };
  const settleOne = async (c: Cand) => { c.gates = bare(c.gates);
    for (const a of c.asks ?? []) if (!c.gates.some((g) => g.id === a.id)) c.gates.push({ id: a.id, rule: a.rule, state: "unresolved", reason: "Left open in RSF's own notes.", facts: [] });
    const shutBy = c.facts.find((f) => f.from === "return" && f.data.effect === "excludes")?.id, open = c.gates.filter((g) => g.state === "unresolved" || (g.state === "fail" && !(shutBy && g.facts.includes(shutBy)))); const dated = () => close(c); if (!open.length) return dated(); const facts = telling(c.facts), map = new Map(facts.map((f) => [f.id, f])), lines = about.split("\n"), mine = new Map(lines.map((l, i) => ["r" + (i + 1), l]));
    const base = brief(c);
    const r = list(await study(P.SETTLE, `${base}\n\nOPEN RULES\n${open.map((g, i) => `${i + 1}. ${g.rule}. ${g.reason}${g.state === "fail" ? " [now no]" : ""}${g.id ? " [written by RSF]" : ""} (${g.facts.join(", ") || "no fact cited"})`).join("\n")}`, 3500).then((x) => x.answers)), got = open.map((g, i) => ({ g, now: settle(g, r.find((x) => Number(x.n) === i + 1) ?? {}, map, mine, today) }));
    const firm = got.map((x, i) => ({ ...x, i })).filter((x) => x.now && x.now.how !== "date"), second = firm.length ? await study(P.SETTLED, `${base}\n\nANSWERS\n${firm.map((x) => `${x.i + 1}. Rule: ${x.g.rule}. Answer: ${x.now!.how === "shape" ? "yes, by what it asks for" : x.now!.how === "step" ? "something to do first" : x.now!.state === "pass" ? "yes" : x.now!.state === "fail" ? "no" : "open"}, ${x.now!.reason}${x.now!.step ? ` To do: ${x.now!.step}` : ""} (${x.now!.facts.join(", ")})`).join("\n")}`, 1500) : {}, wrong = new Set(list(second.wrong).map((x) => Number(x.n))), part = new Set(list<unknown>(second.part).map(Number));
    c.gates = c.gates.flatMap((g): Gate[] => { const i = open.indexOf(g); if (i < 0) return [g]; const now = got[i].now; if (part.has(i + 1) && now && now.state !== "pass") { const a = aside(now); return a ? [a] : []; } if (!now) return g.id ? [{ ...g, how: "ask" }] : []; return [wrong.has(i + 1) ? (g.state === "fail" ? g : reopen(g)) : now]; }); const knows = c.routes.some((x) => x.way === "direct" && x.state === "documented"); c.gates = distinct(c.gates.map((g) => (knows && g.how === "invited" ? aside(g)! : g))); dated();
  };
  if (run.stage === "settle") {
    const all = run.cands.filter((c) => c.judged), count = () => all.flatMap((c) => c.gates).length, was = all.flatMap((c) => c.gates.filter((g) => g.state === "unresolved")).length, before = count() + all.flatMap((c) => c.asks ?? []).length; await each(all, 10, async (c) => { for (let i = 0; i < 2; i++) try { await settleOne(c); return; } catch (e) { if (e instanceof Refused && /key|credit/.test(e.message)) throw e; if (i) say(`Could not settle ${c.name}: ${(e as Error).message}`); } });
    const n = (f: (g: Gate) => boolean) => all.flatMap((c) => c.gates).filter(f).length, s = (run.settled = { met: n((g) => g.how === "proof" && g.state === "pass") + n((g) => g.how === "shape"), dated: n((g) => g.how === "date"), step: n((g) => g.how === "step"), closed: n((g) => g.state === "fail" && !!g.how), dropped: 0, ask: n((g) => g.state === "unresolved") }); s.dropped = before - count(); rank();
    say(`${was} open rules: ${s.met} met, ${s.dated} have a date, ${s.step} are a first step, ${s.closed} close the door, ${s.dropped} were never rules, ${s.ask} need a person`); run.stage = "audit"; save();
  }

  // 7. A skeptic reads every likely winner again. What it finds goes back through step 6, until it finds nothing.
  if (run.stage === "audit") {
    for (const c of run.cands) if (c.judged) close(c);
    let look = rank().filter((c) => c.lane !== "blocked").filter((c, i) => i < 30 || !!c.org), found = 0; const before = new Map(look.map((c) => [c.id, c.lane])), n = look.length;
    for (let round = 0; round < 3 && look.length; round++) {
      const again: Cand[] = []; await each(look, 10, async (c) => { const facts = telling(c.facts); if (!facts.length) return;
        const r = await study(P.AUDIT, `${brief(c)}\n\nALREADY DEALT WITH\n${c.gates.map((g) => `- ${g.rule}: ${g.state === "pass" ? "fine" : g.state === "fail" ? "no" : "open"}. ${g.reason} ${g.step ?? ""}`).join("\n") || "nothing"}`, 1500).catch(() => ({}) as Raw), add = admit(list(r.missed), c.gates, new Map(facts.map((f) => [f.id, f])));
        if (!add.length) return; found += add.length; c.gates.push(...add); try { await settleOne(c); } catch (e) { say(`Could not settle ${c.name}: ${(e as Error).message}`); } again.push(c); });
      rank(); look = again.filter((c) => c.lane !== "blocked");
    }
    // Parents and branches are judged in any order, so this runs once more when all are done.
    for (const c of run.cands) if (c.judged) close(c); rank();
    say(`Audit of ${n} likely winners: ${found} missed rules sent back, ${[...before].filter(([id, l]) => run.cands.find((c) => c.id === id)!.lane !== l).length} changed status`); run.stage = "strategy"; save();
  }

  /** Every year on file, not only the last, so an event can be seen growing or fading. */
  const results = () => eventsOf(neighbours.filter((f) => f.type === "990").flatMap((f) => (refs.get(f.ein) ?? []).slice(0, 4).map((ref) => ({ name: nice(f.name), ein: f.ein, ref })))), around = async () => { Object.assign(L, { pages: Math.max(L.pages, run.stats.pages + 1500), calls: Math.max(L.calls, run.stats.calls + 3000), minutes: Math.max(L.minutes, Math.round(run.stats.seconds / 60) + 60) }); const local = neighbours.map((f) => ({ ...f, name: nice(f.name) })); run.help = await resources({ me, about, wants, wish, today, groups: local, page, say }); save(); run.nearby = await nearby({ me, about, wants, today, order: rank(), groups: local, held: await results(), page, say, telling }); };
  // Public money, sponsors, employee giving and national programs. On their own too, because they change on different days.
  const beyond = async () => { Object.assign(L, { pages: Math.max(L.pages, run.stats.pages + 900), calls: Math.max(L.calls, run.stats.calls + 900), minutes: Math.max(L.minutes, Math.round(run.stats.seconds / 60) + 40) }); run.channels = await channels({ me, about, wants, wish, today, groups: neighbours, page, say, cands: run.cands, gatherings: run.nearby?.gatherings ?? [] }); save(); };
  // One need at a time, or a problem RSF wrote. The rest of the round stays as it was.
  if (run.stage === "needs") { Object.assign(L, { pages: Math.max(L.pages, run.stats.pages + 1200), calls: Math.max(L.calls, run.stats.calls + 1500), minutes: Math.max(L.minutes, Math.round(run.stats.seconds / 60) + 60) }); const f = await resources({ me, about, wants, wish, today, groups: neighbours.map((g) => ({ ...g, name: nice(g.name) })), page, say }, !!o.problemsOnly); run.help = o.problemsOnly && run.help ? { ...run.help, list: [...run.help.list.filter((h) => !h.for), ...f.list], passed: [...run.help.passed, ...f.passed], asked: f.asked } : f; run.stage = "done"; run.ended = new Date().toISOString(); save(); return run; }
  if (run.stage === "channels") { await beyond(); run.stage = "done"; run.ended = new Date().toISOString(); save(); return run; }
  // Local news and local events, on their own. The rest of the round stays as it was.
  if (run.stage === "nearby") { await around(); run.stage = "done"; run.ended = new Date().toISOString(); save(); return run; }

  // 8. What could RSF do to become a strong candidate? Every idea is researched and argued against, and most are dropped.
  if (run.stage === "strategy") {
    if (!run.nearby) await around(); if (!run.channels) await beyond();
    for (const c of run.cands) if (c.judged && !c.routes.some((l) => l.way !== "lead")) { c.routes = routes(c); c.ratings.warm = warmth(c.routes, me.ties?.length ?? 0); }
    // Older rounds kept people who work somewhere else, single pupils and dates that only promise news.
    for (const c of run.cands) { Object.assign(c, sound(c.name, c.facts, c.gates)); if (c.dossier?.person && !c.facts.some((f) => f.kind === "contact" && f.data.name === c.dossier!.person!.name)) c.dossier.person = null; }
    Object.assign(L, { pages: Math.max(L.pages, run.stats.pages + 260), calls: Math.max(L.calls, run.stats.calls + 420) });
    const gifts = [...givers, ...others, ...near].flatMap((x) => { const f = latest(x.ein); return f ? localTo(f).map((g) => ({ funder: nice(f.name), to: g.to, amount: g.amount, year: f.period.slice(0, 4), purpose: g.purpose, url: filingUrl(f.ein), here: true })) : []; });
    // What fundraisers really earn here, from the event pages of neighbours' tax returns.
    const revenue = new Map(neighbours.map((f) => [nice(f.name), f.revenue])); run.events = eventTable(newest(await results()).map((h) => ({ ...h, size: revenue.get(h.org) ?? null })));
    const pay = run.cands.filter((c) => c.judged && c.ein && latest(c.ein)), older = (ein: string) => { const f = latest(ein)!; return refs.get(ein)?.find((r) => r.period < f.period.slice(0, 7).replace("-", "")); }, past = await readFilings(pay.flatMap((c) => older(c.ein!)?.id ?? []), say), twoYears = Object.fromEntries(pay.flatMap((c) => { const o = older(c.ein!), b = o && past.get(o.id), h = b && habits(latest(c.ein!)!, b); return h ? [[c.id, h]] : []; }));
    const found = await strategy({ events: run.events, running: running(run.nearby), wants, habits: twoYears, me, about, today, order: rank(), groups: neighbours, gifts, telling, page, digest, say, filing: filingUrl, reviews: (run.reviews ??= {}), resettle: async (c) => { try { await settleOne(c); } catch (e) { say(`Could not settle ${c.name}: ${(e as Error).message}`); } } });
    run.opps = found.opps; run.signals = found.signals; rank(); if (o.ideasOnly) { run.stage = "done"; run.ended = new Date().toISOString(); save(); return run; } run.stage = "donors"; save();
  }

  // Writes the first messages again and touches nothing else.
  if (run.stage === "notes") { const moved = await rightContact((run.opps ?? []).filter((o) => o.verdict !== "drop"), run.cands); if (moved) say(`${moved} first questions now go to the person or office the second reader named`); const fixed = await sayTrue((run.opps ?? []).filter((o) => o.verdict !== "drop"), me); if (fixed) say(`${fixed} plans no longer state what the second reader could not back up`); const said = await sayThey((run.opps ?? []).filter((o) => o.verdict !== "drop")); if (said) say(`${said} lines no longer guess he or she`); const n = await writeNotes((run.opps ?? []).filter((o) => o.verdict !== "drop"), run.cands, me, today); say(`${n} first messages written again`); run.stage = "done"; run.ended = new Date().toISOString(); save(); return run; }

  // Reads what is new about funders that already have ideas, and leaves the ideas alone.
  if (run.stage === "signals") {
    Object.assign(L, { pages: Math.max(L.pages, run.stats.pages + 260), calls: Math.max(L.calls, run.stats.calls + 300) }); const had = (run.signals ??= {}); let fresh = 0;
    await each(run.cands.filter((c) => had[c.id]), 6, async (c) => { try { const now = await signalsFor(c, page), old = had[c.id], add = now.filter((s) => !old.some((x) => x.quote === s.quote || x.text === s.text || (x.kind === "milestone" && s.kind === "milestone"))); fresh += add.length; had[c.id] = [...old, ...add]; } catch (e) { say(`No signals for ${c.name}: ${(e as Error).message}`); } });
    say(`Signals read again: ${fresh} new`); run.stage = "done"; run.ended = new Date().toISOString(); save(); return run;
  }

  // 9. People who already give to young people here, only from giving they made public. Never on the course shortlist: that one is for organizations.
  if (run.stage === "donors") {
    Object.assign(L, { pages: Math.max(L.pages, run.stats.pages + 400), calls: Math.max(L.calls, run.stats.calls + 500) }); const inside = (me.ties ?? []).filter((t) => t.kind === "person" && /RSF lists|board|staff|advis|director|coach|founder/i.test(t.text)).map((t) => t.name);
    const known = new Set(L0.map((x) => entityKey(x.name)));
    try { run.donors = await donorsOf({ givers: givers.flatMap((x) => latest(x.ein) ?? []), groups: [...peers(), ...neighbours.filter((f) => f.website && (f.revenue ?? 0) > 250_000).sort((a, b) => (b.revenue ?? 0) - (a.revenue ?? 0))].filter((f, i, a) => !/school|academy|\bpta\b|booster|college|church/i.test(f.name) && a.findIndex((y) => y.ein === f.ein) === i).slice(0, 130), isGroup: (n) => { const k = entityKey(n); return known.has(k) || [...known].some((y) => k.length > 6 && y.startsWith(k + " ")); }, mine: [...me.people.map((p) => p.name), ...inside], ties: me.ties ?? [], boards, page, say, refuse: (w) => { const k = `donor: ${w}`; run.stats.refused[k] = (run.stats.refused[k] ?? 0) + 1; } }); } catch (e) { if (e instanceof Refused && /key|credit/.test(e.message)) { save(); throw e; } say(`No donors this time: ${(e as Error).message}`); }
    if (o.donorsOnly) { run.stage = "done"; run.ended = new Date().toISOString(); save(); return run; } run.stage = "dossiers"; save();
  }

  // 10. A file on each of the leaders, checked against its own evidence.
  if (run.stage === "dossiers") { await each(rank().filter((c) => c.lane !== "blocked").filter((c, i) => i < 12 || !!c.org), 8, async (c) => { try { c.dossier = await dossier(c); } catch (e) { say(`No dossier for ${c.name}: ${(e as Error).message}`); } }); run.stage = "course"; save(); }

  // 11. The course files that rest on this research.
  if (run.stage === "course") {
    const peers = neighbours.filter((f) => /youth|sport|athlet|girls|boys|football|soccer|basketball|running|recreation|mentor/i.test(f.name + " " + f.mission) && !!f.mission).sort((a, b) => Number(/football|girls|sport|athlet/i.test(b.name + b.mission)) - Number(/football|girls|sport|athlet/i.test(a.name + a.mission)) || (a.revenue ?? 0) - (b.revenue ?? 0)).slice(0, 40);
    const filings = async (names: string[]) => { const eins = new Set(names.flatMap((n) => L0.find((x) => entityKey(x.name) === entityKey(n))?.ein ?? [])), r = filingsByEin(eins), got = await readFilings([...r.values()].flatMap((x) => x[0]?.id ?? []), say); return [...got.values()]; };
    try { run.course = await courseDrafts({ run, me, about, known: o.known ?? null, page, peers, filings, say, leaders: rank().filter((c) => c.lane !== "blocked") }); } catch (e) { if (e instanceof Refused && /key|credit/.test(e.message)) { save(); throw e; } say(`Course files not written: ${(e as Error).message}`); }
    if (run.stats.misses) say(`Pages not read: ${Object.entries(run.stats.misses).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} × ${k.replace(/\.$/, "")}`).join("; ")}`); run.stage = "done"; run.ended = new Date().toISOString(); run.cands = rank(); say("Done"); save(); }
  return run;

  async function dossier(c: Cand): Promise<Dossier> {
    const size = sizeOf(c.facts, new Set(c.shut), c.past, c.pick), facts = telling(c.facts), ids = new Set(facts.map((f) => f.id)), people = facts.filter((f) => f.kind === "contact"), groups = [...new Set([...me.partners, ...(c.ein && latest(c.ein) ? localTo(latest(c.ein)!).filter(fits).map((g) => g.to) : []), ...neighbours.filter((f) => /football|girls|athlet|sport|recreation|running/i.test(f.name + f.mission)).slice(0, 18).map((f) => f.name)])].slice(0, 34);
    const source = [about, ...me.needs.map((n) => `${n.title}. ${n.why}`), c.name, c.city, size.text, size.basis, ...facts.map((f) => `${f.text} ${f.quote} ${Object.values(f.data).join(" ")}`), ...c.routes.map((r) => r.note), ...groups, ...c.gates.map((g) => `${g.rule} ${g.reason} ${g.step ?? ""} ${g.day ? new Date(g.day + "T12:00:00Z").toDateString() + " " + new Date(g.day + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : ""}`), new Date().getFullYear()].join("\n");
    const user = `NONPROFIT\n${about}\nNeeds:\n${me.needs.map((n) => `- ${n.title}: ${n.why}`).join("\n")}\n\nFUNDER: ${c.name}, ${c.city}\nRealistic size: ${size.text}. ${size.basis}\nStill open: ${c.gates.filter((g) => g.state === "unresolved").map((g) => g.rule).join("; ") || "nothing"}\nSettled: ${c.gates.filter((g) => g.how && g.state === "pass").map((g) => `${g.rule}: ${g.step || g.reason}${g.day ? ` (${g.edge} ${g.day}${g.sure ? "" : ", expected"})` : ""}`).join("; ") || "nothing"}\nFacts:\n${facts.map((f) => `[${f.id}] ${f.kind}: ${f.text}${f.quote ? ` “${f.quote.slice(0, 300)}”` : ""}`).join("\n")}\nIntroductions to check: ${c.routes.map((r) => r.note).join(" ") || "none"}\nLocal groups: ${groups.join(", ")}`;
    let extra = "", best: Dossier | null = null, low = 99;
    for (let i = 0; i < 3; i++) {
      const r = await study(P.DOSSIER, user + extra, 4000), a = (r.ask ?? {}) as Raw, p = r.person as Raw | null, hit = p && people.find((f) => who(f.data.name!) === who(str(p.name)));
      const d: Dossier = { profile: str(r.profile), why_now: str(r.why_now, 400), framing: str(r.framing), need: str(r.need, 120), ask: { first: str(a.first, 300), money: str(a.money, 80), basis: str(a.basis, 300) }, person: hit ? { name: hit.data.name!, title: hit.data.title!, email: hit.data.email, url: hit.url, why: str(p!.why, 600) } : null, actions: list<string>(r.actions).map((x) => str(x, 200)).filter(Boolean).slice(0, 4), unsure: list<string>(r.unsure).map((x) => str(x, 200)).filter(Boolean).slice(0, 5),
        ideas: list(r.ideas).slice(0, 2).map((x) => ({ title: str(x.title, 100), what: str(x.what, 500), builds_on: str(x.builds_on, 100), with: list<string>(x.with).filter((g) => groups.includes(g)), effort: str(x.effort, 10), costs: list<string>(x.costs).map((y) => str(y, 100)).slice(0, 6), precedent: str(x.precedent, 250), risk: str(x.risk, 250) })), warnings: [] };
      const words = [d.profile, d.why_now, d.framing, d.ask.first, d.ask.money, d.ask.basis, d.person?.why ?? "", ...d.actions, ...d.unsure, ...d.ideas.flatMap((x) => [x.title, x.what, x.precedent, x.risk])].join("\n"), cited = [...words.matchAll(/\b[ft][0-9a-f]{7}\b/g)].map((m) => m[0]), wrong = cited.filter((x) => !ids.has(x)), bare = words.replace(/\[[^\]]*\]/g, " "), bad = invented(source, bare).filter((x) => (/\d/.test(x) || x.length > 3) && bare.split(new RegExp(`(?:^|[\\n.!?:“"]\\s*)${x} RSF`)).length - 1 < bare.split(x).length - 1);
      d.warnings = [...new Set([...bad.map((x) => `“${x}” is not in the evidence`), ...wrong.map((x) => `cites ${x}, which does not exist`)])]; const quoted = facts.filter((f) => cited.includes(f.id)).map((f) => `[${f.id}] ${f.text} ${f.quote ? `“${f.quote}”` : ""}`).join("\n"), wrong2 = list(await study(P.CHECK, `Today: ${new Date().toISOString().slice(0, 10)}\nABOUT THE NONPROFIT\n${about}\n\nEVIDENCE\n${quoted}\n\nBRIEFING\n${words}`, 1500).then((x) => x.wrong, () => [])).map((x) => ({ s: str(x.sentence, 800), why: str(x.why, 200) })).filter((x) => x.s.length > 15 && words.includes(x.s));
      const cut = (t: string) => without(t, wrong2.map((x) => x.s)); d.profile = cut(d.profile); d.why_now = cut(d.why_now); d.framing = cut(d.framing); d.actions = d.actions.map(cut).filter(Boolean); if (d.person) d.person.why = cut(d.person.why); run.stats.cut = (run.stats.cut ?? 0) + wrong2.length;
      const loss = d.warnings.length + wrong2.length; if (!best || loss < low) { best = d; low = loss; } if (!loss && d.profile) break;
      extra = `\n\nYour last answer used things that are not in the evidence: ${[...bad, ...wrong].slice(0, 12).join(", ") || "nothing by name"}. Leave them out.${wrong2.length ? `\nThese sentences did not match their evidence:\n${wrong2.map((x) => `- ${x.s} (${x.why})`).join("\n")}` : ""}`;
    }
    return best!;
  }
}
const JUNK = /paypal|venmo|onelink|linktr|bit\.ly|facebook|instagram|twitter|x\.com|youtube|tiktok|linkedin|amazon\.com\/|google\.com\/(maps|forms)|docs\.google|eventbrite|gofundme/i;
const nice = (s: string) => s.replace(/-([a-z])/g, (_, x) => "-" + x.toUpperCase()).replace(/\b(Vp|Svp|Evp|Ed)\b/g, (x) => x.toUpperCase());
const seenAt = new Map<string, number>(), tried = new Map<string, number>();
export type { Ref };
