/** What an earlier search found and this one did not run into again. It comes back only while its page still says it. No I/O: opening pages is handed in. */
import type { Cand, Run } from "@/intel/run";
import type { Fact } from "./facts";
import { rate, type Donor } from "./donors";
import { sameHelp, type Help } from "./help";
import type { Opportunity } from "./opportunity";
import { alike, quality } from "./quality";
import { domainOf, entityKey } from "./research";
import type { Signal } from "./signals";

/** Still there, gone from the page, or the page did not open this time. */
export type Seen = { state: "there" | "gone" | "shut out"; /** Their page says the window is closed for now. */ closed?: string };
export type Look = (url: string, said: string[]) => Promise<Seen>;
export type Kept = { from: string; offers: number; ideas: number; funders: number; people: number; stories: number; reasons: number; gone: number };
/** How long something may stay when its page will not open, and how long a story stays news. */
const TRUST = 60, NEWS = 120, YEAR = 365;
const age = (day: string, today: string) => (Date.parse(today) - Date.parse(day)) / 864e5, flat = (t: string) => t.replace(/\s+/g, " ").trim().toLowerCase();
/** The same funder in two searches, whatever id each one gave it. */
const sameFunder = (a: Cand, b: Cand) => a.id === b.id || !!a.ein && a.ein === b.ein || !(a.ein && b.ein) && (entityKey(a.name) === entityKey(b.name) || !!a.site && !!b.site && domainOf(a.site) === domainOf(b.site) && entityKey(a.name).split(" ")[0] === entityKey(b.name).split(" ")[0]);
const each = async <T,>(xs: T[], f: (x: T) => Promise<void>) => { let i = 0; await Promise.all(Array.from({ length: 12 }, async () => { while (i < xs.length) await f(xs[i++]); })); };

