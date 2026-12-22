/** Finds people who already give to young people here, from giving they made public: family foundations, donor lists, event sponsors and local news. */
import crypto from "node:crypto";
import fs from "node:fs";
import { diedIn, forYouth, founders, plainName, youthGift, gather, homeName, peopleIn, provenGift, rate, sameHome, type Donor, type Proof, type Seed } from "@/domain/donors";
import { domainOf } from "@/domain/research";
import { personKey, trace, warmth, type Tie } from "@/domain/ties";
import { study } from "./ai";
import { filingUrl, isPerson, local, type Filing } from "./irs";
import * as P from "./prompts";
import { press } from "./signals";
import { promising, type Link, type Page } from "./site";

type Ctx = { givers: Filing[]; groups: Filing[]; mine: string[]; isGroup: (name: string) => boolean; ties: Tie[]; boards: Map<string, { org: string; title: string; url: string }[]>; page: (u: string) => Promise<Page>; say: (s: string) => void; refuse: (why: string) => void };
const sha = (x: string) => "d" + crypto.createHash("sha256").update(x).digest("hex").slice(0, 8), list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []), usd = (n: number) => "$" + n.toLocaleString("en-US");
const brief = (t: string) => { const s = t.replace(/\s+/g, " ").trim(); return (s.length > 80 ? s.slice(0, 80).replace(/\s+\S*$/, "") : s).replace(/[\s.,;:(]+$/, ""); };
const each = async <T,>(xs: T[], width: number, f: (x: T) => Promise<unknown>) => { let i = 0; await Promise.all(Array.from({ length: Math.min(width, xs.length) }, async () => { while (i < xs.length) await f(xs[i++]); })); };
/** What local papers call it when somebody gives. The answers are read, not trusted. */
const ASKS: [string, string][] = [["philanthropist", "philanthropist"], ["philanthropists couple donated", "donated"], ["donated youth sports field", "donated"], ["gift youth center couple", "gift"], ["donation scholarship fund family", "donat"], ["donors Boys Girls Club", "donor"], ["philanthropist of the year", "philanthrop"], ["National Philanthropy Day honorees", "philanthropy"], ["donated school athletics gym", "donated"], ["matching gift children nonprofit", "matching"]];

/** A family that runs a foundation has already said, in public and every year, that it gives. */
export function families(fs: Filing[], today: string, isGroup: (name: string) => boolean = () => true): Seed[] {
  return fs.filter((f) => f.type === "990PF").flatMap((f): Seed[] => {
    const people = founders(f.name, f.people); if (!people.length) return [];
    // Returns cut long names short.
    const here = f.grants.map((g) => ({ ...g, to: g.to.replace(/\bFoundat(io?)?\b/, "Foundation") })).filter((g) => g.state === "CA" && local(g.city, g.zip) && !g.person && !isPerson(g.to, g.purpose) && (!peopleIn(g.to).length || isGroup(g.to))), name = plainName(f.name), good = here.filter((g) => youthGift(g.to, g.purpose)).sort((a, b) => b.amount - a.amount); if (!good.length) return [];
    const year = Number(f.period.slice(0, 4)), url = filingUrl(f.ein), proofs = good.filter((g, i, a) => a.findIndex((y) => y.to === g.to) === i).slice(0, 6).map((g): Proof => ({ id: sha(f.id + g.to), kind: "foundation", text: `${name} gave ${usd(g.amount)} to ${g.to} in ${year}${g.purpose ? ` for ${brief(g.purpose)}` : ""}.`, quote: "", url, read: today, amount: g.amount, year, to: g.to, youth: true }));
    return [{ people, city: `${f.city}, ${f.state}`, proofs, gifts: here.map((g) => ({ to: g.to, amount: g.amount, url, youth: youthGift(g.to, g.purpose) })), via: { name, ein: f.ein, open: !f.preselected, site: f.website }, role: "" }];
  });
}

export async function donorsOf(x: Ctx): Promise<Donor[]> {
  const today = new Date().toISOString().slice(0, 10), now = Number(today.slice(0, 4)), seeds = families(x.givers, today, x.isGroup), first = seeds.length, skip = (n: string) => sameHome([n], x.mine), seen: Page[] = [];
  const read = async (p: Page, org: Filing | null) => { if (seen.some((q) => q.url === p.url)) return; seen.push(p);
    const youth = !!org && forYouth(`${org.name} ${org.mission}`), parts = Array.from({ length: Math.min(4, Math.ceil(p.text.length / 11_000)) }, (_, i) => p.text.slice(Math.max(0, i * 11_000 - 300), (i + 1) * 11_000));
    await Promise.all(parts.map(async (t) => { const r = await study(P.DONORS, `${org ? `This page belongs to: ${org.name}` : "This is a local news story."}\nPage: ${p.url}\n\n${t}`, 3500).catch(() => ({}) as Record<string, unknown>);
      for (const d of list(r.donors)) { const v = provenGift(d, p, { org: org?.name ?? null, youth, skip, now }, sha(p.url + String(d.quote) + String(d.name))); if ("why" in v) x.refuse(v.why); else seeds.push({ people: v.people, city: "", proofs: [v.proof], via: null, role: v.role }); } })); };
  // Their own thank-you pages: donor lists, gala sponsors, yearly reports.
  // Pages on wills and legacies are about the end of somebody's life, so they are left alone.
  const open = (l: Link) => !/legacy|bequest|planned.giving|memorial/i.test(l.url);
  await each(x.groups, 18, async (g) => { try { const home = await x.page(g.website!), more = promising(home.links, "donors", home.url, 5, new Set([home.url])).filter(open).slice(0, 3); await Promise.all(more.map(async (l) => { try { const p = await x.page(l.url); await read(p, g);
      const report = p.links.filter((r) => /\.pdf(\?|$)/i.test(r.url) && /report/i.test(`${r.url} ${r.text}`) && domainOf(r.url) === domainOf(p.url))[0]; if (report) await read(await x.page(report.url), g); } catch { /* counted in stats */ } })); } catch { /* counted in stats */ } });
  const lists = seeds.length - first; x.say(`Donors: ${first} families with a foundation, ${lists} names on ${seen.length} thank-you pages`);
  await each(ASKS, 4, async ([q, must]) => { for (const p of await press(q, must, 10)) await read(p, null); });
  x.say(`Donors: ${seeds.length - first - lists} named gifts in local news`);
  // The strongest few get one more look, by name, so one line on a list can grow into something to talk about.
  const make = (s: Seed): Donor => { const name = homeName(s.people), to = [...new Map(s.proofs.map((p) => [p.to, p])).values()], who = s.people.map((n) => ({ name: n, title: "", url: s.proofs[0].url }));
    const ways = trace({ name: s.via?.name ?? name, people: who, grants: s.gifts ?? [], namedBy: to.map((p) => ({ who: p.to, url: p.url })) }, x.ties, x.boards).map((w) => ({ ...w, note: s.people.reduce((t, n) => t.replace(`${n} at ${s.via?.name ?? name}`, n), w.note) })), warm = warmth(ways, x.ties.length);
    const d = { name, people: s.people, city: s.city, proofs: [...s.proofs].sort((a, b) => Number(b.youth) - Number(a.youth) || (b.amount ?? 0) - (a.amount ?? 0) || (b.year ?? 0) - (a.year ?? 0)).slice(0, 10), via: s.via, role: s.role, ways, warm }; return { id: sha(personKey(s.people[0])), ...d, ...rate(d, now) }; };
  // A long list names hundreds. Only a gift for young people, or one that was large or repeated, is a reason to write.
  // Somebody far away with one gift here is probably a parent at that school.
  const worth = (d: Donor) => { const to = new Set(d.proofs.map((p) => p.to)).size, near = !d.city || local(d.city.split(",")[0]); if (!d.proofs.some((p) => p.youth)) return d.proofs.some((p) => p.kind === "gift" || /philanthrop/i.test(p.quote)) || (to > 1 && !d.via); return d.via ? near || to > 1 : ( d.proofs.some((p) => p.kind === "gift" || (p.amount ?? 0) >= 500) || new Set(d.proofs.map((p) => p.to)).size > 1 || d.ways.some((w) => w.way !== "lead")); };
  const order = (s: Seed[]) => gather(s).map(make).filter(worth).sort((a, b) => b.points - a.points);
  const loud = gather(seeds).map(make).sort((a, b) => b.points - a.points).filter((d) => !d.via).slice(0, 16), look = [...new Map([...order(seeds).slice(0, 16), ...loud].map((d) => [d.id, d])).values()];
  await each(look, 6, async (d) => { const n = peopleIn(d.people[0])[0], full = `${n.first} ${n.last}`; for (const p of (await press(full, full)).slice(0, 3)) await read(p, null); });
  if (process.env.RSF_DONOR_LOG) fs.writeFileSync(process.env.RSF_DONOR_LOG, JSON.stringify(gather(seeds)));
  // Donor lists and tax returns stay up for years. The papers say who has died since, and nobody should get a letter then.
  const gone = new Set<string>(); await each(order(seeds).slice(0, 80), 8, async (d) => { for (const n of d.people.slice(0, 3)) if ((await press(n, n.split(" ").at(-1)!, 8, true)).some((p) => diedIn(p.text, n))) gone.add(n); });
  for (const s of seeds) s.people = s.people.filter((n) => !gone.has(n)); if (gone.size) x.say(`Donors: ${gone.size} left out because a local paper says they died`);
  const all = order(seeds.filter((s) => s.people.length)), out = all.slice(0, 80); x.say(`Donors: ${out.length} kept of ${gather(seeds).length} households, ${out.filter((d) => d.ways.some((w) => w.way !== "lead")).length} with a way in`); return out;
}
