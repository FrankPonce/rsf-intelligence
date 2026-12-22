import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import { audit, DATASET, db } from "./client";
import { need, Refused, tx } from "./mutations";
import { getProspects, type Prospect } from "./queries";
import { addClaim, one, uid, type In } from "./records";
import { sizeOf, type Fact } from "@/domain/facts";
import { domainOf, entityKey } from "@/domain/research";
import { askSize, slug } from "@/domain/rules";
import type { Cand, Dossier, Run } from "@/intel/run";

/** Where a funder sits on the map: its town, never a street address. */
const TOWN: Record<string, [number, number]> = { "santa cruz": [36.974, -122.031], aptos: [36.977, -121.899], capitola: [36.975, -121.953], soquel: [36.988, -121.957], "scotts valley": [37.051, -122.015], watsonville: [36.91, -121.757], felton: [37.051, -122.073], monterey: [36.6, -121.895], salinas: [36.677, -121.656], seaside: [36.611, -121.852], marina: [36.684, -121.802], "pacific grove": [36.618, -121.917], carmel: [36.555, -121.923], "carmel valley": [36.48, -121.733], "pebble beach": [36.567, -121.947], castroville: [36.766, -121.758], "king city": [36.213, -121.126], hollister: [36.852, -121.402], gilroy: [37.006, -121.568], "morgan hill": [37.13, -121.654], "san jose": [37.336, -121.886], "los gatos": [37.236, -121.962], "santa clara": [37.354, -121.955], "mountain view": [37.386, -122.084], "palo alto": [37.442, -122.143], "los altos": [37.385, -122.114], "menlo park": [37.453, -122.182], sunnyvale: [37.369, -122.036], cupertino: [37.323, -122.032] };
export type Find = {
  key: string; name: string; kind: string; city: string; site: string | null; lat: number | null; lng: number | null; place: number; lane: Cand["lane"]; found: string; state: "new" | "kept" | "passed"; orgId: string | null; closed: boolean;
  size: { text: string; max: number | null; basis: string }; case: string; against: string; ratings: Cand["ratings"]; gates: Cand["gates"]; facts: Fact[]; routes: Cand["routes"]; past: Cand["past"]; dossier: Dossier | null; steps: { question: string; did: string; got: string }[];
};
export type Intel = { id: string; day: string; stats: Run["stats"]; stop: string; finds: Find[] };

