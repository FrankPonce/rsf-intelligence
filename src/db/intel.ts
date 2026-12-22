import { cache } from "react";
import { audit, db } from "./client";
import { need, Refused, tx } from "./mutations";
import { getProspects, type Prospect } from "./queries";
import { putGate, putLinks, putPeople, takeIn } from "./runs";
import { addClaim, one, uid, type In } from "./records";
import { standing, type Standing } from "@/domain/settle";
import { nextMove, type Shown } from "@/domain/door";
import { sizeOf, type Fact } from "@/domain/facts";
import { domainOf, entityKey } from "@/domain/research";
import { askSize, slug, type Ranked } from "@/domain/rules";
import type { Cand, Dossier, Run } from "@/intel/run";
import type { Signal } from "@/domain/signals";
import type { Donor } from "@/domain/donors";

/** Where a funder sits on the map: its town, never a street address. */
const TOWN: Record<string, [number, number]> = { "santa cruz": [36.974, -122.031], aptos: [36.977, -121.899], capitola: [36.975, -121.953], soquel: [36.988, -121.957], "scotts valley": [37.051, -122.015], watsonville: [36.91, -121.757], felton: [37.051, -122.073], monterey: [36.6, -121.895], salinas: [36.677, -121.656], seaside: [36.611, -121.852], marina: [36.684, -121.802], "pacific grove": [36.618, -121.917], carmel: [36.555, -121.923], "carmel valley": [36.48, -121.733], "pebble beach": [36.567, -121.947], castroville: [36.766, -121.758], "king city": [36.213, -121.126], hollister: [36.852, -121.402], gilroy: [37.006, -121.568], "morgan hill": [37.13, -121.654], "san jose": [37.336, -121.886], "los gatos": [37.236, -121.962], "santa clara": [37.354, -121.955], "mountain view": [37.386, -122.084], "palo alto": [37.442, -122.143], "los altos": [37.385, -122.114], "menlo park": [37.453, -122.182], sunnyvale: [37.369, -122.036], cupertino: [37.323, -122.032] };
export const townOf = (city: string) => TOWN[city.split(",")[0].toLowerCase().trim()] as [number, number] | undefined;
export type Find = {
  key: string; name: string; kind: string; city: string; site: string | null; lat: number | null; lng: number | null; place: number; stand: Standing; move: Shown; lane: Cand["lane"]; found: string; state: "new" | "kept" | "passed"; orgId: string | null; closed: boolean;
  size: { text: string; max: number | null; basis: string }; case: string; against: string; ratings: Cand["ratings"]; gates: Cand["gates"]; facts: Fact[]; routes: Cand["routes"]; past: Cand["past"]; dossier: Dossier | null; steps: { question: string; did: string; got: string }[];
  offers: { id: string; title: string; what: string; points: number; to: string }[];
  /** The rare reasons to call: a birthday, an interest, some news. That they give money is not one. */
  reasons: Pick<Signal, "id" | "kind" | "text" | "quote" | "url" | "person" | "year" | "read">[];
};
export type Intel = { id: string; day: string; stats: Run["stats"]; stop: string; log: string[]; finds: Find[]; donors: Donor[] };

