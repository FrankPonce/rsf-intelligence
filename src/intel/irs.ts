/**
 * Who actually gives money near RSF, from the tax returns grantmakers must publish.
 * Private foundations list every grant (Form 990-PF) and public charities list theirs (Form 990, Schedule I).
 */
import fs from "node:fs";
import path from "node:path";
import { decode, spell } from "@/domain/research";

export type Grant = { to: string; city: string; state: string; purpose: string; amount: number; zip?: string; person?: boolean };
export type Person = { name: string; title: string };
export type Filing = { id: string; ein: string; name: string; type: string; period: string; city: string; state: string; phone: string; website: string | null; people: Person[]; grants: Grant[]; count: number; total: number; median: number | null; preselected: boolean; apply: { who: string; how: string; deadline: string; limits: string } | null; revenue: number | null; expenses: number | null; assets: number | null; mission: string; attached: boolean };
export type Listed = { ein: string; name: string; city: string; ntee: string; foundation: string; subsection: string; status: string; ruling: string; assets: number };

const COAST = "Santa Cruz,Aptos,Capitola,Soquel,Scotts Valley,Watsonville,Felton,Ben Lomond,Boulder Creek,Freedom,Davenport,La Selva Beach,Monterey,Salinas,Seaside,Marina,Sand City,Pacific Grove,Carmel,Carmel by the Sea,Carmel Valley,Pebble Beach,Castroville,Pajaro,Moss Landing,Soledad,King City,Gonzales,Greenfield,Del Rey Oaks".split(",").map((x) => x.toLowerCase());
/** Towns share names: mail for the Live Oak here goes to Santa Cruz, and "Live Oak, CA" is in Sutter County. A ZIP code settles it when the return gives one. */
export const local = (city: string, zip = "") => (/^\d{5}/.test(zip) ? /^(939\d\d|950(0[1345678]|1[0279]|18|33|39|41|6\d|7[367]))/.test(zip) : COAST.includes(city.toLowerCase().replace(/-/g, " ").replace(/[^a-z ]/g, "").trim()));
const GROUP = /\b(inc|foundation|fund|school|college|university|district|center|centre|club|church|ministr\w*|association|council|society|project|program|services?|ymca|ywca|academy|institute|trust|league|city|county|community|youth|boys|girls|house|home|hospital|museum|library|alliance|network|group|corps|partners\w*|coalition|team|sports?|arts?|theat\w+|nest|camp|campus|of|the|for|and)\b/i;
/** A student who got a scholarship is private. They are never counted as a local group or named as a way in. */
export const isPerson = (to: string, purpose = "") => /scholar|tuition|student/i.test(purpose) && !GROUP.test(to) && /^[A-Z][\p{L}'.-]+( [A-Z][\p{L}'.-]*){1,3}$/u.test(to);

export const DIR = path.resolve(process.env.RSF_IRS_DIR ?? "data/irs");
const FILES = { "eo_ca.csv": "https://www.irs.gov/pub/irs-soi/eo_ca.csv", "index_2025.csv": "https://apps.irs.gov/pub/epostcard/990/xml/2025/index_2025.csv", "index_2026.csv": "https://apps.irs.gov/pub/epostcard/990/xml/2026/index_2026.csv" };
export const XML = (id: string) => `https://gt990datalake-rawdata.s3.amazonaws.com/EfileData/XmlFiles/${id}_public.xml`;
export const filingUrl = (ein: string) => `https://projects.propublica.org/nonprofits/organizations/${Number(ein)}`;

