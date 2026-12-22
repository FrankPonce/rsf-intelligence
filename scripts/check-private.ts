/** Dry run of the private import in memory. Prints counts and mapping problems, never record contents. */
process.env.RSF_DB_DIR = "memory://"; process.env.RSF_DATASET = "private";
(async () => {
  const { db, sourceDir } = await import("../src/db/client"), { previewImport, loadSources } = await import("../src/import/run"), { getProspects, getCourse } = await import("../src/db/queries");
  const p = await previewImport(await db(), await loadSources(sourceDir()));
  console.log({ institutions: p.institutions, unchanged: p.unchanged, problems: p.problems });
  const ps = await getProspects();
  console.table(ps.filter((x) => x.cohort === "institution").map((x) => ({ id: x.id, rank: x.rank, lane: x.lane, size: x.size.text, people: x.people.length, edges: x.edges.map((e) => e.state[0]).join("") })));
  for (const r of await getCourse()) console.log(r.id, r.state, r.findings);
  process.exit(0);
})();
