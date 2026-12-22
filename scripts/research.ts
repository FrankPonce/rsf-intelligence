/** Runs the research from start to finish without opening the workbook. `npm run research`, or `npm run research -- resume <file>`. */
import fs from "node:fs";
import { LIMITS, research, type Limits } from "../src/intel/run";
if (!process.env.RSF_AI_KEY_FILE && !process.env.RSF_AI_KEY && fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
const a = process.argv.slice(2), limits = Object.fromEntries(a.filter((x) => /^\w+=\d+$/.test(x)).map((x) => x.split("="))) as Record<string, string>, at = a.indexOf("resume");
const lim = Object.fromEntries(Object.entries(limits).filter(([k]) => k in LIMITS).map(([k, v]) => [k, Number(v)])) as Partial<Limits>;
research({ limits: lim, resume: at >= 0 ? JSON.parse(fs.readFileSync(a[at + 1], "utf8")) : undefined, log: (s) => console.log(s) }).then((r) => { console.log(`Saved ${r.id}. ${r.stats.pages} pages, ${r.stats.calls} AI calls, ${r.stats.seconds}s`); process.exit(0); }, (e) => { console.error(e); process.exit(1); });
