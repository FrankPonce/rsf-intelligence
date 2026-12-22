import type { OnFile } from "@/intel/run";
import { db } from "./client";
import { getProspects } from "./queries";
/** The longlist's names, sites and open rules, and the peers already chosen. Private notes stay here. */
export async function onFile(): Promise<OnFile> {
  const q = await db(), ps = (await getProspects()).filter((p) => p.cohort === "institution"), cells = (await q.query<{ peer: string; category: string; text: string }>("select peer,category,text from peer_cell order by peer,ord")).rows, by = (n: string, k: RegExp) => cells.find((c) => c.peer === n && k.test(c.category))?.text ?? "";
  // Names and the kind of tie only. Who told RSF what stays in the records.
  const ties = (await getProspects()).flatMap((p) => { const e = p.edges.find((e) => e.step === 0 && /^RSF$/i.test(e.from_node) && e.to_node === p.name && e.state !== "hypothesized") ?? p.edges.find((e) => p.cohort === "sponsor" && e.state === "documented"); return e ? [{ name: p.name, text: p.cohort === "sponsor" ? `${p.name} is on the flyer for RSF's golf tournament` : e.state === "documented" ? `RSF's records show it has worked with ${p.name}` : `RSF's records say it has a link to ${p.name}`, sure: e.state === "documented" }] : []; });
  return { ties, orgs: ps.map((p) => ({ id: p.id, name: p.name, site: p.website, kind: p.kind === "company" ? "company" : "foundation", rank: p.rank, gates: p.gates.filter((g) => g.state === "unresolved").map((g) => ({ id: g.id, rule: g.rule })) })),
    peers: [...new Set(cells.map((c) => c.peer))].map((name) => ({ name, notes: cells.filter((c) => c.peer === name && !/link/i.test(c.category)).map((c) => `${c.category}: ${c.text}`).join(" "), revenue: by(name, /revenue/i).split(". ")[0] || "not found", url: by(name, /link/i).match(/https:\/\/[^\s;,]+/)?.[0] ?? "https://projects.propublica.org/nonprofits/" })) };
}
