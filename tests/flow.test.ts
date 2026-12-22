import { afterAll, beforeAll, expect, it } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import JSZip from "jszip";

let m: typeof import("@/db/mutations"), q: typeof import("@/db/queries"), c: typeof import("@/db/client"), r: typeof import("@/import/run"), x: typeof import("@/export/create"), dir: string;
beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(process.env.RSF_TEST_TMP ?? os.tmpdir(), "rsf-"));
  Object.assign(process.env, { RSF_DATASET: "demo", RSF_DB_DIR: "memory://", RSF_EXPORT_DIR: dir });
  c = await import("@/db/client"); m = await import("@/db/mutations"); q = await import("@/db/queries"); r = await import("@/import/run"); x = await import("@/export/create");
  await c.db();
});
afterAll(() => fs.rm(dir, { recursive: true, force: true }));
const find = async (id: string) => (await q.getProspects()).find((p) => p.id === id)!;
const docText = async (file: string) => (await (await JSZip.loadAsync(await fs.readFile(path.join(dir, file)))).file("word/document.xml")!.async("string")).replace(/<[^>]+>/g, " ");
const S = "quarry-street-dental", QID = `q/${S}/sponsor`;

it("imports both workbook orientations with cell addresses and no problems", async () => {
  const p = await r.previewImport(await c.db(), await r.loadSources(c.sourceDir()));
  expect(p.problems).toEqual([]); expect(p.added).toBe(0); expect(p.changed).toEqual([]);
  const a = await find("alder-county-giving-fund");
  expect(a.rank).toBe(1); expect(a.claims.find((k) => k.field === "opening")!.cell).toBe("Lead Sheet!B9");
  expect((await q.getProspects()).filter((o) => o.cohort === "institution")).toHaveLength(15);
});