const ORDER: Signal["kind"][] = ["milestone", "interest", "took part", "change"];
export type Mark = Pick<Find, "offers" | "reasons">;
/** Ideas and reasons by the record they belong to, for screens that do not need the whole file. */
export const getMarks = cache(async (): Promise<Record<string, Mark>> => Object.fromEntries(((await getIntel())?.finds ?? []).filter((f) => f.orgId && (f.offers.length || f.reasons.length)).map((f) => [f.orgId!, { offers: f.offers, reasons: f.reasons }])));
const key = (c: Pick<Cand, "ein" | "name">) => (c.ein ? "ein-" + c.ein : "name-" + slug(c.name)).slice(0, 90);
/** "The San Francisco Foundation" boils down to a place, and a place is not a name. */
const place = (k: string) => k.replace(/ county$/, "") in TOWN || /^(san francisco|oakland|sacramento|silicon valley|central coast|bay area|northern california|california)( county)?$/.test(k);
/** The same organization under a slightly different name, a tax ID apart. The name decides first. A web address only counts when a single record has it. */
export function twinOf(c: { name: string; site: string | null }, ps: Pick<Prospect, "id" | "name" | "website" | "cohort">[]) {
  const a = entityKey(c.name), able = ps.filter((p) => p.cohort !== "event"), near = (p: { name: string }) => { const b = entityKey(p.name); return (b.length > 5 && !place(b) && a.startsWith(b + " ")) || (a.length > 5 && !place(a) && b.startsWith(a + " ")); };
  const named = able.find((p) => entityKey(p.name) === a) ?? able.find(near); if (named || !c.site) return named ?? null;
  const at = domainOf(c.site), same = able.filter((p) => p.website && domainOf(p.website) === at); return at && same.length === 1 ? same[0] : null;
}
export const getIntel = cache(async (): Promise<Intel | null> => {
  await takeIn(); const q = await db(), row = (await q.query<{ id: string; day: string; data: Run }>("select id,to_char(at,'YYYY-MM-DD') as day,data from intel order by at desc limit 1")).rows[0]; if (!row) return null;
  const ps = await getProspects(), said = new Map((await q.query<{ key: string; state: "kept" | "passed"; org_id: string | null }>("select key,state,org_id from find")).rows.map((x) => [x.key, x])), r = row.data;
  return { id: row.id, day: row.day, stats: r.stats, stop: r.stop, log: r.log ?? [], donors: r.donors ?? [], finds: r.cands.filter((c) => c.judged).map((c, i) => {
    const k = key(c), d = said.get(k), twin = d?.org_id ?? twinOf(c, ps)?.id ?? null, t = townOf(c.city), s = sizeOf(c.facts, new Set(c.shut), c.past, c.pick), day = new Date().toISOString().slice(0, 10), m = nextMove(c.gates, day), why = c.facts.find((x) => c.gates.find((g) => g.rule === m.rule)?.facts.includes(x.id));
    return { key: k, name: c.name.replace(/(foundation|fund|trust)\s+c\/?o\s.*$/i, "$1"), kind: c.kind, city: c.city, site: c.site, lat: t?.[0] ?? null, lng: t?.[1] ?? null, place: i + 1, stand: standing(c.gates, day), move: { ...m, src: why?.url ?? c.site, checked: why?.read ?? row.day }, lane: c.lane, found: c.found[0] ?? "", state: d?.state ?? "new", orgId: twin, closed: c.preselected, size: s, case: c.case, against: c.against, ratings: c.ratings, gates: c.gates, facts: c.facts, routes: c.routes, past: c.past, dossier: c.dossier, steps: r.steps.filter((x) => x.org === c.id).map((x) => ({ question: x.question, did: x.did, got: x.got })),
      offers: (r.opps ?? []).flatMap((o) => { const at = o.verdict !== "drop" && o.openings.find((x) => x.cand === c.id && x.verdict !== "drop"); return at ? [{ id: o.id, title: o.title, what: o.what, points: o.points, to: at.person ? `${at.person.name}, ${at.person.title}` : "" }] : []; }).sort((a, b) => b.points - a.points).slice(0, 4),
      reasons: (r.signals?.[c.id] ?? []).filter((s) => s.kind !== "gives" && s.kind !== "event").sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map(({ id, kind, text, quote, url, person, year, read }) => ({ id, kind, text, quote, url, person, year, read })) };
  }) };
});
/** Finds nobody has listed yet, shaped so the map and the list can show them beside everything else. */
export const asProspect = (f: Find): Prospect => ({ id: "find:" + f.key, name: f.name, kind: f.kind === "company" ? "company" : "foundation", cohort: "found", website: f.site, place: f.city || null, lat: f.lat, lng: f.lng, focus: [], need: f.dossier?.need || null, decision: "", ratings: Object.fromEntries(Object.entries(f.ratings).map(([k, v]) => [k, v.value])), lane: f.lane, stand: f.stand, move: f.move, gates: [], amounts: [], size: { ...askSize([]), text: f.size.text, max: f.size.max, basis: f.size.basis }, people: [], edges: [], claims: [], questions: [], action: null, offers: [], dates: [], history: [], awards: [], rank: null, rankReason: "" });