const key = (c: Pick<Cand, "ein" | "name">) => (c.ein ? "ein-" + c.ein : "name-" + slug(c.name)).slice(0, 90);
/** The same organization under a slightly different name, a tax ID apart. Shared web hosts do not count as a match. */
export function twinOf(c: { name: string; site: string | null }, ps: Pick<Prospect, "id" | "name" | "website" | "cohort">[]) {
  const a = entityKey(c.name); return ps.find((p) => { if (p.cohort === "event") return false; const b = entityKey(p.name); return a === b || (b.length > 5 && a.startsWith(b + " ")) || (a.length > 5 && b.startsWith(a + " ")) || (!!c.site && !!p.website && domainOf(c.site) === domainOf(p.website)); }) ?? null;
}
const home = () => process.env.RSF_INTEL_DIR ?? (DATASET === "demo" ? path.resolve("fixtures/demo/intel") : path.resolve("data/intel"));
/** Finished runs wait as files until the app reads them once. Working notes such as page links stay behind. */
async function takeIn() {
  const q = await db(); if (process.env.RSF_HOSTED || !fs.existsSync(home())) return;
  const have = new Set((await q.query<{ id: string }>("select id from intel")).rows.map((r) => r.id));
  for (const f of fs.readdirSync(home()).filter((x) => x.endsWith(".json") && !have.has(x.slice(0, -5)))) {
    let r: Run; try { r = JSON.parse(fs.readFileSync(path.join(home(), f), "utf8")); } catch { continue; } if (r.stage !== "done") continue;
    const slim = { ...r, log: [], objectives: [], cands: r.cands.map((c) => ({ ...c, links: [], read: [] })) };
    await q.query("insert into intel(id,at,data) values($1,$2,$3) on conflict do nothing", [r.id, r.ended, JSON.stringify(slim)]); await audit(q, "intel", r.id, `Research finished: ${r.cands.length} funders looked at, ${r.stats.pages} pages read`);
  }
}
export const getIntel = cache(async (): Promise<Intel | null> => {
  await takeIn(); const q = await db(), row = (await q.query<{ id: string; day: string; data: Run }>("select id,to_char(at,'YYYY-MM-DD') as day,data from intel order by at desc limit 1")).rows[0]; if (!row) return null;
  const ps = await getProspects(), said = new Map((await q.query<{ key: string; state: "kept" | "passed"; org_id: string | null }>("select key,state,org_id from find")).rows.map((x) => [x.key, x])), r = row.data;
  return { id: row.id, day: row.day, stats: r.stats, stop: r.stop, finds: r.cands.filter((c) => c.judged).map((c, i) => {
    const k = key(c), d = said.get(k), twin = d?.org_id ?? twinOf(c, ps)?.id ?? null, t = TOWN[c.city.split(",")[0].toLowerCase().trim()], s = sizeOf(c.facts, new Set(c.shut), c.past, c.pick);
    return { key: k, name: c.name.replace(/(foundation|fund|trust)\s+c\/?o\s.*$/i, "$1"), kind: c.kind, city: c.city, site: c.site, lat: t?.[0] ?? null, lng: t?.[1] ?? null, place: i + 1, lane: c.lane, found: c.found[0] ?? "", state: d?.state ?? "new", orgId: twin, closed: c.preselected, size: s, case: c.case, against: c.against, ratings: c.ratings, gates: c.gates, facts: c.facts, routes: c.routes, past: c.past, dossier: c.dossier, steps: r.steps.filter((x) => x.org === c.id).map((x) => ({ question: x.question, did: x.did, got: x.got })) };
  }) };
});
/** Finds nobody has listed yet, shaped so the map and the list can show them beside everything else. */
export const asProspect = (f: Find): Prospect => ({ id: "find:" + f.key, name: f.name, kind: f.kind === "company" ? "company" : "foundation", cohort: "found", website: f.site, place: f.city || null, lat: f.lat, lng: f.lng, focus: [], need: f.dossier?.need || null, decision: "", ratings: Object.fromEntries(Object.entries(f.ratings).map(([k, v]) => [k, v.value])), lane: f.lane, gates: [], amounts: [], size: { ...askSize([]), text: f.size.text, max: f.size.max, basis: f.size.basis }, people: [], edges: [], claims: [], questions: [], action: null, offers: [], dates: [], history: [], awards: [], rank: null, rankReason: "" });

