import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { guard } from "@/app/guard";
import { audit, DATASET } from "@/db/client";
import { Refused, tx } from "@/db/mutations";
import { NAME, recordingDir } from "@/db/recordings";
export const dynamic = "force-dynamic";
const MAX = 2_000_000_000;
const wrap = (fn: (req: Request) => Promise<Response>) => async (req: Request) => { try { return await fn(req); } catch (e) { if (e instanceof Refused) return Response.json({ error: e.message }, { status: e.status }); console.error(e); return Response.json({ error: "That did not work. Nothing was saved." }, { status: 500 }); } };
const at = (req: Request) => { const f = new URL(req.url).searchParams.get("f") ?? ""; if (!NAME.test(f) || !fs.existsSync(path.join(recordingDir(), f))) throw new Refused("Not found.", 404); return path.join(recordingDir(), f); };

/** Written straight to disk as it arrives, because an hour of screen recording does not fit in memory. */
export const POST = wrap(async (req) => {
  const type = req.headers.get("content-type") ?? "", kind = type.startsWith("video/webm") ? "screen" : type.startsWith("audio/webm") ? "voice" : null; if (!kind) throw new Refused("Only recordings made here can be saved.");
  guard(req, true, false, type.slice(0, 10));
  const by = decodeURIComponent(req.headers.get("x-by") ?? "").trim(); if (!by) throw new Refused("Your name is required."); if (req.headers.get("x-consent") !== "yes") throw new Refused("Confirm that everyone who can be heard agreed."); if (!req.body) throw new Refused("The recording is empty.");
  const name = `presentation-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}-${kind}.webm`, to = path.join(recordingDir(), name); let size = 0;
  await fs.promises.mkdir(recordingDir(), { recursive: true });
  try { await pipeline(Readable.fromWeb(req.body as never), async function* (s) { for await (const c of s) { size += c.length; if (size > MAX) throw new Refused("The recording is over 2 GB. Record in shorter parts."); yield c; } }, fs.createWriteStream(to + ".part")); if (!size) throw new Refused("The recording is empty."); await fs.promises.rename(to + ".part", to); } catch (e) { await fs.promises.rm(to + ".part", { force: true }); throw e; }
  await tx((q) => audit(q, "recording", "presentation", `Saved ${name}`, null, { consent: true, dataset: DATASET }, by));
  return Response.json({ name, summary: `Saved as ${name}` });
});
export const GET = wrap(async (req) => {
  guard(req, false); const f = at(req), size = fs.statSync(f).size, m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/), from = m ? (m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))) : 0, to = m?.[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (from > to || from >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  return new Response(Readable.toWeb(fs.createReadStream(f, { start: from, end: to })) as unknown as ReadableStream, { status: m ? 206 : 200, headers: { "content-type": f.includes("-voice") ? "audio/webm" : "video/webm", "content-length": String(to - from + 1), "accept-ranges": "bytes", ...(m ? { "content-range": `bytes ${from}-${to}/${size}` } : {}) } });
});
export const DELETE = wrap(async (req) => { guard(req, true); const f = at(req); await fs.promises.rm(f); await tx((q) => audit(q, "recording", "presentation", `Deleted ${path.basename(f)}`)); return Response.json({ summary: "Deleted" }); });
