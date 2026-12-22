import fs from "node:fs/promises";
import path from "node:path";
import { ACTOR, db, exportDir, sourceDir } from "@/db/client";
import * as m from "@/db/mutations";
import { getProspects } from "@/db/queries";
import { exportCycle, exportDraft } from "@/export/create";
import { commitImport, loadSources, previewImport } from "@/import/run";
import type { Format } from "@/domain/compose";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ path: string[] }> };
const TYPES: Record<string, string> = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };

/** The app has no sign-in yet, so it only answers this machine, and only its own pages may write. */
function guard(req: Request, write: boolean) {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, ""), origin = req.headers.get("origin");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) throw new m.Refused("This app only runs locally.", 403);
  if (write && (!req.headers.get("content-type")?.startsWith("application/json") || (origin && new URL(origin).host !== req.headers.get("host")))) throw new m.Refused("Request refused.", 403);
}
async function handle(req: Request, ctx: Ctx) {
  try {
    const write = req.method !== "GET";
    guard(req, write);
    const p = (await ctx.params).path.map(decodeURIComponent), b = write ? await req.json().catch(() => { throw new m.Refused("The request was not valid JSON."); }) : {};
    const at = (method: string, root: string) => req.method === method && p[0] === root, id = p.slice(1).join("/");
    if (at("GET", "prospects")) { const x = (await getProspects()).find((o) => o.id === id); if (!x) throw new m.Refused("Not found.", 404); return Response.json(x); }
    if (at("GET", "exports")) {
      const { rows: [x] } = await (await db()).query<{ file: string }>("select file from export where id=$1", [id]);
      if (!x) throw new m.Refused("Not found.", 404);
      return new Response(new Uint8Array(await fs.readFile(path.join(exportDir(), x.file))), { headers: { "content-type": TYPES[x.file.split(".").pop()!], "content-disposition": `attachment; filename="${x.file}"` } });
    }
    if (at("POST", "questions")) return Response.json(await m.answerQuestion(id, b));
    if (at("POST", "clearance")) return Response.json(await m.clearClaim(id, b));
    if (at("PUT", "shortlist")) return Response.json(await m.saveShortlist(b));
    if (at("PATCH", "actions")) return Response.json(await m.updateAction(id, b));
    if (at("POST", "notes")) return Response.json(await m.addNote(b));
    if (at("POST", "course")) return Response.json(await m.attest(id, b));
    if (at("POST", "imports")) { const src = await loadSources(sourceDir()), q = await db(); return Response.json(b.commit ? await commitImport(q, src, ACTOR) : await previewImport(q, src)); }
    if (at("POST", "drafts")) return Response.json(await m.buildDraft(p[1], p[2] as Format));
    if (at("PUT", "drafts")) return Response.json(await m.saveDraft(p[1], p[2] as Format, b));
    if (at("POST", "exports")) return Response.json(b.kind === "draft" ? await exportDraft(String(b.orgId), b.format, b.wip === true) : b.kind === "lead-sheet" || b.kind === "recommendations" ? await exportCycle(b.kind) : (() => { throw new m.Refused("Unknown export."); })());
    throw new m.Refused("Not found.", 404);
  } catch (e) {
    if (e instanceof m.Refused) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "That did not work. Nothing was saved. Check the terminal for details." }, { status: 500 });
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH };
