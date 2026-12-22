import fs from "node:fs/promises";
import path from "node:path";
import { DATASET } from "./client";
export const recordingDir = () => process.env.RSF_RECORDING_DIR ?? path.resolve("data/recordings", DATASET);
export const NAME = /^presentation-[\d-]+-(?:voice|screen)\.webm$/;
export async function listRecordings() { const out: { name: string; mb: number; day: string }[] = []; for (const f of await fs.readdir(recordingDir()).catch(() => [] as string[])) if (NAME.test(f)) { const s = await fs.stat(path.join(recordingDir(), f)); out.push({ name: f, mb: Math.max(0.1, Math.round(s.size / 104857.6) / 10), day: new Date(s.mtimeMs).toLocaleDateString("en-CA") }); } return out.sort((a, b) => b.name.localeCompare(a.name)); }