/** Three public files, about 210 MB, kept for 30 days. */
export async function ensureLists(log: (s: string) => void = () => {}) {
  fs.mkdirSync(DIR, { recursive: true });
  await Promise.all(Object.entries(FILES).map(async ([f, url]) => {
    const p = path.join(DIR, f); if (fs.existsSync(p) && Date.now() - fs.statSync(p).mtimeMs < 30 * 864e5) return;
    log(`Downloading ${f}`); const r = await fetch(url, { signal: AbortSignal.timeout(300_000) }); if (!r.ok) throw new Error(`The IRS file ${f} could not be read (${r.status}).`);
    fs.writeFileSync(p + ".part", Buffer.from(await r.arrayBuffer())); fs.renameSync(p + ".part", p);
  }));
}
const lines = (f: string) => fs.readFileSync(path.join(DIR, f), "utf8").split(/\r?\n/);
export function listed(): Listed[] {
  return lines("eo_ca.csv").slice(1).map((l) => l.split(",")).filter((c) => c.length > 27).map((c) => ({ ein: c[0], name: c[1], city: c[4], ntee: c[26], foundation: c[13], subsection: c[8], status: c[16], ruling: c[11], assets: Number(c[23]) || 0 }));
}
export type Ref = { id: string; period: string; type: string };
/** Newest return first, one per tax year. Later filings for the same year are corrections and win. */
export function filingsByEin(want: Set<string>): Map<string, Ref[]> {
  const m = new Map<string, Map<string, Ref>>();
  for (const f of ["index_2025.csv", "index_2026.csv"]) for (const l of lines(f)) { const c = l.split(","); const id = c.find((x) => /^\d{18}$/.test(x)); if (!id || !want.has(c[2]) || !/^990(PF|EZ)?$/.test(c[6])) continue; const y = m.get(c[2]) ?? new Map<string, Ref>(), o = y.get(c[3]); if (!o || id > o.id) y.set(c[3], { id, period: c[3], type: c[6] }); m.set(c[2], y); }
  return new Map([...m].map(([k, v]) => [k, [...v.values()].sort((a, b) => b.period.localeCompare(a.period))]));
}

