import { afterAll, beforeAll, expect, it } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
let c: typeof import("@/db/client"), q: typeof import("@/db/queries"), dir: string, open: { org: string; id: string }[];
const rows = async <T = Record<string, unknown>>(s: string, a: unknown[] = []) => (await (await c.db()).query<T>(s, a)).rows;
const cand = (org: string, gates: unknown[]) => ({ id: org, ein: null, name: org, kind: "foundation", city: "Aptos, CA", site: "https://example.org/", found: ["x"], period: null, preselected: false, past: { count: 0, median: null, low: null, high: null, total: 0, local: 0, fitting: 0 }, facts: [], ratings: {}, gates, shut: [], case: "They fund youth sport nearby. They have said so twice.", against: "", routes: [], points: 1, lane: "eligible", seed: 0, judged: 1, links: [], read: [], dossier: null, org });
beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(process.env.RSF_TEST_TMP ?? os.tmpdir(), "rsf-")); Object.assign(process.env, { RSF_DATASET: "demo", RSF_DB_DIR: "memory://", RSF_INTEL_DIR: path.join(dir, "intel") });
  c = await import("@/db/client"); q = await import("@/db/queries"); await c.db(); open = await rows("select org_id as org,id from gate where state='unresolved' order by id limit 2"); expect(open).toHaveLength(2);
  // A person has already answered the second one.
  await rows("update gate set state='fail',origin='staff',basis='Pat: they said no' where id=$1", [open[1].id]);
  await rows("insert into writing(key,body,author,revision) values('E02/channels','My own words.','Pat',3)");
  const gate = (id: string) => ({ id, rule: "x", state: "pass", reason: "Serves athletes there.", facts: ["r1"], how: "date", day: "2099-03-01", edge: "closes", sure: true });
  const run = { id: "t1", started: "2026-12-22T00:00:00Z", ended: "2026-12-22T01:00:00Z", stage: "done", profile: null, cands: open[0].org === open[1].org ? [cand(open[0].org, open.map((o) => gate(o.id)))] : open.map((o) => cand(o.org, [gate(o.id)])), objectives: [], steps: [], log: [], stats: { pages: 1 }, stop: "", limits: {},
    course: { writing: { "E02/channels": "Research words.", "E02/collateral": "Research words. Two of them." }, comparables: [], practices: [{ who: "A", workflow: "b", problem: "c", result: "d", needs: "e", relevance: "f", unmeasured: "g", basis: "vendor", url: "https://a.org" }], searches: [{ strategy: "warm", query: "q", url: null, found: 2, note: "n" }], counter: [{ cand: "a", name: "A", text: "Close." }], left: [] } };
  await fs.mkdir(path.join(dir, "intel")); await fs.writeFile(path.join(dir, "intel", "t1.json"), JSON.stringify(run));
});
afterAll(() => fs.rm(dir, { recursive: true, force: true }));
it("settles what was open and leaves a person's answer alone", async () => {
  const ps = await q.getProspects(), g = ps.flatMap((p) => p.gates), a = g.find((x) => x.id === open[0].id)!, b = g.find((x) => x.id === open[1].id)!;
  expect(a).toMatchObject({ state: "pass", origin: "research", day: "2099-03-01", edge: "closes" }); expect(b).toMatchObject({ state: "fail", origin: "staff", basis: "Pat: they said no" });
  expect(await rows("select status,answered_by from question where target=$1", [open[0].id])).toEqual([{ status: "answered", answered_by: "Research" }]);
});
it("fills empty course answers and never replaces written ones", async () => {
  const w = await q.getWriting(); expect(w["E02/channels"]).toMatchObject({ body: "My own words.", author: "Pat", revision: 3 }); expect(w["E02/collateral"].author).toBe("Research"); expect(await q.getPractices()).toHaveLength(1);
});
it("takes a run in once, however many times it is asked", async () => {
  await Promise.all([q.getProspects(), q.getShortlist(), q.getProspects()]); expect((await rows("select 1 from search where by_name='Research'"))).toHaveLength(1); expect(await rows("select 1 from intel")).toHaveLength(1); expect(await rows("select 1 from audit where kind='counterargument'")).toHaveLength(1);
});
