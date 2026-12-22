import { db } from "@/db/client";
import { getDraft, recordExport, Refused } from "@/db/mutations";
import { getProspects, getShortlist } from "@/db/queries";
import { FORMATS, type Format } from "@/domain/compose";
import { draftDocx, draftPptx, leadWorkbook, recommendationsPptx, type DraftSnapshot } from "./render";

export async function exportDraft(orgId: string, format: Format, wip: boolean) {
  const d = await getDraft(orgId, format), p = (await getProspects()).find((x) => x.id === orgId);
  if (!d || !p) throw new Refused("Create the draft first.", 404);
  if (d.audience === "external" && p.action?.status === "suppressed") throw new Refused(`Staff said ${p.name} does not want a follow-up.`, 403);
  // Clearance can lapse after a draft was written, so check again at the door.
  const lapsed = d.audience === "external" ? d.sections.filter((s) => s.claimIds.some((id) => { const c = p.claims.find((x) => x.id === id); return !c?.cleared || c.cleared.revision !== c.revision; })) : [];
  if (lapsed.length) throw new Refused("A fact in this draft changed after it was cleared. Clear the new wording, then refresh the draft.", 409);
  if (d.audience === "external" && d.missing.length && !wip) throw new Refused(`Not ready to send. ${d.missing.join(" ")}`, 422);
  const incomplete = d.audience === "external" && d.missing.length > 0;
  const snap: DraftSnapshot = { org: p.name, label: FORMATS.find((f) => f.key === format)!.label, format, audience: d.audience, revision: d.revision, sections: d.sections.map(({ key, heading, body }) => ({ key, heading, body })), missing: d.missing, wip: incomplete };
  const deck = format === "deck";
  return recordExport(orgId, format, deck ? "pptx" : "docx", d.audience, incomplete, snap, () => (deck ? draftPptx(snap) : draftDocx(snap)));
}

export async function exportCycle(kind: "lead-sheet" | "recommendations") {
  const q = await db(), sl = await getShortlist(), prospects = await getProspects();
  if (!sl.rows.length) throw new Refused("Rank the shortlist first.", 422);
  const process = (await q.query<{ label: string; text: string }>("select label,text from process_note order by ord")).rows;
  const link = (await q.query<{ link: string | null }>("select link from attestation where requirement='E11'")).rows[0]?.link ?? null;
  const base = { prospects, shortlist: sl.rows, process, processLink: link };
  if (kind === "lead-sheet") return recordExport("cycle", kind, "xlsx", "internal", false, base, () => leadWorkbook(base));
  const peers = (await q.query<{ peer: string; category: string; text: string }>("select peer,category,text from peer_cell order by ord,cell")).rows;
  const snap = { ...base, peers };
  return recordExport("cycle", kind, "pptx", "internal", false, snap, () => recommendationsPptx(snap));
}