/** Rules settled, a plan written, and nobody has passed on them: the ones to call first. */
export const winners = (i: Intel | null) => (i?.finds ?? []).filter((f) => f.lane === "eligible" && f.dossier && f.state !== "passed");
/** One press makes the research's five the shortlist. The old ranking stays in the history. */
export async function takeWinners(b: In) {
  const by = need(b.by, "Your name"), i = await getIntel(), five = winners(i).slice(0, 5); if (five.length < 5) throw new Refused(`Research has ${five.length} ready so far. The shortlist needs five.`);
  const rows: Ranked[] = []; for (const [n, f] of five.entries()) rows.push({ orgId: f.orgId ?? (await decideFind(f.key, { to: "kept", by, reason: "One of the research's first five." })).orgId!, rank: n + 1, reason: f.case });
  // Read fresh: the ones just added are not in this request's copy of the list.
  return tx(async (q) => { const rev = (await q.query<{ n: number }>("select coalesce(max(revision),0)::int n from shortlist")).rows[0].n; await q.query("insert into shortlist(revision,actor,note,rows,warnings) values($1,$2,$3,$4,'[]')", [rev + 1, by, `The research's five, from ${i!.day}`, JSON.stringify(rows)]); await audit(q, "shortlist", "shortlist", `Shortlist set to the research's five: ${five.map((f) => f.name).join(", ")}`, null, rows, by); return { revision: rev + 1 }; });
}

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
      for (const g of f.gates) await putGate(q, org, f.name, g, f.facts); await putLinks(q, org, f);
      if (f.size.max) await q.query("insert into amount(id,org_id,kind,label,min,max,cell,origin) values($1,$2,'range',$3,$4,$5,'Research round','research')", [`${org}/amount/research`, org, f.size.basis, f.past.low && f.past.high === f.size.max ? f.past.low : null, f.size.max]);
      await putPeople(q, org, f);
      for (const d of pick("deadline").filter((x) => x.data.day)) await q.query("insert into key_date(id,org_id,label,day,kind,cell,origin,src) values($1,$2,$3,$4,'closes','Research round','research',$5) on conflict do nothing", [`${org}/date/${uid(d.id)}`, org, `${f.name}: ${d.data.program || "deadline"}`, d.data.day, d.url]);
      if (f.dossier?.actions[0]) await q.query("insert into action(id,org_id,text,ask,caution) values($1,$2,$3,$4,$5) on conflict do nothing", [`${org}/next`, org, plain(f.dossier.actions[0]), plain(f.dossier.ask.first), f.dossier.unsure[0] ? `Not known yet: ${plain(f.dossier.unsure[0])}` : ""]);
    }
    await q.query("insert into find(key,state,org_id,reason,by_name) values($1,$2,$3,$4,$5) on conflict(key) do update set state=excluded.state,org_id=excluded.org_id,reason=excluded.reason,by_name=excluded.by_name,at=now()", [k, to, org, reason, who]);
    await audit(q, "find", org ?? k, `${to === "kept" ? "Added from research" : "Passed on"}: ${f.name}`, null, { reason }, who); return { orgId: org };
  });
}
const addClaimSource = (q: Parameters<typeof addClaim>[0]) => q.query("insert into source(id,title,kind,audience,handling,digest) values('web','Public web page','web','internal','Public page read by the app or a researcher. Clear exact wording before using it outside RSF.','live') on conflict(id) do nothing");