const tag = (x: string, t: string) => { const m = x.match(new RegExp(`<${t}(?: [^>]*)?>([^<]*)</${t}>`)); return m ? decode(m[1]).trim() : ""; };
const block = (x: string, t: string) => x.match(new RegExp(`<${t}(?: [^>]*)?>([\\s\\S]*?)</${t}>`))?.[1] ?? "";
const blocks = (x: string, t: string) => [...x.matchAll(new RegExp(`<${t}(?: [^>]*)?>([\\s\\S]*?)</${t}>`, "g"))].map((m) => m[1]);
const num = (s: string) => (s === "" || Number.isNaN(Number(s)) ? null : Number(s));
export const title = (s: string) => spell(s.replace(/\s+/g, " ").trim().split(" ").map((w) => (/^(of|the|and|for|in|to|a|at|on|de|la)$/i.test(w) ? w.toLowerCase() : /^(II|III|IV|YMCA|YWCA|USA|CSU|UC|SF|INC|LLC|NFL|RSF|CFO|CEO|COO)[.,]?$/i.test(w) ? w.toUpperCase().replace("INC", "Inc") : /[a-z]/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).join(" ").replace(/^./, (c) => c.toUpperCase()));
const biz = (x: string, t: string) => [tag(block(x, t), "BusinessNameLine1Txt"), tag(block(x, t), "BusinessNameLine2Txt")].filter(Boolean).join(" ");
const site = (s: string) => { const h = s.toLowerCase().replace(/^https?:\/*/, "").replace(/\s/g, "").replace(/\/+$/, ""); return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/.test(h) && !/^(n\.?a|none)$/.test(h) ? "https://" + h : null; };
/** "See attached" is not a recipient. The money is real, but nobody can tell who got it from the return. */
const VAGUE = /\b(see|schedule|attach|statement|various|list(ed|ing)?)\b/i;

export function parseFiling(id: string, x: string): Filing {
  const head = block(x, "ReturnHeader"), filer = block(head, "Filer"), body = block(x, "ReturnData"), pf = /<IRS990PF[ >]/.test(body);
  const raw = pf ? blocks(body, "GrantOrContributionPdDurYrGrp").map((g) => ({ to: biz(g, "RecipientBusinessName") || tag(g, "RecipientPersonNm"), ...(!biz(g, "RecipientBusinessName") && tag(g, "RecipientPersonNm") ? { person: true } : {}), city: tag(g, "CityNm"), zip: tag(g, "ZIPCd").slice(0, 5), state: tag(g, "StateAbbreviationCd"), purpose: tag(g, "GrantOrContributionPurposeTxt"), amount: num(tag(g, "Amt")) ?? 0 }))
    : blocks(body, "RecipientTable").map((g) => ({ to: biz(g, "RecipientBusinessName"), city: tag(g, "CityNm"), zip: tag(g, "ZIPCd").slice(0, 5), state: tag(g, "StateAbbreviationCd"), purpose: tag(g, "PurposeOfGrantTxt"), amount: num(tag(g, "CashGrantAmt")) ?? 0 }));
  const grants = raw.filter((g) => g.to && g.amount > 0 && !VAGUE.test(g.to)).map((g) => ({ ...g, to: title(g.to), city: title(g.city || ""), purpose: g.purpose.toLowerCase() })), sizes = grants.map((g) => g.amount).sort((a, b) => a - b), app = block(body, "ApplicationSubmissionInfoGrp");
  const people = [...blocks(body, "OfficerDirTrstKeyEmplGrp"), ...blocks(body, "Form990PartVIISectionAGrp")].map((p) => ({ name: title(tag(p, "PersonNm")), title: title(tag(p, "TitleTxt")) })).filter((p) => /\s/.test(p.name));
  return {
    id, ein: tag(filer, "EIN"), name: title(biz(filer, "BusinessName")), type: tag(head, "ReturnTypeCd"), period: tag(head, "TaxPeriodEndDt"), city: title(tag(filer, "CityNm")), state: tag(filer, "StateAbbreviationCd"), phone: tag(filer, "PhoneNum"), website: site(tag(body, "WebsiteAddressTxt")),
    people: people.filter((p, i) => people.findIndex((o) => o.name === p.name) === i).slice(0, 40), grants, count: grants.length, total: (pf ? num(tag(body, "TotalGrantOrContriPdDurYrAmt")) : null) ?? sizes.reduce((a, b) => a + b, 0), median: sizes.length ? sizes[Math.floor(sizes.length / 2)] : null,
    preselected: /<OnlyContriToPreselectedInd>\s*(X|1|true)/i.test(body), attached: raw.some((g) => VAGUE.test(g.to)),
    apply: app ? { who: biz(app, "RecipientBusinessName") || tag(app, "RecipientPersonNm"), how: tag(app, "FormAndInfoAndMaterialsTxt"), deadline: tag(app, "SubmissionDeadlinesTxt"), limits: tag(app, "RestrictionsOnAwardsTxt") } : null,
    revenue: num(tag(body, "CYTotalRevenueAmt") || tag(body, "TotalRevenueAmt") || tag(body, "TotalRevAndExpnssAmt")), expenses: num(tag(body, "CYTotalExpensesAmt") || tag(body, "TotalExpensesAmt")), assets: num(tag(body, "TotalAssetsEOYAmt") || tag(body, "FMVAssetsEOYAmt")), mission: tag(body, "MissionDesc") || tag(body, "ActivityOrMissionDesc") || tag(body, "PrimaryExemptPurposeTxt"),
  };
}

/** Reads many returns at once and remembers them on disk, so the next run only reads new ones. */
export async function readFilings(ids: string[], log: (s: string) => void = () => {}, width = 32): Promise<Map<string, Filing>> {
  const store = path.join(DIR, "filings.jsonl"), out = new Map<string, Filing>(), want = new Set(ids);
  if (fs.existsSync(store)) { const rl = (await import("node:readline")).createInterface({ input: fs.createReadStream(store) }); for await (const l of rl) { if (!l || !want.has(l.slice(7, 25))) continue; try { const f = JSON.parse(l) as Filing; out.set(f.id, f); } catch { /* a line cut short by a crash is simply read again */ } } }
  // The index lists some returns before the copy is posted. Asking again a week later is soon enough.
  const gone = path.join(DIR, "missing.txt"), miss = new Set(fs.existsSync(gone) && Date.now() - fs.statSync(gone).mtimeMs < 7 * 864e5 ? fs.readFileSync(gone, "utf8").split("\n") : []);
  const todo = ids.filter((i) => !out.has(i) && !miss.has(i)), file = fs.createWriteStream(store, { flags: "a" }); let n = 0, bad = 0;
  await Promise.all(Array.from({ length: width }, async () => {
    for (let id = todo.pop(); id; id = todo.pop()) {
      let x: string | null = null;
      for (let k = 0; k < 3 && x === null; k++) try { const r = await fetch(XML(id), { signal: AbortSignal.timeout(25_000) }); if (r.ok) x = await r.text(); else { await r.arrayBuffer(); if (r.status === 404 || r.status === 403) break; } } catch { await new Promise((z) => setTimeout(z, 500 * (k + 1))); }
      if (x === null) { bad++; miss.add(id); continue; }
      const f = parseFiling(id, x); out.set(id, f); file.write(JSON.stringify(f) + "\n"); if (++n % 1000 === 0) log(`${n} returns read`);
    }
  }));
  await new Promise<void>((r) => file.end(() => r())); if (bad) fs.writeFileSync(gone, [...miss].join("\n")); if (n || bad) log(`${n} returns read, ${bad} not available`);
  return out;
}
