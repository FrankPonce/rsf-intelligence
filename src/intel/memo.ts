/** Answers already paid for and pages already read, kept on disk while a long run is under way. A run that stops halfway goes through the same steps again and is given the same answers at once. Off unless RSF_MEMO_DIR is set. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
const dir = () => process.env.RSF_MEMO_DIR, asked = new Map<string, number>();
export async function memo<T>(kind: string, input: unknown, f: () => Promise<T>): Promise<T> {
  const d = dir(); if (!d) return f();
  // The same question asked twice on purpose gets two answers, the first time and every time after.
  const h = crypto.createHash("sha256").update(JSON.stringify([kind, input])).digest("hex").slice(0, 32), n = asked.get(h) ?? 0; asked.set(h, n + 1); const file = path.join(d, h.slice(0, 2), `${h}-${n}.json`);
  try { return JSON.parse(fs.readFileSync(file, "utf8")) as T; } catch { /* not asked yet */ }
  const out = await f(); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + ".part", JSON.stringify(out)); fs.renameSync(file + ".part", file); return out;
}
