/**
 * Runs the research from start to finish. The search itself never opens the workbook.
 * `npm run research` runs it all, then finishes the longlist: whoever is already listed gets the same reading, and open rules get settled.
 * `npm run research -- resume <file> from=links` runs it again from one step: pages, links, settle, audit, strategy, donors, dossiers or course. From donors or signals it does only that part and keeps the rest. `from=strategy only` redoes the ideas and stops.
 * `from=needs` looks again for help with each need. Add `problem="We need a way to ..."` and it looks only for ways to solve that one.
 * `npm run research -- blind` never looks at the longlist, for the benchmark. `-- resume <file>` picks one up again.
 */
import fs from "node:fs";
if (!process.env.RSF_AI_KEY_FILE && !process.env.RSF_AI_KEY && fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
process.env.RSF_DB_DIR = "memory://"; process.env.RSF_NO_RUNS = "1"; // Reads its own copy of the records, so the app can stay open.
const a = process.argv.slice(2), at = a.indexOf("resume"), log = (s: string) => console.log(s);
(async () => {
  const { LIMITS, research } = await import("../src/intel/run"), limits = Object.fromEntries(a.filter((x) => /^\w+=\d+$/.test(x)).map((x) => x.split("=")).filter(([k]) => k in LIMITS).map(([k, v]) => [k, Number(v)]));
  let r = at >= 0 ? JSON.parse(fs.readFileSync(a[at + 1], "utf8")) : undefined; const { HOME } = await import("../src/intel/run"), { onFile } = await import("../src/db/onfile"), { getAbout } = await import("../src/db/about"), { linesOf } = await import("../src/domain/rsf"), rsf = a.includes("blind") ? undefined : await getAbout().catch(() => undefined), said = rsf && { own: linesOf(rsf, new Date().toISOString().slice(0, 10)), partners: rsf.partners, wants: { needs: rsf.needs, limits: rsf.limits, problems: [...rsf.problems, ...a.filter((x) => x.startsWith("problem=")).map((x) => x.slice(8))], offers: rsf.offers } };
  const from = a.find((x) => x.startsWith("from="))?.slice(5); const old = r && structuredClone(r); if (r && from) { if (!["pages", "links", "settle", "audit", "nearby", "needs", "channels", "strategy", "notes", "signals", "donors", "dossiers", "course"].includes(from)) throw new Error("Start from pages, links, settle, audit, nearby, needs, channels, strategy, notes, signals, donors, dossiers or course."); if (from === "links") delete r.profile.ties; if (from !== "course") r.id = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-"); r.stage = from === "links" ? "settle" : from; }
  // Part of a round starts from the whole of it. A new one starts from the newest finished one.
  const last = () => { const f = fs.existsSync(HOME) ? fs.readdirSync(HOME).filter((x) => x.endsWith(".json") && x.slice(0, -5) !== r?.id).sort().reverse() : []; for (const x of f) { const y = JSON.parse(fs.readFileSync(`${HOME}/${x}`, "utf8")); if (y.stage === "done") return y; } return undefined; }, was = a.includes("blind") ? undefined : from ? old : last(); if (from && r) delete r.kept;
  if (r?.stage !== "done") r = await research({ was, ...said, limits, resume: r, log, donorsOnly: from === "donors", ideasOnly: a.includes("only"), problemsOnly: from === "needs" && a.some((x) => x.startsWith("problem=")), hold: !a.includes("blind") && !r?.cands.some((c: { org?: string }) => c.org), known: r?.cands.some((c: { org?: string }) => c.org) ? await onFile() : undefined });
  if (!a.includes("blind") && !r.cands.some((c: { org?: string }) => c.org)) { r = await research({ was, ...said, resume: r, known: await onFile(), log }); }
  console.log(`Saved ${r.id}. ${r.stats.pages} pages, ${r.stats.calls} AI calls, ${r.stats.seconds}s`); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