/** Adding one copies its evidence into the records. Every fact keeps its page, and every rule still unsettled becomes a question. */
export async function decideFind(k: string, b: In) {
  const to = one(b.to, ["kept", "passed"] as const, "what to do with it"), who = need(b.by, "Your name"), reason = typeof b.reason === "string" ? b.reason.trim() : "", all = await getIntel(), f = all?.finds.find((x) => x.key === k); if (!f) throw new Refused("That find does not exist.", 404);
  if (to === "passed" && !reason) throw new Refused("Say why, so the next round knows."); if (f.orgId) throw new Refused("It is already on your list.", 409);
  return tx(async (q) => {
    let org: string | null = null;
    if (to === "kept") {
      org = slug(f.name).slice(0, 90); if ((await q.query("select 1 from org where id=$1", [org])).rows.length) throw new Refused("An organization with this name is already listed.", 409);
      await addClaimSource(q); await q.query("insert into org(id,name,kind,cohort,website,place,lat,lng,focus,need,decision,source_id,cell) values($1,$2,$3,'institution',$4,$5,$6,$7,'[]',$8,$9,'web','Research')", [org, f.name, f.kind === "company" ? "company" : "foundation", f.site, f.city || null, f.lat, f.lng, f.dossier?.need || null, `Found by research on ${all!.day}. ${reason}`.trim()]);
      const urls = (xs: Fact[]) => [...new Set(xs.map((x) => x.url))].slice(0, 6), pick = (...k: string[]) => f.facts.filter((x) => k.includes(x.kind)), put = async (field: string, text: string, from: Fact[]) => { if (text) await addClaim(q, org!, `${org}/${field}`, field, text, urls(from), "Research round"); }, plain = (t: string) => t.replace(/\s*\[[^\]]*\]/g, "");
      await put("notes", [f.case, f.against && `Against: ${f.against}`].filter(Boolean).join(" "), f.facts); await put("funds", plain(f.dossier?.profile ?? pick("focus").slice(0, 3).map((x) => x.text).join(" ")), pick("focus", "rule", "filing")); await put("precedent", pick("award").slice(0, 6).map((x) => x.text).join(" "), pick("award")); await put("framing", plain(f.dossier?.framing ?? ""), pick("focus"));
      for (const [c, r] of Object.entries(f.ratings)) if (r.value !== "Unknown") await q.query("insert into rating(org_id,criterion,value,revision,origin,reason) values($1,$2,$3,1,'research',$4)", [org, c, r.value, r.reason]);
      for (const g of f.gates) { const id = `${org}/gate/${slug(g.rule).slice(0, 80)}`; await q.query("insert into gate(id,org_id,rule,state,origin,basis,cell) values($1,$2,$3,$4,'research',$5,'Research round') on conflict do nothing", [id, org, g.rule, g.state, g.reason]); if (g.state === "unresolved") await q.query("insert into question(id,org_id,kind,target,text,why) values($1,$2,'gate',$3,$4,$5) on conflict do nothing", [`q/${id}`, org, id, `Can RSF confirm: ${g.rule}?`, `${f.name} cannot move forward until this is settled.`]); }
      if (f.size.max) await q.query("insert into amount(id,org_id,kind,label,min,max,cell,origin) values($1,$2,'range',$3,$4,$5,'Research round','research')", [`${org}/amount/research`, org, f.size.basis, f.past.low && f.past.high === f.size.max ? f.past.low : null, f.size.max]);
      let n = 0; for (const p of pick("contact").sort((a, b) => Number(b.data.name === f.dossier?.person?.name) - Number(a.data.name === f.dossier?.person?.name)).slice(0, 4)) await q.query("insert into person(id,org_id,name,title,channel,why,url,cell,ord,origin) values($1,$2,$3,$4,$5,$6,$7,'Research round',$8,'research') on conflict do nothing", [`${org}/${slug(p.data.name!)}`, org, p.data.name, p.data.title, p.data.email ?? p.data.phone ?? null, p.data.name === f.dossier?.person?.name ? plain(f.dossier!.person!.why) : p.text, p.url, n++]);
      for (const d of pick("deadline").filter((x) => x.data.day)) await q.query("insert into key_date(id,org_id,label,day,kind,cell,origin,src) values($1,$2,$3,$4,'closes','Research round','research',$5) on conflict do nothing", [`${org}/date/${uid(d.id)}`, org, `${f.name}: ${d.data.program || "deadline"}`, d.data.day, d.url]);
      if (f.dossier?.actions[0]) await q.query("insert into action(id,org_id,text,ask,caution) values($1,$2,$3,$4,$5) on conflict do nothing", [`${org}/next`, org, plain(f.dossier.actions[0]), plain(f.dossier.ask.first), f.dossier.unsure[0] ? `Not known yet: ${plain(f.dossier.unsure[0])}` : ""]);
    }
    await q.query("insert into find(key,state,org_id,reason,by_name) values($1,$2,$3,$4,$5) on conflict(key) do update set state=excluded.state,org_id=excluded.org_id,reason=excluded.reason,by_name=excluded.by_name,at=now()", [k, to, org, reason, who]);
    await audit(q, "find", org ?? k, `${to === "kept" ? "Added from research" : "Passed on"}: ${f.name}`, null, { reason }, who); return { orgId: org };
  });
}
const addClaimSource = (q: Parameters<typeof addClaim>[0]) => q.query("insert into source(id,title,kind,audience,handling,digest) values('web','Public web page','web','internal','Public page read by the app or a researcher. Clear exact wording before using it outside RSF.','live') on conflict(id) do nothing");
