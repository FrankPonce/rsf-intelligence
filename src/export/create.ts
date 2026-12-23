import { db } from "@/db/client";
import { getDraft, recordExport, Refused } from "@/db/mutations";
import { getIdeas } from "@/db/ideas";
import { getComparables, getPractices, getProspects, getResearch, getShortlist, getSnapshots, getWriting } from "@/db/queries";
import { DOCS, fieldsOf, gaps } from "@/domain/coursework";
import { diffSnap, STRATEGIES } from "@/domain/research";
import { CRITERIA } from "@/domain/rules";
import { snap } from "@/research/engine";
import { FORMATS, type Format } from "@/domain/compose";
import { courseDocx, coursePdf, draftDocx, draftPdf, draftPptx, gapPptx, plainWorkbook, type Sheet, leadWorkbook, recommendationsPptx, type DraftSnapshot } from "./render";

export async function exportDraft(orgId: string, format: Format, wip: boolean, pdf = false) {
  const d = await getDraft(orgId, format), p = (await getProspects()).find((x) => x.id === orgId);
  if (!d || !p) throw new Refused("Create the draft first.", 404);
  if (d.audience === "external" && p.action?.status === "suppressed") throw new Refused(`Staff said ${p.name} does not want a follow-up.`, 403);
  // Clearance can lapse after a draft was written, so check again at the door.
  const lapsed = d.audience === "external" ? d.sections.filter((s) => s.claimIds.some((id) => { const c = p.claims.find((x) => x.id === id); return !c?.cleared || !!c.stale || c.cleared.revision !== c.revision; })) : [];
  if (lapsed.length) throw new Refused("A fact in this draft changed after it was cleared, or its source did. Check it, then refresh the draft.", 409);
  if (d.audience === "external" && d.missing.length && !wip) throw new Refused(`Not ready to send. ${d.missing.join(" ")}`, 422);
  const incomplete = d.audience === "external" && d.missing.length > 0;
  const snap: DraftSnapshot = { org: p.name, label: FORMATS.find((f) => f.key === format)!.label, format, audience: d.audience, revision: d.revision, sections: d.sections.map(({ key, heading, body }) => ({ key, heading, body })), missing: d.missing, wip: incomplete };
  const deck = format === "deck";
  return recordExport(orgId, format, pdf ? "pdf" : deck ? "pptx" : "docx", d.audience, incomplete, snap, () => (deck ? draftPptx(snap, pdf) : pdf ? draftPdf(snap) : draftDocx(snap)));
}

export async function exportCycle(kind: "lead-sheet" | "recommendations", pdf = false) {
  if (pdf && kind === "lead-sheet") throw new Refused("Spreadsheets stay in Excel. Export a document or slides as PDF.");
  const q = await db(), sl = await getShortlist(), prospects = await getProspects();
  if (!sl.rows.length) throw new Refused("Rank the shortlist first.", 422);
  const process = (await q.query<{ label: string; text: string }>("select label,text from process_note order by ord")).rows;
  const link = (await q.query<{ link: string | null }>("select link from attestation where requirement='E11'")).rows[0]?.link ?? null;
  const base = { prospects, shortlist: sl.rows, process, processLink: link };
  if (kind === "lead-sheet") return recordExport("cycle", kind, "xlsx", "internal", false, base, () => leadWorkbook(base));
  const peers = (await q.query<{ peer: string; category: string; text: string }>("select peer,category,text from peer_cell order by ord,cell")).rows;
  const snap = { ...base, peers, ideas: ((await getIdeas())?.top ?? []).map((i) => ({ who: i.who, why: i.why, title: i.title })) };
  return recordExport("cycle", kind, pdf ? "pdf" : "pptx", "internal", false, snap, () => recommendationsPptx(snap, pdf));
}

const NAMES: Record<string, string> = { E01: "Context memo", E02: "RSF Fundraising Research", E07: "Project3_ShortlistingCriteria", E11: "Project3_ProcessNote" };
/** Course documents are finished only when every section is there at the length asked for. */
export async function exportDoc(id: string, wip: boolean, pdf = false) {
  const d = DOCS.find((x) => x.id === id); if (!d) throw new Refused("Unknown document.");
  const w = await getWriting(), missing = gaps(id, w), authors = [...new Set(fieldsOf(id).map((f) => w[f.key]?.author).filter(Boolean))], get = (k: string) => w[`${id}/${k}`]?.body ?? "";
  if (missing.length && !wip) throw new Refused(`Not finished. ${missing.join(" ")}`, 422);
  if (id === "E06") { const s = { gap: get("gap"), rsf: get("rsf"), peers: get("peers"), ai: get("ai"), action: get("action"), wip: !!missing.length }; return recordExport("course", d.file, pdf ? "pdf" : "pptx", "internal", s.wip, s, () => gapPptx(s, pdf)); }
  // The course names these files Project3_..._FirstLast.
  const author = authors.join(", ") || "No author yet", tail = authors.length ? (id.startsWith("E0") && id !== "E07" ? ` - ${author}` : `_${author.replace(/[^\p{L}]/gu, "")}`) : "";
  const s = { title: NAMES[id] + tail, author, wip: !!missing.length, sections: fieldsOf(id).map((f) => ({ heading: f.label, body: w[f.key]?.body ?? "" })) };
  return recordExport("course", d.file, pdf ? "pdf" : "docx", "internal", s.wip, s, () => (pdf ? coursePdf(s) : courseDocx(s)));
}

