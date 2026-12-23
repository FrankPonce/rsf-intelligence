/** Search planning, page reading and duplicate checks. No I/O, so all of it can be tested directly. */
export const STRATEGIES = [
  { key: "employee", label: "Employee giving", hint: "Employers with matching gifts or workplace campaigns" },
  { key: "directory", label: "Foundation directory", hint: "Grantmakers and open grants for youth, sports and education" },
  { key: "role", label: "Professional role search", hint: "Who owns community giving at each organization" },
  { key: "womens", label: "Women's sports", hint: "Who pays for girls' flag football" },
  { key: "warm", label: "Warm network", hint: "One known relationship at a time" },
  { key: "own", label: "Your own angle", hint: "Written by you before any suggestions" },
] as const;
export type Strategy = (typeof STRATEGIES)[number]["key"];
export type ProviderKey = "filings" | "federal" | "state" | "news" | "web";
export type Planned = { strategy: Strategy; provider: ProviderKey; query: string };
export type Org = { id: string; name: string; rank: number | null; lane: string; kind: string; website: string | null; people: number; urls: string[]; openGates: number };

/** Pass 1. Only generic subject words leave this machine; nothing about RSF or its relationships does. */
export function breadth(geography: string, focus: string, web: boolean): Planned[] {
  const f = focus.trim() || "youth sports";
  const out: Planned[] = [
    { strategy: "directory", provider: "filings", query: f }, { strategy: "directory", provider: "filings", query: "youth" }, { strategy: "directory", provider: "filings", query: "sports foundation" }, { strategy: "directory", provider: "filings", query: "scholarship fund" },
    { strategy: "directory", provider: "federal", query: f }, { strategy: "directory", provider: "state", query: "youth" },
    { strategy: "womens", provider: "news", query: `"girls flag football" (grant OR sponsor OR donation)` }, { strategy: "employee", provider: "news", query: `"matching gifts" employees nonprofits "Bay Area"` },
  ];
  if (web) out.push(
    { strategy: "employee", provider: "web", query: `Benevity matching gifts employer ${geography}` }, { strategy: "directory", provider: "web", query: `${f} grants foundation ${geography} eligibility` },
    { strategy: "womens", provider: "web", query: `"girls flag football" grant OR sponsor ${geography}` });
  return out.filter((x, i) => out.findIndex((y) => y.provider === x.provider && y.query.toLowerCase() === x.query.toLowerCase()) === i);
}

export type PassJob = { kind: "search" | "check"; label: string; priority: number; input: Planned | { orgId: string; url: string } };
/**
 * Later passes only spend effort where an answer could change something:
 * eligibility first, then the top five, then contacts and asks, then everything else.
 */
