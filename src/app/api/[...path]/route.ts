import fs from "node:fs/promises";
import path from "node:path";
import { ACTOR, db, exportDir, keep, sourceDir, undoSave } from "@/db/client";
import * as m from "@/db/mutations";
import { guard, HOSTED } from "@/app/guard";
import { getProspects } from "@/db/queries";
import * as r from "@/db/records";
import * as e from "@/research/engine";
import { checkDocLink } from "@/research/doclink";
import { exportCycle, exportDoc, exportDraft, exportSheet } from "@/export/create";
import * as pe from "@/db/people";
import * as so from "@/db/sources";
import { mergeOrgs, undoMerge } from "@/db/merge";
import { checkBackup, makeBackup, readBackup, restoreBackup } from "@/db/backup";
import { commitImport, loadSources, previewImport } from "@/import/run";
import { decideFind, getIntel, takeWinners } from "@/db/intel";
import { decideGiver, getGivers } from "@/db/donors";
import { saveAbout } from "@/db/about";
import { saveOpinion } from "@/db/opinions";
import { getIdeas } from "@/db/ideas";
import { checkSearch, passFor, startSearch, stepSearch } from "@/db/live";
import { same } from "@/proxy";
import { rewriteDraft, saveLetter, writeLetter } from "@/db/letters";
import type { Format } from "@/domain/compose";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ path: string[] }> };
const TYPES: Record<string, string> = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };

/** The hosted copy keeps nothing between visits, so the file travels in the answer instead of waiting on disk. */
async function made(r: { id: string; file: string; reused: boolean }) { return Response.json(HOSTED ? { ...r, data: `data:${TYPES[r.file.split(".").pop()!]};base64,${(await fs.readFile(path.join(exportDir(), r.file))).toString("base64")}` } : r); }
const missing = (): never => { throw new m.Refused("Not found.", 404); };
const makesFile = (req: Request) => /\/api\/exports$/.test(new URL(req.url).pathname);
/** Writing an email with the AI can take a minute or two. */
export const maxDuration = 300;
async function handle(req: Request, ctx: Ctx) {
  try {
    const write = req.method !== "GET";
    guard(req, write, makesFile(req));
    const p = (await ctx.params).path.map(decodeURIComponent), b = write ? await req.json().catch(() => { throw new m.Refused("The request was not valid JSON."); }) : {};
    // These keep their own notes in storage, so they are not a change to the records until a search is finished.
    if (p[0] === "research") { const site = `https://${req.headers.get("host")}`; if (!write) return Response.json(await checkSearch(site)); if (p[1] === "step") { if (!same(req.headers.get("x-rsf-search") ?? "", passFor(Number(b.n)))) throw new m.Refused("Not found.", 404); return Response.json(await stepSearch(b, site)); } return Response.json(await startSearch(b, site)); }
    if (p[0] === "undo" && req.method === "POST") return Response.json(await undoSave(Number(p[1]), m.need(b.by, "Your name")));
    return write && !makesFile(req) ? await keep(String(b.by ?? b.author ?? ""), () => act(req, p, b)) : await act(req, p, b);
  } catch (e) {
    if (e instanceof m.Refused) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "That did not work. Nothing was saved. Check the terminal for details." }, { status: 500 });
  }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each handler checks its own fields