/** Adds to the new search what is still true from the last one. What the new search looked at and turned down stays out. */
export async function bringBack(now: Run, was: Run, today: string, look: Look): Promise<Kept> {
  const n: Kept = { from: was.id, offers: 0, ideas: 0, funders: 0, people: 0, stories: 0, reasons: 0, gone: 0 };
  const holds = async (url: string, said: string[], read: string): Promise<Seen | null> => { const quotes = said.filter((q) => q.trim().length > 7); if (!quotes.length) return { state: "there" }; const r = await look(url, quotes); if (r.state === "gone" || r.state === "shut out" && age(read, today) > TRUST) { n.gone++; return null; } return r; };
  /** A fact from a tax return does not change. One from a page is looked up again. */
  const facts = async (fs: Fact[]) => { for (const f of fs) if (f.from === "page" && !(await holds(f.url, [f.quote], f.read))) return false; return true; };

  // Funders first, because ideas and reasons hang on them.
  const at = new Map<string, Cand>(); for (const c of was.cands) { const twin = now.cands.find((x) => sameFunder(x, c)); if (twin) at.set(c.id, twin); }
  await each(was.cands.filter((c) => c.judged && c.lane !== "blocked" && !at.has(c.id)), async (c) => { const cited = new Set(c.gates.flatMap((g) => g.facts)); if (!(await facts(c.facts.filter((f) => cited.has(f.id))))) return; const back = { ...c, kept: c.kept ?? was.id.slice(0, 10) }; at.set(c.id, back); now.cands.push(back); n.funders++; });

  const good = (was.opps ?? []).filter((o) => o.verdict !== "drop"), have = now.opps ?? [];
  await each(good.filter((o) => quality(o, good).level !== "Generic"), async (o) => {
    const xs = o.openings.filter((x) => x.verdict !== "drop"), homes = xs.map((x) => at.get(x.cand)); if (!xs.length || homes.some((c) => !c || c.lane === "blocked") || xs.some((x) => x.day && x.day < today)) return;
    const ids = new Set(homes.map((c) => c!.id)); if (have.some((y) => y.id === o.id || y.openings.some((x) => ids.has(x.cand)) && (alike(y, o) || y.title.toLowerCase() === o.title.toLowerCase()))) return;
    const used = new Set(xs.flatMap((x) => x.conditions.flatMap((c) => c.facts))), from = xs.flatMap((x) => (was.cands.find((c) => c.id === x.cand)?.facts ?? []).filter((f) => used.has(f.id)).map((f) => ({ f, to: at.get(x.cand)! }))); if (!(await facts(from.map((x) => x.f)))) return;
    for (const { f, to } of from) if (!to.facts.some((x) => x.id === f.id)) to.facts.push(f);
    have.push({ ...o, openings: xs.map((x) => ({ ...x, cand: at.get(x.cand)!.id, funder: at.get(x.cand)!.name })), kept: o.kept ?? was.id.slice(0, 10) } as Opportunity); n.ideas++;
  }); if (n.ideas) now.opps = have.sort((a, b) => b.points - a.points);

  // Offers of money and help. A place on the main list is kept only while there is room for it.
  const ours = [...(now.channels?.list ?? []), ...(now.channels?.more ?? []), ...(now.help?.list ?? []), ...(now.help?.more ?? [])], no = [...(now.channels?.passed ?? []), ...(now.help?.passed ?? [])], added: Help[] = [];
  const fresh = (h: Help) => ![...ours, ...added].some((k) => k.id === h.id || sameHelp(k, h)) && !no.some((p) => sameHelp(p, h)) && !(h.closes && h.closes < today) && !(h.holds && h.holds.until < today);
  for (const key of ["channels", "help"] as const) { const old = was[key], to = now[key]; if (!old || !to) continue;
    for (const part of ["list", "more"] as const) await each(old[part] ?? [], async (h) => {
      if (!fresh(h)) return; const r = h.holds ? { state: "there" as const } : await holds(h.url, h.quotes.map((q) => q.said), h.read); if (!r || !fresh(h)) return; const { shut, ...rest } = h, closed = "closed" in r ? r.closed : undefined, back: Help = { ...rest, ...(r.state === "shut out" ? (shut ? { shut } : {}) : closed ? { shut: closed } : {}), read: r.state === "there" ? today : h.read, kept: h.kept ?? was.id.slice(0, 10) };
      const room = to.list.filter((k) => (h.via ? k.via === h.via : !k.via && k.need === h.need)).length < 7; added.push(back); if (part === "list" && (room || h.for)) to.list.push(back); else (to.more ??= []).push(back); n.offers++; }); }
  // What sponsors were charged is a record of that event, so it stays with it.
  if (now.channels && was.channels) for (const p of was.channels.prices) if (!now.channels.prices.some((x) => x.event === p.event && x.name === p.name)) now.channels.prices.push(p);

  await each(Object.entries(was.signals ?? {}), async ([id, xs]) => { const c = at.get(id); if (!c) return; for (const g of xs) { const mine = ((now.signals ??= {})[c.id] ??= []); if (age(g.read, today) > YEAR || mine.some((s: Signal) => s.id === g.id || flat(s.quote) === flat(g.quote) || flat(s.text) === flat(g.text) || s.kind === "milestone" && g.kind === "milestone") || !(await holds(g.url, [g.quote], g.read))) continue; mine.push(g); n.reasons++; } });

  // People who gave in public. A gift already made does not stop being true, but the page it came from has to stand.
  const year = Number(today.slice(0, 4)), name = (d: Donor) => d.people.map(entityKey).sort().join("|"); await each(was.donors ?? [], async (d) => { const proofs = []; for (const p of d.proofs) if (await holds(p.url, [p.quote], p.read)) proofs.push(p); if (!proofs.length) return;
    const list = (now.donors ??= []), twin = list.find((x) => x.id === d.id || name(x) === name(d)); if (!twin) { list.push({ ...d, proofs, ...rate({ ...d, proofs }, year) }); n.people++; return; }
    const more = proofs.filter((p) => !twin.proofs.some((q) => q.id === p.id || q.text === p.text)); if (more.length) { twin.proofs.push(...more); Object.assign(twin, rate(twin, year)); } }); now.donors?.sort((a, b) => b.points - a.points);

  if (now.nearby && was.nearby) { const to = now.nearby; await each(was.nearby.chances, async (x) => { if (to.chances.some((y) => y.id === x.id || y.url === x.url) || to.passed.some((y) => y.url === x.url) || age(x.day || x.read, today) > NEWS || !(await holds(x.url, [x.quote], x.read))) return; to.chances.push({ ...x, payers: x.payers.flatMap((p) => { const c = at.get(p.cand); return c ? [{ ...p, cand: c.id }] : []; }) }); n.stories++; });
    for (const g of was.nearby.gatherings) if (!to.gatherings.some((y) => entityKey(`${y.org} ${y.name}`) === entityKey(`${g.org} ${g.name}`) || !!g.page && y.page === g.page)) to.gatherings.push(g); }
  return n;
}
/** Whether the words are on the page, however it spells its quotes and dashes. */
export const says = (text: string, said: string[]) => { const f = (t: string) => t.normalize("NFKC").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim().toLowerCase(), t = f(text); return said.every((q) => t.includes(f(q))); };