it("reads workbooks whose XML uses a namespace prefix", async () => {
  const { readCells } = await import("@/import/xlsx"), file = path.join(c.sourceDir(), "workbook.xlsx"), zip = await JSZip.loadAsync(await fs.readFile(file));
  for (const n of ["xl/workbook.xml", "xl/sharedStrings.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]) {
    const xml = await zip.file(n)!.async("string");
    zip.file(n, xml.replace(/<(\/?)([A-Za-z])/g, "<$1x:$2").replace('xmlns="', 'xmlns:x="'));
  }
  const out = path.join(dir, "prefixed.xlsx"); await fs.writeFile(out, await zip.generateAsync({ type: "nodebuffer" }));
  const plain = await readCells(file);
  expect(plain.size).toBeGreaterThan(200); expect([...(await readCells(out))]).toEqual([...plain]);
});

it("carries one sponsor from flyer to staff answer to filtered export", async () => {
  expect((await find(S)).action!.status).toBe("waiting");
  await expect(m.answerQuestion(QID, { by: "", visibility: "internal", participated: "yes", followUp: "yes" })).rejects.toThrow(/name/);
  await m.answerQuestion(QID, { by: "Test Staff", visibility: "confidential", participated: "yes", followUp: "yes", contribution: "SECRET-GIFT $400", coordinator: "Pat Coordinator" });
  const a = (await find(S)).action!;
  expect(a.status).toBe("open"); expect(a.caution).toContain("Do not quote prices");

  let d = await m.buildDraft(S, "email");
  expect(d.missing.join()).toContain("cleared");
  await expect(x.exportDraft(S, "email", false)).rejects.toThrow(/Not ready to send/);
  const cl = (await find(S)).claims[0];
  await m.clearClaim(cl.id, { excerpt: "Thank you for being part of our 2026 golf day.", by: "Test Staff", revision: cl.revision });
  d = await m.buildDraft(S, "email");
  expect(d.missing).toEqual([]);
  const e = await x.exportDraft(S, "email", false), t = await docText(e.file);
  expect(t).toContain("Thank you for being part of our 2026 golf day.");
  for (const leak of ["SECRET-GIFT", "Pat Coordinator", "$200", "$400", "logo appears"]) expect(t).not.toContain(leak);
  expect((await x.exportDraft(S, "email", false)).id).toBe(e.id);
});

it("re-imports without losing people's work, and keeps old revisions", async () => {
  const pg = await c.db(), src = await r.loadSources(c.sourceDir());
  src.cells.set("Lead Sheet!B9", "Confirm county residents served. New cycle announced.");
  src.cells.set("Lead Sheet!E7", "Range withdrawn");
  const res = await r.commitImport(pg, src, "Test");
  expect(res.changed.map((k) => k.id).sort()).toEqual(["alder-county-giving-fund/opening", "lantern-community-fund/scale"]);
  expect(res.problems.join()).toContain("no longer says");
  expect((await find("lantern-community-fund")).size.max).toBeNull();
  const { rows } = await pg.query("select revision,current from claim where id='alder-county-giving-fund/opening' order by revision");
  expect(rows).toEqual([{ revision: 1, current: false }, { revision: 2, current: true }]);
  expect((await find(S)).action!.status).toBe("open");
  expect((await r.commitImport(pg, src, "Test")).changed).toEqual([]);
});

it("keeps edited draft sections and offers the new wording beside them", async () => {
  const d = await m.getDraft(S, "email");
  await m.saveDraft(S, "email", { expectedRevision: d!.revision, sections: [{ key: "ask", body: "My own words", locked: true }] });
  await m.answerQuestion(QID, { by: "Test Staff", visibility: "internal", participated: "no", followUp: "yes" });
  const ask = (await m.buildDraft(S, "email")).sections.find((s) => s.key === "ask")!;
  expect(ask.body).toBe("My own words"); expect(ask.proposed).toContain("introductory");
  await expect(m.saveDraft(S, "email", { expectedRevision: 1, sections: [] })).rejects.toThrow(/somewhere else/);
});

it("stops outreach when a sponsor declines", async () => {
  await m.answerQuestion(QID, { by: "Test Staff", visibility: "internal", participated: "yes", followUp: "no" });
  await expect(m.buildDraft(S, "email")).rejects.toThrow(/does not want/);
  await expect(x.exportDraft(S, "email", true)).rejects.toThrow(/does not want/);
});

it("keeps invitation-only funders off the shortlist until staff confirm an invitation", async () => {
  const sl = await q.getShortlist(), swap = sl.rows.map((k) => (k.rank === 5 ? { ...k, orgId: "redwood-letters-foundation" } : k));
  await expect(m.saveShortlist({ rows: swap, note: "try", expectedRevision: sl.revision })).rejects.toThrow(/fails an eligibility rule/);
  await m.answerQuestion("q/redwood-letters-foundation/gate/rsf-has-been-invited-to-apply", { by: "Test Staff", visibility: "internal", result: "pass", evidence: "Letter received" });
  expect((await m.saveShortlist({ rows: swap, note: "invited", expectedRevision: sl.revision })).revision).toBe(sl.revision + 1);
  await expect(m.saveShortlist({ rows: swap, note: "stale", expectedRevision: sl.revision })).rejects.toThrow(/newer ranking/);
});

it("shows the running cap and reports course gaps honestly", async () => {
  expect((await find("coastline-run-club")).size.max).toBe(2500);
  const course = await q.getCourse();
  expect(course).toHaveLength(13); expect(course.find((k) => k.id === "E10")!.state).toBe("blocked");
  expect(course.find((k) => k.id === "E00")!.state).toBe("pending");
});

it("exports the lead sheet in course order as plain text", async () => {
  const e = await x.exportCycle("lead-sheet"), wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path.join(dir, e.file));
  const L = wb.getWorksheet("Lead Sheet")!;
  expect((L.getRow(2).values as string[]).slice(1)).toEqual(["Organization Name", "Mission Alignment Rationale", "Partnership Size Fit", "Giving Program Details", "Warm Connection Potential", "Right Contact(s)", "Value Prop Framing Note", "Outreach Priority Tier"]);
  expect(L.rowCount).toBe(7);
  wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((k) => expect(k.formula).toBeFalsy())));
  expect((await x.exportCycle("lead-sheet")).reused).toBe(true);
  expect((await x.exportCycle("recommendations")).file).toMatch(/pptx$/);
});