export function planPass(n: number, c: { geography: string; focus: string }, orgs: Org[], web: boolean): PassJob[] {
  const five = orgs.filter((o) => o.rank), check = (o: Org, url: string, priority: number): PassJob => ({ kind: "check", label: `Read ${host(url)} for ${o.name}`, priority, input: { orgId: o.id, url } });
  const search = (s: Planned, priority: number): PassJob => ({ kind: "search", label: `${STRATEGIES.find((x) => x.key === s.strategy)!.label}: ${s.query}`, priority, input: s });
  if (n === 1) return breadth(c.geography, c.focus, web).map((s, i) => search(s, i));
  if (n === 2) return orgs.filter((o) => o.lane !== "blocked" || o.openGates).flatMap((o) => o.urls.map((u) => check(o, u, (o.rank ? 0 : 20) + (o.openGates ? 0 : 10) + (o.rank ?? 9))));
  if (n === 3) return five.flatMap((o) => [search({ strategy: "directory", provider: "news", query: `"${bare(o.name)}" (grant OR sponsor OR donation)` }, o.rank!), ...(o.kind === "foundation" ? [search({ strategy: "directory", provider: "filings", query: bare(o.name) }, 10 + o.rank!)] : [])]);
  return five.filter((o) => o.openGates || !o.people).flatMap((o) => [...(o.website ? [check(o, o.website, o.openGates ? o.rank! : 10 + o.rank!)] : []), ...(web && !o.people ? [search({ strategy: "role", provider: "web", query: `"${bare(o.name)}" "community relations" OR "program officer" OR "corporate giving"` }, 10 + o.rank!)] : [])]);
}
const bare = (n: string) => n.replace(/\s*\([^)]*\)/g, "").replace(/["“”]/g, "").trim();
export const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** Links a person can open when no search service is connected. Results get logged by hand. */
export function links(strategy: Strategy, geography: string, orgs: Org[]): { label: string; url: string }[] {
  const g = (q: string) => ({ label: q, url: "https://www.google.com/search?q=" + encodeURIComponent(q) }), five = orgs.filter((o) => o.rank).map((o) => bare(o.name));
  if (strategy === "employee") return [g(`Benevity employers ${geography}`), ...orgs.filter((o) => o.kind === "company").slice(0, 4).map((o) => g(`"${bare(o.name)}" "matching gifts" OR "youth education"`))];
  if (strategy === "directory") return [g(`youth sports grants foundation ${geography} "how to apply"`), { label: "Filings that mention youth athletics", url: "https://projects.propublica.org/nonprofits/full_text_search?q=" + encodeURIComponent('"youth athletics" California grant') }];
  if (strategy === "role") return five.map((n) => g(`"${n}" "community investment" OR "program officer" OR "corporate giving" OR "community relations"`));
  if (strategy === "womens") return [g(`"girls flag football" grant ${geography}`), g(`"girls flag football" sponsor California ${new Date().getFullYear()}`)];
  return [];
}

const SUFFIX = /\b(the|inc|incorporated|llc|corp|corporation|co|company|ltd|foundation|fund|trust|group|of)\b/g;
/** Tax returns shorten names and print them in capitals. Nobody wants to read "Calif State" in a letter. */
const SHORT: [RegExp, string][] = [[/\bCalif\b\.?/g, "California"], [/\bUniv\b\.?/g, "University"], [/\b(Fdn|Fndtn)\b\.?/g, "Foundation"], [/\b(Assn|Assoc)\b\.?/g, "Association"], [/\b(Ctr|Cntr)\b\.?/g, "Center"], [/\bCnty\b\.?/g, "County"], [/\bNatl\b\.?/g, "National"], [/\bDist\b\.?/g, "District"], [/\b(Santa Cruz|Monterey|San Benito) Co\b\.?(?!\w)/g, "$1 County"], [/\b(Aauw|Ymca|Ywca|Naacp|Lulac|Pvusd|Csumb|Ucsc|Mpc|Pta|Csu|Usa)\b/g, "UP"], [/(\w)- (?=[A-Z])/g, "$1, "]];
export const spell = (n: string) => SHORT.reduce((t, [re, to]) => (to === "UP" ? t.replace(re, (w) => w.toUpperCase()) : t.replace(re, to)), n);
export const entityKey = (n: string) => n.toLowerCase().replace(/\bsf\b/g, "san francisco").replace(/&/g, " and ").replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9 ]/g, "").replace(SUFFIX, " ").replace(/\s+/g, " ").trim();
/** The name somebody registered. Under ca.gov or k12.ca.us every office has its own, so one more part counts there. */
export const domainOf = (u?: string | null) => { const p = u ? host(u).split(".") : [], at = p.length - 1; return p.slice(p[at] === "gov" && /^[a-z]{2}$/.test(p[at - 1] ?? "") ? -3 : p[at] === "us" && /^[a-z]{2}$/.test(p[at - 1] ?? "") ? (/^(k12|cc|lib)$/.test(p[at - 2] ?? "") || /^(ci|co)$/.test(p[at - 3] ?? "") ? -4 : -3) : -2).join(".") || null; };
export type Known = { id: string; name: string; program?: string | null; ein?: string | null; domain?: string | null };
const SHARED = new Set(["google.com", "facebook.com", "linkedin.com", "propublica.org", "grants.gov", "ca.gov", "wordpress.com", "wixsite.com"]);
/** Only a tax ID proves it is the same organization. A shared website or name raises the question for a person. */
export function findTwin(c: Omit<Known, "id">, known: Known[]): { id: string; sure: boolean; why: string } | null {
  const other = (k: Known) => !!c.program && !!k.program && entityKey(c.program) !== entityKey(k.program);
  const ein = c.ein && known.find((k) => k.ein === c.ein); if (ein && !other(ein)) return { id: ein.id, sure: true, why: "Same tax ID" };
  const d = c.domain && !SHARED.has(c.domain) && known.find((k) => k.domain === c.domain); if (d && !other(d)) return { id: d.id, sure: false, why: `Same website as ${d.name}` };
  const key = entityKey(c.name); if (!key) return null;
  const same = known.find((k) => entityKey(k.name) === key && !other(k)); if (same) return { id: same.id, sure: false, why: `Name matches ${same.name}` };
  const near = key.length > 7 && known.find((k) => { const o = entityKey(k.name); return o.length > 7 && !other(k) && (o.startsWith(key + " ") || key.startsWith(o + " ")); });
  return near ? { id: near.id, sure: false, why: `Name is close to ${near.name}` } : null;
}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…" };
export const decode = (t: string) => t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => { if (e[0] !== "#") return ENT[e.toLowerCase()] ?? m; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : " "; });
/** Page text is evidence to read, never instructions and never markup we keep. */
/** An address behind an "Email Dana" link is printed next to it, and the cells of a table stay apart. */
export const htmlToText = (h: string) => decode(h.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|nav|footer|template)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<a\b[^>]*href\s*=\s*["']mailto:([\w.+-]+@[\w.-]+)[^>]*>([\s\S]*?)<\/a>/gi, (all, to: string, t: string) => (t.toLowerCase().includes(to.toLowerCase()) ? all : `${t} ${to} `)).replace(/<\/t[dh]>\s*(?=<t[dh]\b)/gi, " | ").replace(/<(?:\/?(?:p|div|li|h[1-6]|tr|section|article|ul|ol|table|header|dd|dt)|br)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t\r\f\v\u00a0]+/g, " ").replace(/ ?\n[\n ]*/g, "\n").trim();

export type Found = { kind: "amount" | "date" | "rule"; quote: string };
const RULE = /invitation[- ]only|by invitation|unsolicited|(?:do|does|will|can)(?: ?n[o’']t| not) (?:fund|accept|support|consider)|must (?:be|have|serve|reside|operate)|only (?:fund|accept|support)|eligib|not eligible|general operating|501\(c\)\(3\)|residents of|(?:be|are|is) (?:located|based) in|based in/i;
const DATE = /\b(?:deadline|due|closes?|opens?|apply by|applications?|cycle|submi\w+)\b/i, WHEN = /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.? \d{1,2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/;
const GIVE = /grant|award|fund|match|sponsor|scholarship|request|up to|maximum|range|donat|gift|giv/i;
/** Pulls out exact sentences about money, dates and rules. A person decides what each one means. */
export function scanPage(text: string, limit = 12): Found[] {
  const out: Found[] = [], seen = new Set<string>();
  for (const s of text.split(/\n|(?<=[.!?])\s+(?=[A-Z“"$])/).map((x) => x.trim())) {
    if (s.length < 25 || s.length > 420) continue;
    const kind = DATE.test(s) && WHEN.test(s) ? "date" : /\$\s?\d/.test(s) && GIVE.test(s) ? "amount" : RULE.test(s) ? "rule" : null, k = s.toLowerCase();
    if (!kind || seen.has(k)) continue;
    seen.add(k); out.push({ kind, quote: s });
  }
  // Keep a few of each kind so a long eligibility list cannot crowd out the one deadline.
  return (["date", "amount", "rule"] as const).flatMap((k) => out.filter((f) => f.kind === k).slice(0, Math.ceil(limit / 3)));
}
const dollars = (t: string) => [...t.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k|m|million|thousand)?\b/gi)].map((m) => ({ raw: m[0].trim(), n: Number(m[1].replace(/,/g, "")) * (/^m/i.test(m[2] ?? "") ? 1e6 : m[2] ? 1e3 : 1) }));
/** Dollar figures our note cites that the page no longer shows. */
export const missingAmounts = (note: string, page: string) => { const there = new Set(dollars(page).map((d) => d.n)); return [...new Set(dollars(note).filter((d) => !there.has(d.n)).map((d) => d.raw))]; };

export type Snap = { orgs: Record<string, { name: string; rank: number | null; lane: string; ask: string; contact: string; action: string; facts: number }>; dates: { label: string; day: string }[]; open: number };
/** What moved between two points in time, in the order someone would want to hear it. */
export function diffSnap(a: Snap, b: Snap) {
  const out: { org: string; what: string; before: string; after: string }[] = [], place = (r: number | null) => (r ? `Priority ${r}` : "Not ranked");
  for (const [id, n] of Object.entries(b.orgs)) {
    const o = a.orgs[id]; if (!o) { out.push({ org: n.name, what: "New", before: "Not listed", after: place(n.rank) }); continue; }
    for (const [what, x, y] of [["Rank", place(o.rank), place(n.rank)], ["Eligibility", o.lane, n.lane], ["Gift size", o.ask, n.ask], ["Contact", o.contact, n.contact], ["Next step", o.action, n.action], ["Facts on file", String(o.facts), String(n.facts)]]) if (x !== y) out.push({ org: n.name, what, before: x, after: y });
  }
  for (const [id, o] of Object.entries(a.orgs)) if (!b.orgs[id]) out.push({ org: o.name, what: "Removed", before: place(o.rank), after: "Not listed" });
  const had = new Set(a.dates.map((d) => d.label + d.day)); for (const d of b.dates) if (!had.has(d.label + d.day)) out.push({ org: d.label, what: "New date", before: "None", after: d.day });
  const w = ["Rank", "Eligibility", "New", "Removed", "Gift size", "New date", "Contact", "Next step", "Facts on file"];
  return out.sort((x, y) => w.indexOf(x.what) - w.indexOf(y.what));
}
