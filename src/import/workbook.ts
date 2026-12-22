import { slug } from "@/domain/rules";
import type { Cells } from "./xlsx";

const URL_RE = /https?:\/\/[^\s;)]+/g;
export function splitUrls(raw: string) {
  const urls = [...new Set((raw.match(URL_RE) ?? []).map((u) => u.replace(/[.,]$/, "")))];
  const text = raw.replace(URL_RE, "").replace(/\(\s*\)/g, "").replace(/(\s*;)+\s*(?=\n|$)/g, "").replace(/[ \t]{2,}/g, " ").replace(/\s+([.;,])/g, "$1").replace(/\n{2,}/g, "\n").replace(/[:;]\s*$/gm, "").trim();
  return { text, urls };
}

const SCORE_COLS: Record<string, string> = {
  "mission alignment": "mission", geography: "geography", "warm connection": "warm", "partnership size fit": "size",
  "corporate giving": "corporate", "women's flag football": "flag", "workforce / trades": "trades",
};
const LEAD_ROWS: [RegExp, string][] = [
  [/^website/i, "website"], [/recent news/i, "news"], [/actually fund/i, "funds"], [/giving scale/i, "scale"], [/funded anything similar/i, "precedent"],
  [/creates an opening/i, "opening"], [/existing link/i, "link"], [/^1.3 contacts/i, "contacts"], [/value prop/i, "framing"], [/priority tier/i, "tier"],
];
export const FIELD_LABEL: Record<string, string> = {
  notes: "Scoring notes", news: "Recent news", funds: "What they fund", scale: "Giving scale", precedent: "Similar grants made", opening: "Why now",
  link: "Existing link to RSF", contacts: "Contacts", framing: "Framing", sponsor: "Event association",
};

export type Staged = {
  orgs: { id: string; name: string; decision: string; cell: string; ratings: Record<string, string>; website: string | null; tier: string | null }[];
  claims: { id: string; orgId: string; field: string; text: string; urls: string[]; cell: string }[];
  process: { label: string; text: string; cell: string }[];
  problems: string[];
};

const col = (n: number) => { let s = ""; while (n > 0) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26); } return s; };

/** The two tabs run in opposite directions: scoring has one row per candidate, deep dives have one column. */
export function stageWorkbook(cells: Cells): Staged {
  const S = "Scoring sheet!", L = "Lead Sheet!";
  const out: Staged = { orgs: [], claims: [], process: [], problems: [] };
  const headers = new Map<string, string>();
  for (let c = 1; c <= 26; c++) {
    const h = cells.get(`${S}${col(c)}1`)?.toLowerCase().replace(/’/g, "'");
    if (!h) continue;
    if (SCORE_COLS[h]) headers.set(SCORE_COLS[h], col(c));
    else if (h === "notes" || h === "decision") headers.set(h, col(c));
  }
  for (const need of ["mission", "geography", "warm", "size", "notes"]) if (!headers.has(need)) out.problems.push(`Scoring sheet has no "${need}" column`);

  const claim = (orgId: string, field: string, raw: string, cell: string) => {
    const { text, urls } = splitUrls(raw);
    out.claims.push({ id: `${orgId}/${field}`, orgId, field, text, urls, cell });
  };
  let r = 2;
  for (; cells.get(`${S}A${r}`); r++) {
    const name = cells.get(`${S}A${r}`)!, id = slug(name), ratings: Record<string, string> = {};
    if (out.orgs.some((o) => o.id === id)) { out.problems.push(`${name} appears twice (row ${r})`); continue; }
    for (const [key, letter] of headers) {
      if (key === "notes" || key === "decision") continue;
      const v = cells.get(`${S}${letter}${r}`) ?? "Unknown";
      if (["Strong", "Partial", "Weak", "Unknown"].includes(v)) ratings[key] = v;
      else { ratings[key] = "Unknown"; out.problems.push(`${name}: "${v}" is not a valid ${key} rating (${letter}${r})`); }
    }
    out.orgs.push({ id, name, ratings, decision: cells.get(`${S}${headers.get("decision")}${r}`) ?? "", cell: `${S}A${r}`, website: null, tier: null });
    const notes = cells.get(`${S}${headers.get("notes")}${r}`);
    if (notes) claim(id, "notes", notes, `${S}${headers.get("notes")}${r}`);
  }
  for (const end = r + 40; r < end; r++) {
    const label = cells.get(`${S}A${r}`), text = cells.get(`${S}B${r}`);
    if (label && text) out.process.push({ label, text, cell: `${S}B${r}` });
  }
  const rows = new Map<string, number>();
  let nameRow = 0;
  for (let i = 1; i <= 40; i++) {
    const p = cells.get(`${L}A${i}`);
    if (!p) continue;
    if (/^name of the organi/i.test(p)) nameRow = i;
    for (const [re, field] of LEAD_ROWS) if (!rows.has(field) && re.test(p)) { rows.set(field, i); break; }
  }
  if (!nameRow) out.problems.push('Lead Sheet has no "Name of the organization" row');
  for (let c = 2; nameRow && c <= 26; c++) {
    const name = cells.get(`${L}${col(c)}${nameRow}`);
    if (!name) continue;
    const org = out.orgs.find((o) => o.id === slug(name));
    if (!org) { out.problems.push(`Lead Sheet column ${col(c)} (${name}) is not on the scoring sheet`); continue; }
    for (const [field, row] of rows) {
      const at = `${L}${col(c)}${row}`, raw = cells.get(at);
      if (!raw) continue;
      if (field === "website") org.website = splitUrls(raw).urls[0] ?? null;
      else if (field === "tier") org.tier = raw;
      else claim(org.id, field, raw, at);
    }
  }
  return out;
}

export type StagedEdge = { step: number; from: string; verb: string; to: string; state: "documented" | "reported" | "hypothesized"; note: string };

/** "A → B → C; link inferred" becomes edges from RSF. Only wording that says so counts as documented. */
export function parseRoute(orgName: string, raw: string): StagedEdge[] {
  const text = splitUrls(raw).text.replace(/^.*?Warm potential:\s*/s, "").trim();
  if (!text || /^none identified/i.test(text)) return [];
  if (!text.includes("→")) {
    const reported = /report|internal|materials/i.test(text), documented = !reported && /documented (20\d\d|cohort|grant)/i.test(text);
    return [{ step: 0, from: "RSF", verb: documented ? "has worked with" : reported ? "has a reported link to" : "may reach", to: orgName, state: documented ? "documented" : reported ? "reported" : "hypothesized", note: text }];
  }
  const [chain, ...rest] = text.split(/;\s*/);
  const mid = chain.split("→").map((s) => s.trim().replace(/\.$/, "")).filter(Boolean).slice(0, -1).slice(0, 2);
  const nodes = ["RSF", ...mid, orgName];
  return nodes.slice(1).map((to, i) => ({ step: i, from: nodes[i], verb: i === 0 ? "knows" : "may introduce", to, state: i === 0 ? "reported" as const : "hypothesized" as const, note: rest.join("; ") }));
}

export function stagePeers(cells: Cells) {
  const out: { peer: string; category: string; text: string; cell: string; ord: number }[] = [];
  for (const c of ["B", "C", "D"]) {
    const peer = cells.get(`Sheet1!${c}1`);
    if (!peer) continue;
    for (let r = 2; r < 30; r++) {
      const category = cells.get(`Sheet1!A${r}`);
      if (category) out.push({ peer, category, text: cells.get(`Sheet1!${c}${r}`) ?? "Not recorded", cell: `Sheet1!${c}${r}`, ord: r });
    }
  }
  return out;
}