async function act(req: Request, p: string[], b: any): Promise<Response> {
    const at = (method: string, root: string) => req.method === method && p[0] === root, id = p.slice(1).join("/");
    if (at("GET", "prospects")) { const x = (await getProspects()).find((o) => o.id === id); if (!x) throw new m.Refused("Not found.", 404); return Response.json(x); }
    if (at("GET", "exports")) {
      const { rows: [x] } = await (await db()).query<{ file: string }>("select file from export where id=$1", [id]);
      if (!x) throw new m.Refused("Not found.", 404);
      return new Response(new Uint8Array(await fs.readFile(path.join(exportDir(), x.file))), { headers: { "content-type": TYPES[x.file.split(".").pop()!], "content-disposition": `attachment; filename="${x.file}"` } });
    }
    if (at("GET", "photos")) return new Response(new Uint8Array(await pe.photoFile(id)), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } });
    if (at("GET", "backups")) return new Response(new Uint8Array(await readBackup(id)), { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${id}"` } });
    if (at("GET", "finds")) { const all = (await getIntel())?.finds ?? []; return Response.json(id ? all.filter((f) => f.key === id) : all); }
    if (at("GET", "donors")) return Response.json((await getGivers()).filter((d) => d.state === "new"));
    if (at("POST", "donors")) return Response.json(await decideGiver(id, b));
    if (at("POST", "finds")) return Response.json(id === "winners" ? await takeWinners(b) : await decideFind(id, b));
    if (at("POST", "photos")) return Response.json(b.do === "find" ? await pe.findPhoto(id) : b.do === "decide" ? await pe.decidePhoto(id, b) : await pe.putPhoto(id, b));
    if (at("POST", "individuals")) return Response.json(await pe.addIndividual(b));
    if (at("POST", "awards")) return Response.json(id ? await pe.testAward(id, b) : await pe.saveAward(b));
    if (at("POST", "files")) return Response.json(id ? await so.useFile(id, b) : await so.addFile(b));
    if (at("POST", "facts")) return Response.json(await so.recheck(id, b));
    if (at("POST", "sources")) return Response.json(await so.deleteSource(b));
    if (at("POST", "merges")) return Response.json(id ? await undoMerge(Number(id), b) : await mergeOrgs(b));
    if (at("POST", "schedule")) return Response.json(b.now === "dates" ? await e.refreshDates() : b.now === "round" ? await e.autoRound() : await e.saveSchedule(b));
    if (at("POST", "backups")) return Response.json(!id ? await makeBackup(b.by) : b.do === "check" ? await checkBackup(id) : await restoreBackup(id, b));
    if (at("POST", "questions")) return Response.json(await m.answerQuestion(id, b));
    if (at("POST", "clearance")) return Response.json(await m.clearClaim(id, b));
    if (at("PUT", "shortlist")) return Response.json(await m.saveShortlist(b));
    if (at("PATCH", "actions")) return Response.json(await m.updateAction(id, b));
    if (at("POST", "notes")) return Response.json(await m.addNote(b));
    if (at("POST", "cycles")) return Response.json(p[2] === "passes" ? await e.startPass(p[1], b) : p[2] === "stop" ? await e.stopPass(p[1]) : p[2] === "limits" ? await e.setLimits(p[1], b) : p[2] === "close" ? await e.closeCycle(p[1]) : p[2] === "read" ? await e.readPage(p[1], b) : p.length === 1 ? await e.startCycle(b) : missing(), { status: p[2] === "passes" ? 202 : 200 });
    if (at("GET", "cycles")) { e.kick(); const { rows } = await (await db()).query("select n,state,calls,candidates,findings,(select count(*)::int from job j where j.cycle_id=p.cycle_id and j.pass=p.n and j.state in('queued','running')) as left from pass p where cycle_id=$1 order by n desc limit 1", [id]); return Response.json(rows[0] ?? { state: "none", left: 0 }); }
    if (at("POST", "searches")) return Response.json(await r.logSearch(b));
    if (at("POST", "candidates")) return Response.json(await r.decideCandidate(id, b));
    if (at("POST", "findings")) return Response.json(await r.decideFinding(id, b));
    if (at("POST", "ratings")) return Response.json(await r.rate(id, b));
    if (at("POST", "people")) return Response.json(await r.addPerson(id, b));
    if (at("POST", "interactions")) return Response.json(await r.logInteraction(id, b));
    if (at("POST", "needs")) return Response.json(await r.saveNeed(id || null, b));
    if (at("POST", "concepts")) return Response.json(await r.saveConcept(b));
    if (at("POST", "comparables")) return Response.json(await r.saveComparable(b));
    if (at("PATCH", "comparables")) return Response.json(await r.pickComparable(id, b));
    if (at("POST", "practices")) return Response.json(await r.savePractice(b));
    if (at("PUT", "writing")) return Response.json(await r.saveWriting(id, b));
    if (at("POST", "snapshots")) return Response.json(await r.takeSnapshot(b));
    if (at("POST", "links")) return Response.json(await checkDocLink(id));
    if (at("POST", "course")) return Response.json(await m.attest(id, b));
    if (at("POST", "imports")) { const src = await loadSources(sourceDir()), q = await db(); return Response.json(b.commit ? await commitImport(q, src, ACTOR) : await previewImport(q, src)); }
    if (at("POST", "about")) return Response.json(await saveAbout(b));
    if (at("POST", "opinions")) return Response.json(await saveOpinion(id, b, (await getIdeas())?.tags[id]));
    if (at("POST", "letters")) return Response.json(await writeLetter(id));
    if (at("PUT", "letters")) return Response.json(await saveLetter(id, b));
    if (at("POST", "drafts") && p[3] === "rewrite") return Response.json(await rewriteDraft(p[1], p[2] as Format, b));
    if (at("POST", "drafts")) return Response.json(await m.buildDraft(p[1], p[2] as Format));
    if (at("PUT", "drafts")) return Response.json(await m.saveDraft(p[1], p[2] as Format, b));
    if (at("POST", "exports")) {
      if (b.kind === "draft") return await made(await exportDraft(String(b.orgId), b.format, b.wip === true, b.pdf === true));
      if (b.kind === "lead-sheet" || b.kind === "recommendations") return await made(await exportCycle(b.kind, b.pdf === true));
      if (b.kind === "longlist" || b.kind === "peer-analysis" || b.kind === "handoff") return await made(await exportSheet(b.kind, b.by));
      if (b.kind === "document") return await made(await exportDoc(String(b.id), b.wip === true, b.pdf === true));
      throw new m.Refused("Unknown export.");
    }
    throw new m.Refused("Not found.", 404);
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH };
