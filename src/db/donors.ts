import { cache } from "react";
import { audit, db } from "./client";
import { asProspect, getIntel, townOf, type Find } from "./intel";
import { need, Refused, tx } from "./mutations";
import { addIndividual } from "./people";
import { getProspects, type Prospect } from "./queries";
import { one, type In } from "./records";
import { sameHome, type Donor } from "@/domain/donors";

/** A donor research found, with where it stands: new, added to the records, or passed on. */
export type Giver = Donor & { state: "new" | "kept" | "passed"; orgId: string | null; funder: { id: string; name: string } | null };
export const getGivers = cache(async (): Promise<Giver[]> => {
  const i = await getIntel(); if (!i?.donors.length) return [];
  const ps = (await getProspects()).filter((p) => p.cohort === "individual"), said = new Map((await (await db()).query<{ key: string; state: "kept" | "passed"; org_id: string | null }>("select key,state,org_id from find where key like 'donor:%'")).rows.map((x) => [x.key, x]));
  return i.donors.map((d) => { const s = said.get("donor:" + d.id), own = s?.org_id ?? ps.find((p) => sameHome([p.name], d.people))?.id ?? null, f = d.via?.ein ? i.finds.find((x) => x.key === "ein-" + d.via!.ein) : undefined; return { ...d, state: own ? "kept" : s?.state ?? "new", orgId: own, funder: f && f.state !== "passed" ? { id: f.orgId ?? "find:" + f.key, name: f.name } : null }; });
});
/** The map shows the town their foundation names, never a home. */
export const giverRow = (d: Giver): Prospect => { const t = townOf(d.city); return { ...asProspect({ key: "", name: d.name, kind: "foundation", city: d.city, site: d.via?.site ?? null, lat: t?.[0] ?? null, lng: t?.[1] ?? null, ratings: {}, dossier: null, lane: "provisional", size: { text: "Not set", max: null, basis: "" } } as unknown as Find), id: "donor:" + d.id, kind: "individual", cohort: "individual" }; };

export async function decideGiver(id: string, b: In) {
  const to = one(b.to, ["kept", "passed"] as const, "what to do with them"), by = need(b.by, "Your name"), reason = typeof b.reason === "string" ? b.reason.trim() : "", d = (await getGivers()).find((x) => x.id === id); if (!d) throw new Refused("That donor does not exist.", 404);
  if (to === "passed" && !reason) throw new Refused("Say why, so the next round knows."); if (d.orgId) throw new Refused("They are already on your list.", 409);
  const way = d.ways.find((w) => w.way !== "lead"), org = to === "kept" ? (await addIndividual({ name: d.name, by, place: d.city, tie: `${way ? way.note : "No tie to RSF found yet."} ${d.proofs.slice(0, 3).map((p) => p.text).join(" ")} ${reason}`.trim(), basis: [...new Set(d.proofs.map((p) => p.url))].slice(0, 4).join(" ") })).orgId : null;
  return tx(async (q) => { if (org) await q.query("insert into action(id,org_id,text,ask,caution) values($1,$2,$3,'','') on conflict do nothing", [`${org}/next`, org, d.door]); await q.query("insert into find(key,state,org_id,reason,by_name) values($1,$2,$3,$4,$5) on conflict(key) do update set state=excluded.state,org_id=excluded.org_id,reason=excluded.reason,by_name=excluded.by_name,at=now()", ["donor:" + id, to, org, reason, by]); if (to === "passed") await audit(q, "find", "donor:" + id, `Passed on: ${d.name}`, null, { reason }, by); return { orgId: org }; });
}