const label = (k: string) => STRATEGIES.find((s) => s.key === k)?.label ?? k;
export async function exportSheet(kind: "longlist" | "peer-analysis" | "handoff", by?: string) {
  const q = await db(), ps = await getProspects(), inst = ps.filter((p) => p.cohort === "institution"), r = await getResearch();
  const searches: Sheet = { name: "Searches", header: ["Date", "Who", "Strategy", "Source", "Search", "Result", "Found", "Note"], rows: r.searches.map((s) => [s.day, s.by_name, label(s.strategy), s.provider, s.query, { ok: "Results", empty: "Nothing found", failed: "Could not be read" }[s.state] ?? s.state, s.found, s.note]), widths: [12, 16, 22, 12, 44, 18, 8, 50] };
  let sheets: Sheet[];
  if (kind === "longlist") {
    if (!by?.trim()) throw new Refused("Enter your name for the shared sheet.");
    const found = new Map((await q.query<{ org_id: string; strategy: string; day: string }>("select org_id,strategy,to_char(at,'YYYY-MM-DD') as day from candidate where org_id is not null")).rows.map((x) => [x.org_id, x]));
    sheets = [{ name: "Long list", header: ["Date", "Your Name", "Organization Name", "Which criteria it matches", "How you found it"], widths: [14, 22, 34, 48, 34], rows: inst.map((p) => [found.get(p.id)?.day ?? "Before this app", by.trim(), p.name, CRITERIA.filter((c) => ["Strong", "Partial"].includes(p.ratings[c.key])).map((c) => c.label).join(", ") || "Not rated yet", found.has(p.id) ? label(found.get(p.id)!.strategy) : "Original research workbook"]) }];
  } else if (kind === "peer-analysis") {
    const cells = (await q.query<{ peer: string; category: string; text: string }>("select peer,category,text from peer_cell order by ord,cell")).rows, peers = [...new Set(cells.map((c) => c.peer))], cats = [...new Set(cells.map((c) => c.category))], comp = await getComparables(), prac = await getPractices(), w = await getWriting();
    if (!cells.length && !comp.length && !prac.length) throw new Refused("Record at least one peer or practice first.", 422);
    sheets = [
      { name: "Peer analysis", header: ["Question", ...peers], widths: [26, ...peers.map(() => 52)], rows: cats.map((c) => [c, ...peers.map((p) => cells.find((x) => x.peer === p && x.category === c)?.text ?? "Not recorded")]) },
      { name: "Peers considered", header: ["Date", "Researcher", "Organization", "Location", "Mission", "Revenue", "Role", "Why comparable", "Open question", "Link", "Chosen"], widths: [12, 18, 30, 20, 40, 22, 16, 44, 34, 34, 10], rows: comp.map((c) => [c.day, c.by_name, c.name, c.place, c.mission, c.revenue, c.role, c.why, c.question, c.url, c.picked ? "Yes" : ""]) },
      { name: "AI practices", header: ["Who", "What they do", "Problem", "Result", "What it takes", "Why it matters to RSF", "Not measured", "Who reported it", "Link"], widths: [26, 40, 34, 34, 30, 40, 34, 18, 34], rows: [...prac.map((p) => [p.who, p.workflow, p.problem, p.result, p.needs, p.relevance, p.unmeasured, p.basis, p.url]), ...(w["E05/synthesis"] ? [["Synthesis", w["E05/synthesis"].body]] : [])] }, searches];
  } else {
    const last = (await getSnapshots())[0], files = (await q.query<{ file: string; audience: string; wip: boolean; day: string }>("select file,audience,wip,to_char(at,'YYYY-MM-DD') as day from export order by at desc")).rows;
    sheets = [
      { name: "Next steps", header: ["Priority", "Organization", "Next step", "Ask", "Watch out for", "Owner", "Due", "Status"], widths: [10, 32, 46, 40, 46, 18, 12, 12], rows: ps.filter((p) => p.action).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).map((p) => [p.rank, p.name, p.action!.text, p.action!.ask, p.action!.caution, p.action!.owner ?? "No owner", p.action!.due, p.action!.status]) },
      { name: "Open questions", header: ["Organization", "Question", "Why it matters"], widths: [32, 60, 60], rows: ps.flatMap((p) => p.questions.filter((x) => x.status === "open").map((x) => [p.name, x.text, x.why])) },
      { name: "Dates", header: ["Date", "What", "Organization"], widths: [12, 50, 34], rows: ps.flatMap((p) => p.dates.map((d) => [d.day, d.label, p.name])).sort((a, b) => a[0].localeCompare(b[0])) },
      { name: "Changes", header: ["Item", "What changed", "Before", "Now"], widths: [36, 18, 50, 50], rows: last ? diffSnap(last.data, await snap(q, ps)).map((d) => [d.org, d.what, d.before, d.after]) : [["No earlier snapshot to compare with"]] },
      { name: "Prospects reviewed", header: ["Name", "Found through", "Decision", "Reason", "Link"], widths: [36, 22, 14, 50, 40], rows: r.candidates.map((c) => [c.program ? `${c.name}: ${c.program}` : c.name, label(c.strategy), c.state, c.reason, c.url]) }, searches,
      { name: "Files", header: ["Date", "File", "For", "State"], widths: [12, 60, 14, 18], rows: files.map((f) => [f.day, f.file, f.audience === "external" ? "Outside readers" : "RSF only", f.wip ? "Work in progress" : "Generated"]) }];
  }
  return recordExport("cycle", kind, "xlsx", "internal", false, sheets, () => plainWorkbook(sheets));
}
