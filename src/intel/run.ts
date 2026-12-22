/**
 * Research that starts from RSF's own public pages and ends with a ranked, sourced list of funders.
 * It never opens the workbook or the records in the app, so its results can be compared with them fairly.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { checked, conflicts, middle, proven, score, sizeOf, without, worth, type Fact, type Gate, type Objective, type Rated, type Raw, type Topic } from "@/domain/facts";
import { invented } from "@/domain/letter";
import { domainOf, entityKey, host } from "@/domain/research";
import { Refused } from "@/db/refused";
import { LIVE } from "@/research/providers";
import { MODEL, study, usage } from "./ai";
import { ensureLists, filingUrl, filingsByEin, listed, readFilings, title, type Filing, type Ref } from "./irs";
import * as P from "./prompts";
import { promising, readPage, type Link, type Page, type Topic as PageTopic } from "./site";

const COAST = "Santa Cruz,Aptos,Capitola,Soquel,Scotts Valley,Watsonville,Felton,Ben Lomond,Boulder Creek,Freedom,Live Oak,Davenport,La Selva Beach,Monterey,Salinas,Seaside,Marina,Sand City,Pacific Grove,Carmel,Carmel by the Sea,Carmel Valley,Pebble Beach,Castroville,Pajaro,Moss Landing,Soledad,King City,Gonzales,Greenfield,Del Rey Oaks".split(",").map((x) => x.toLowerCase());
export const local = (city: string) => COAST.includes(city.toLowerCase().replace(/-/g, " ").replace(/[^a-z ]/g, "").trim());
export const FITS = /youth|boys|girls|athlet|sport|football|soccer|basketball|baseball|little league|recreation|scholar|school|education|college|student|kids|child|teen|ymca|after.?school|mentor|workforce|career|pop warner|police activities/i;
export type Known = { title: string; why: string; purpose: string; quote: string };
export type Profile = { name: string; ein: string; facts: string[]; programs: { name: string; what: string; quote: string }[]; partners: string[]; people: { name: string; title: string }[]; needs: Known[]; pages: string[] };
export type Route = { path: string[]; state: "documented" | "possible"; note: string; urls: string[] };
export type Dossier = { profile: string; why_now: string; framing: string; need: string; ask: { first: string; money: string; basis: string }; person: { name: string; title: string; why: string; email?: string; url: string } | null; actions: string[]; unsure: string[]; ideas: { title: string; what: string; builds_on: string; with: string[]; effort: string; costs: string[]; precedent: string; risk: string }[]; warnings: string[] };
export type Cand = {
  id: string; name: string; kind: "foundation" | "company" | "agency"; ein: string | null; city: string; site: string | null; found: string[]; period: string | null; preselected: boolean;
  past: { count: number; median: number | null; low: number | null; high: number | null; total: number; local: number; fitting: number }; facts: Fact[]; ratings: Record<string, Rated>; gates: Gate[]; shut: string[]; pick?: string[]; case: string; against: string; routes: Route[];
  points: number; lane: "eligible" | "provisional" | "blocked"; seed: number; judged: number; links: Link[]; read: string[]; dossier: Dossier | null;
};
export type Step = { at: number; org: string; topic: string; question: string; why: string; did: string; got: string; value: number };
export type Run = { id: string; started: string; ended: string | null; stage: string; profile: Profile | null; cands: Cand[]; objectives: Objective[]; steps: Step[]; log: string[]; stats: { funders: number; returns: number; localGivers: number; pages: number; failed: number; proposed: number; refused: Record<string, number>; citedAway: number; cut?: number; seconds: number; calls: number; input: number; output: number; model: string }; stop: string; limits: Limits };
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

export async function research(o: { limits?: Partial<Limits>; resume?: Run; log?: (s: string) => void } = {}): Promise<Run> {
  const t0 = Date.now(), before = o.resume?.stats.seconds ?? 0, L = { ...LIMITS, ...o.limits }, u0 = { ...usage };
  const run: Run = o.resume ?? { id: new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-"), started: new Date().toISOString(), ended: null, stage: "start", profile: null, cands: [], objectives: [], steps: [], log: [], stats: { funders: 0, returns: 0, localGivers: 0, pages: 0, failed: 0, proposed: 0, refused: {}, citedAway: 0, seconds: 0, calls: 0, input: 0, output: 0, model: MODEL() }, stop: "", limits: L };
  const c0 = { calls: run.stats.calls, input: run.stats.input, output: run.stats.output };
  const tick = () => { run.stats.seconds = before + Math.round((Date.now() - t0) / 1000); run.stats.calls = c0.calls + usage.calls - u0.calls; run.stats.input = c0.input + usage.input - u0.input; run.stats.output = c0.output + usage.output - u0.output; };
  const save = () => { tick(); fs.mkdirSync(HOME, { recursive: true }); const f = path.join(HOME, `${run.id}.json`); fs.writeFileSync(f + ".part", JSON.stringify(run)); fs.renameSync(f + ".part", f); };
  const say = (s: string) => { tick(); const l = `${run.stats.seconds}s ${s}`; run.log.push(l); o.log?.(l); };
  const spent = () => { tick(); return run.stats.calls >= L.calls ? "Reached the AI limit." : run.stats.pages >= L.pages ? "Reached the page limit." : run.stats.seconds >= L.minutes * 60 ? "Reached the time limit." : ""; };
  const page = async (url: string): Promise<Page> => { run.stats.pages++; try { const p = await readPage(url); if (p.text.length < 150) throw new Error("almost no readable text"); return p; } catch (e) { run.stats.failed++; throw e; } };
  const keep = (raw: Raw[], p: Page, into: Fact[]) => { let n = 0; for (const r of raw) { run.stats.proposed++; const v = proven(r, p, "f" + sha(p.url, r.quote, r.kind, r.text).slice(0, 7)); if ("why" in v) { const k = v.why.replace(/number \S+/, "a number"); run.stats.refused[k] = (run.stats.refused[k] ?? 0) + 1; } else if (!into.some((f) => f.id === v.fact.id || (f.quote === v.fact.quote && f.kind === v.fact.kind && f.text === v.fact.text))) { into.push(v.fact); n++; } } return n; };

  // 1. Who RSF is, from its own pages and the IRS list.
  if (!run.profile) {
    const home = await page(RSF.site), more = home.links.filter((l) => host(l.url) === host(RSF.site) && !/\.(jpe?g|png|pdf)|\/(cart|login)/i.test(l.url)).filter((l, i, a) => a.findIndex((x) => x.url.replace(/\/$/, "") === l.url.replace(/\/$/, "")) === i).slice(0, 9), pages = [home];
    await each(more, 4, async (l) => { try { pages.push(await page(l.url)); } catch { /* counted in stats */ } });
    const text = pages.map((p) => `PAGE ${p.url}\n${p.text.slice(0, 7000)}`).join("\n\n"), r = await study(P.PROFILE, text.slice(0, 45_000)), all = pages.map((p) => p.text).join("\n"), flat = (x: string) => x.replace(/\s+/g, " ").toLowerCase(), ok = (q: unknown) => str(q).length > 5 && flat(all).includes(flat(str(q)));
    await ensureLists(say); const irs = listed().find((x) => x.ein === RSF.ein);
    run.profile = { name: "Reggie Stephens Foundation", ein: RSF.ein, pages: pages.map((p) => p.url), programs: list<Raw>(r.programs).filter((x) => ok(x.quote)).map((x) => ({ name: str(x.name), what: str(x.what), quote: str(x.quote) })), partners: list<Raw>(r.partners).filter((x) => ok(x.name)).map((x) => str(x.name)), people: list<Raw>(r.people).filter((x) => ok(x.name)).map((x) => ({ name: str(x.name), title: str(x.title) })), needs: list<Raw>(r.needs).filter((x) => ok(x.quote)).map((x) => ({ title: str(x.title), why: str(x.why), purpose: str(x.purpose), quote: str(x.quote) })),
      facts: [irs ? `Registered 501(c)(3) public charity since ${irs.ruling.slice(0, 4)}, EIN 82-3969806, based in ${irs.city === "SANTA CRUZ" ? "Santa Cruz" : irs.city}, California (IRS list).` : "", "Files the short IRS return for small nonprofits, so its yearly revenue is not published there."].filter(Boolean) };
    say(`Read ${pages.length} RSF pages: ${run.profile.programs.length} programs, ${run.profile.partners.length} partners, ${run.profile.needs.length} needs`); run.stage = "filings"; save();
  }
  const me = run.profile!, about = [...me.facts, ...me.programs.map((p) => `Runs ${p.name}: ${p.what} (“${p.quote}”)`), me.partners.length ? `Names these partners on its site: ${me.partners.join(", ")}.` : "", me.people.length ? `People: ${me.people.map((p) => `${p.name}, ${p.title}`).join("; ")}.` : "", "Budget, audited accounts and number of residents served by county are not public."].filter(Boolean).join("\n");

  // 2. Follow the money: who already pays for youth work on this coast.
  await ensureLists(say); const L0 = listed(), byEin = new Map(L0.map((x) => [x.ein, x])), givers = L0.filter((x) => ["02", "03", "04"].includes(x.foundation) || /^T/.test(x.ntee)), near = L0.filter((x) => local(x.city) && !/^[TX]/.test(x.ntee) && !givers.includes(x));
  const refs = filingsByEin(new Set([...givers, ...near].map((x) => x.ein))), ids = (at: number, skip?: Map<string, Filing>) => [...refs.values()].filter((r) => !skip || !r.slice(0, at).some((y) => skip.has(y.id))).flatMap((r) => r[at]?.id ?? []), returns = await readFilings(ids(0), say);
  for (const [k, v] of await readFilings(ids(1, returns), say)) returns.set(k, v);
  const latest = (ein: string) => refs.get(ein)?.map((r) => returns.get(r.id)).find((f) => !!f);
  run.stats.funders = givers.length; run.stats.returns = returns.size;
  // A race or a club that hands out grants is a funder too, whatever the IRS filed it under.
  const localTo = (f: Filing) => f.grants.filter((g) => g.state === "CA" && local(g.city)), fits = (g: { to: string; purpose: string }) => FITS.test(g.to + " " + g.purpose);
  const others = near.filter((x) => { const f = latest(x.ein); return !!f && localTo(f).filter((g) => entityKey(g.to) !== entityKey(f.name)).length >= 4; });
  const neighbours = near.map((x) => latest(x.ein)).filter((f): f is Filing => !!f);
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
  const blank = (x: Pick<Cand, "id" | "name" | "kind" | "city" | "site"> & Partial<Cand>): Cand => ({ ein: null, found: [], period: null, preselected: false, past: { ...middle([]), total: 0, local: 0, fitting: 0 }, facts: [], ratings: {}, gates: [], shut: [], case: "", against: "", routes: [], points: 0, lane: "provisional", seed: 0, judged: 0, links: [], read: [], dossier: null, ...x });
  if (run.stage === "filings") {
    const community = (f: Filing) => local(f.city) && f.attached && /^T3/.test(byEin.get(f.ein)?.ntee ?? ""), seeds = [...givers, ...others].flatMap((x): Cand[] => {
      const f = latest(x.ein); if (!f || x.ein === RSF.ein) return []; const here = localTo(f), good = here.filter(fits); if (!here.length && !(local(f.city) && f.total > 25_000) && !community(f)) return []; run.stats.localGivers++;
      const all = f.grants.map((g) => g.amount), m = middle(good.length >= 3 ? good.map((g) => g.amount) : all), seed = Math.log2(1 + good.length) * 2.2 + Math.log2(1 + here.length) + (local(f.city) ? 2.5 : 0) + (m.median && m.median >= 2500 && m.median <= 150_000 ? 1.5 : 0) + (f.preselected ? -3.5 : 1) + (f.website ? 1 : 0) + (f.total > 100_000 ? 1 : 0) + (f.attached && local(f.city) ? Math.max(0, Math.log10((community(f) ? f.expenses ?? f.total : f.total) + 1) - 3) * 2 : 0) - (/donor.?advised|charitable gift fund|national philanthropic|jewish|church|ministr/i.test(f.name) ? 4 : 0);
      return [blank({ id: "ein-" + f.ein, name: f.name.replace(/(foundation|fund|trust)\s+c\/?o\s.*$/i, "$1"), kind: "foundation", ein: f.ein, city: `${f.city}, ${f.state}`, site: f.website, found: [good.length ? `Tax return shows ${good.length} grants to youth, school or sport groups in Santa Cruz or Monterey County` : here.length ? `Tax return shows ${here.length} grants in Santa Cruz or Monterey County` : "Local foundation. Its grant list is in an attachment"], period: f.period, preselected: f.preselected, past: { ...m, total: f.total, local: here.length, fitting: good.length }, facts: filed(f), seed: Math.round(seed * 10) / 10 })];
    }).sort((a, b) => b.seed - a.seed);
    // Clubs, races and hospitals that also give get their own few places, so they never push out a real grantmaker.
    const side = new Set(others.map((x) => x.ein));
    // Foundations that only give to groups they pick are kept, but only the ones an introduction could open.
    run.cands = [...seeds.filter((c) => !c.preselected && !side.has(c.ein!)).slice(0, L.seeds), ...seeds.filter((c) => side.has(c.ein!) && c.past.fitting >= 4).slice(0, 6), ...seeds.filter((c) => c.preselected && c.past.fitting >= 3).slice(0, 8)];
    say(`${givers.length} California grantmakers, ${run.stats.localGivers} give on this coast. Kept ${run.cands.length}`); run.stage = "sponsors"; save();
  }

  // 3. Who sponsors the neighbours: businesses never show up in grant returns.
  if (run.stage === "sponsors") {
    const peers = neighbours.filter((f) => f.website && /youth|sport|athlet|girls|boys|kids|football|soccer|running|surf|aquatic|play|recreation|mentor|scholar/i.test(f.name + " " + f.mission) && (f.revenue ?? 0) > 40_000).sort((a, b) => (/football|girls|sport|athlet|running|soccer|surf/i.test(b.name + b.mission) ? 1 : 0) - (/football|girls|sport|athlet|running|soccer|surf/i.test(a.name + a.mission) ? 1 : 0) || (b.revenue ?? 0) - (a.revenue ?? 0)).slice(0, 60), seen: { f: Fact; site: string | null }[] = [];
    await each(peers, 16, async (f) => { if (spent()) return; try {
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
    say(`Read ${peers.length} neighbour sites, ${seen.length} sponsor mentions: ${added} businesses added, ${joined} matched a funder already found`); run.stage = "search"; save();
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
  const rank = () => { for (const c of run.cands) if (c.judged) { const s = score({ ratings: c.ratings, gates: c.gates, contact: c.facts.some((f) => f.kind === "contact"), howToApply: c.facts.some((f) => f.kind === "apply" && f.from === "page"), dated: c.facts.some((f) => f.kind === "deadline" && f.data.day && f.data.day >= new Date().toISOString().slice(0, 10)) }); c.points = s.points; c.lane = s.lane; } else c.points = c.seed; return [...run.cands].sort((a, b) => Number(!!b.judged) - Number(!!a.judged) || b.points - a.points); };
  const answered = (c: Cand, t: Topic) => ({ rules: c.preselected || c.facts.some((f) => f.from === "page" && f.kind === "rule"), size: c.past.count >= 3 || c.facts.some((f) => f.kind === "amount" && ["range", "program_cap"].includes(f.data.amount!)), who: c.facts.some((f) => f.kind === "contact" && f.from === "page"), when: c.facts.some((f) => f.kind === "deadline" || (f.kind === "apply" && /any time|rolling|year.round|ongoing|no deadline/i.test(f.quote))), history: c.past.local > 0 || c.facts.filter((f) => f.kind === "award").length > 1, ask: true })[t];
  const Q: Record<Topic, [string, string]> = { rules: ["Who can apply, and what do they refuse to fund?", "A no here ends the conversation"], size: ["What does one grantee usually get?", "Sets a realistic ask"], who: ["Which person handles this?", "A name beats an inbox"], when: ["When can we apply?", "Decides whether this is for now or later"], history: ["Whom have they paid near here?", "Past gifts show what they really fund"], ask: ["", ""] };
  const DO: Record<Topic, PageTopic> = { rules: "rules", size: "size", who: "who", when: "when", history: "history", ask: "rules" };
  const plan = () => { const order = rank(); for (const [i, c] of order.entries()) { if (i >= 24 && c.judged) continue; for (const t of ["rules", "size", "who", "when", "history"] as Topic[]) { const id = c.id + "/" + t; let x = run.objectives.find((y) => y.id === id); if (!x) run.objectives.push((x = { id, org: c.id, topic: t, question: Q[t][0], why: Q[t][1], value: 0, tries: 0, state: "open", origin: "gap" })); if (x.state === "open" && answered(c, t)) x.state = "answered"; }
      for (const k of conflicts(c.facts)) { const id = `${c.id}/x${sha(k.a.id, k.b.id)}`; if (!run.objectives.some((y) => y.id === id)) run.objectives.push({ id, org: c.id, topic: "size", question: `Two pages give different limits for ${k.a.data.program}: ${usd(k.a.data.max!)} and ${usd(k.b.data.max!)}. Which is current?`, why: "The ask depends on it", value: 0, tries: 0, state: "open", origin: "conflict" }); } }
    const place = new Map(order.map((c, i) => [c.id, i])); for (const x of run.objectives) x.value = x.state === "open" ? worth(x, place.get(x.org) ?? 99) : 0; return run.objectives.filter((x) => x.state === "open").sort((a, b) => b.value - a.value); };
  const digest = async (c: Cand, p: Page) => { c.read.push(p.url); c.links.push(...p.links.filter((l) => !c.links.some((x) => x.url === l.url)).slice(0, 250)); let n = 0; const parts = p.text.length > 30_000 ? [p.text.slice(0, 15_000), p.text.slice(15_000, 30_000)] : p.text.length > 16_000 ? [p.text.slice(0, 15_000), p.text.slice(15_000)] : [p.text]; for (const t of parts) n += keep(list((await study(P.EXTRACT, `Organization: ${c.name}\nPage: ${p.url}\n\n${t}`, 4000)).facts), p, c.facts); return n; };
  const open = async (c: Cand) => { if (c.links.length || c.read.length) return; let tries = c.site ? [c.site] : [];
    if (!tries.length) tries = list<string>((await study(P.SITES, `${c.name}${c.city ? `, ${c.city}` : ", active near Santa Cruz, California"}`, 200)).sites).filter((x) => typeof x === "string").slice(0, 3);
    for (const u of tries) try { const p = await page(u.replace(/^http:/, "https:")), k = entityKey(c.name).split(" ").filter((w) => w.length > 3), t = p.text.toLowerCase(); if (!c.site && !(k.length && k.every((w) => t.includes(w)))) continue; c.site = p.url; const n = await digest(c, p); return n; } catch { /* next address */ }
    if (!c.read.length) c.read.push("none"); };
  const act = async (x: Objective) => {
    const c = run.cands.find((y) => y.id === x.org)!, n0 = c.facts.length, note = (did: string, got: string) => run.steps.push({ at: run.stats.seconds, org: c.id, topic: x.topic, question: x.question, why: x.why, did, got, value: x.value }); x.tries++;
    try {
      if (!c.read.length) { await open(c); if (c.read[0] === "none") { x.state = "stuck"; for (const y of run.objectives) if (y.org === c.id && y.state === "open") y.state = "stuck"; return note("Looked for its website", "No website could be confirmed"); } if (x.origin === "gap" && answered(c, x.topic)) return note(`Read ${host(c.site!)}`, `${c.facts.length - n0} facts. Answered`); }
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
    c.ratings = k.ratings; run.stats.citedAway += k.dropped; c.gates = k.gates; const closed = c.facts.find((f) => f.from === "return" && f.data.effect === "excludes");
    if (closed) c.gates = [{ rule: "Takes requests it did not ask for", state: "fail", reason: "Its tax return says it only gives to groups it picks. A personal introduction is the only way in.", facts: [closed.id] }, ...c.gates.filter((g) => !/unsolicit|applic|request/i.test(g.rule))];
    c.shut = list<string>(r.shut).filter((x) => ids.has(x)); c.pick = list<string>(r.program).filter((x) => ids.has(x)); c.case = str(r.case, 500); c.against = str(r.against, 400); c.judged++;
    if (c.judged <= 2) for (const q of list(r.next).slice(0, 3)) { const question = str(q.question, 200), topic = (["rules", "size", "who", "when", "history", "ask"] as const).find((t) => t === q.topic) ?? "rules", id = `${c.id}/q${sha(question)}`; if (question && !run.objectives.some((y) => y.id === id)) run.objectives.push({ id, org: c.id, topic, question, why: str(q.why, 200), value: 0, tries: 0, state: "open", origin: "challenge" }); }
  };
  // Shared names and shared grantees. A match is a lead to check with a person, never proof.
  const boards = new Map<string, { org: string; title: string; url: string }[]>(); for (const f of neighbours) for (const p of f.people.filter((p) => p.name.trim().includes(" "))) { const k = who(p.name); boards.set(k, [...(boards.get(k) ?? []), { org: f.name, title: p.title, url: filingUrl(f.ein) }]); }
  const routes = (c: Cand): Route[] => {
    const f = c.ein ? latest(c.ein) : undefined, out: Route[] = [], mine = new Map(me.people.map((p) => [who(p.name), p])), partner = new Set(me.partners.map(entityKey).filter((k) => k.length > 3));
    const people = [...(f?.people ?? []).map((p) => ({ ...p, url: filingUrl(f!.ein) })), ...c.facts.filter((x) => x.kind === "contact").map((x) => ({ name: x.data.name!, title: x.data.title!, url: x.url }))];
    for (const p of people.filter((x, i) => people.findIndex((y) => who(y.name) === who(x.name)) === i)) { const k = who(p.name); if (mine.has(k)) out.push({ path: ["RSF", p.name, c.name], state: "possible", note: `${p.name} is named by RSF and by ${c.name} (${p.title}).`, urls: [p.url] }); for (const b of boards.get(k) ?? []) if (entityKey(b.org) !== entityKey(c.name)) out.push({ path: ["RSF", b.org, p.name, c.name], state: "possible", note: `${p.name} (${p.title || "listed officer"} at ${c.name}) has the same name as someone listed at ${b.org}. Check it is the same person.`, urls: [p.url, b.url] }); }
    const grants = f ? localTo(f) : []; for (const g of grants) { const k = entityKey(g.to); if (partner.has(k)) out.unshift({ path: ["RSF", g.to, c.name], state: "documented", note: `${c.name} gave ${usd(g.amount)} to ${g.to}, which RSF names as a partner. Ask them how it went.`, urls: [filingUrl(f!.ein)] }); }
    for (const g of grants.filter((g) => /sport|athlet|girls|football|soccer|boys|youth/i.test(g.to + g.purpose)).sort((a, b) => b.amount - a.amount).slice(0, 3)) if (!partner.has(entityKey(g.to))) out.push({ path: ["RSF", g.to, c.name], state: "possible", note: `${g.to} got ${usd(g.amount)} from ${c.name}. If RSF knows them, they can say how the process works.`, urls: [filingUrl(f!.ein)] });
    for (const s of c.facts.filter((x) => x.kind === "sponsor").slice(0, 3)) out.push({ path: ["RSF", s.data.who!, c.name], state: "possible", note: `${s.data.who} names ${c.name} as a supporter.`, urls: [s.url] });
    return out.slice(0, 7);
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
  if (run.stage === "work") await Promise.all(Array.from({ length: 10 }, async () => { let idle = 0; while (!halt && idle < 240) { const f = next(); if (f) { idle = 0; await f(); if (run.steps.length % 5 === 0) save(); } else if (run.stop || !busy.size) return; else { idle++; await new Promise((r) => setTimeout(r, 1000)); } } }));
  if (halt) { save(); throw halt; } if (run.stage === "work") run.stop ||= "Nothing left that public pages could answer and that would change the order.";
  if (run.stage === "work") { await each(run.cands.filter((c) => !c.judged), 8, async (c) => { try { await judge(c); } catch { c.judged = 0; } }); say(run.stop); run.stage = "dossiers"; save(); }

  // 6. A file on each of the leaders, checked against its own evidence.
  if (run.stage === "dossiers") { await each(rank().filter((c) => c.lane !== "blocked").slice(0, 8), 8, async (c) => { try { c.dossier = await dossier(c); } catch (e) { say(`No dossier for ${c.name}: ${(e as Error).message}`); } }); run.stage = "done"; run.ended = new Date().toISOString(); run.cands = rank(); say("Done"); save(); }
  return run;

  async function dossier(c: Cand): Promise<Dossier> {
    const size = sizeOf(c.facts, new Set(c.shut), c.past, c.pick), facts = telling(c.facts), ids = new Set(facts.map((f) => f.id)), people = facts.filter((f) => f.kind === "contact"), groups = [...new Set([...me.partners, ...(c.ein && latest(c.ein) ? localTo(latest(c.ein)!).filter(fits).map((g) => g.to) : []), ...neighbours.filter((f) => /football|girls|athlet|sport|recreation|running/i.test(f.name + f.mission)).slice(0, 18).map((f) => f.name)])].slice(0, 34);
    const source = [about, ...me.needs.map((n) => `${n.title}. ${n.why}`), c.name, c.city, size.text, size.basis, ...facts.map((f) => `${f.text} ${f.quote} ${Object.values(f.data).join(" ")}`), ...c.routes.map((r) => r.note), ...groups, new Date().getFullYear()].join("\n");
    const user = `NONPROFIT\n${about}\nNeeds:\n${me.needs.map((n) => `- ${n.title}: ${n.why}`).join("\n")}\n\nFUNDER: ${c.name}, ${c.city}\nRealistic size: ${size.text}. ${size.basis}\nStill open: ${c.gates.filter((g) => g.state === "unresolved").map((g) => g.rule).join("; ") || "nothing recorded"}\nFacts:\n${facts.map((f) => `[${f.id}] ${f.kind}: ${f.text}${f.quote ? ` “${f.quote.slice(0, 300)}”` : ""}`).join("\n")}\nIntroductions to check: ${c.routes.map((r) => r.note).join(" ") || "none"}\nLocal groups: ${groups.join(", ")}`;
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
const who = (n: string) => { const w = n.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(dr|mr|mrs|ms|jr|sr|phd|md|esq|cpa|ii|iii)\b\.?/g, " ").replace(/[^a-z' -]/g, " ").trim().split(/\s+/); return `${w[0]} ${w[w.length - 1]}`; };
export type { Ref };
