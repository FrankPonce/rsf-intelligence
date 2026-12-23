import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { Journal, JOURNAL, type Entry, type Store } from "../src/db/journal";
import { SCHEMA } from "../src/db/schema";

const shelf = () => { const m = new Map<number, string>(); let down = false; return { down: (v: boolean) => { down = v; }, m, async read(n: number) { return m.has(n) ? (JSON.parse(m.get(n)!) as Entry) : null; }, async write(e: Entry) { if (down) throw new Error("offline"); if (m.has(e.seq)) return false; m.set(e.seq, JSON.stringify(e)); return true; }, async last() { return Math.max(0, ...m.keys()); } } satisfies Store & Record<string, unknown>; };
let a: PGlite, b: PGlite, s: ReturnType<typeof shelf>, A: Journal, B: Journal;
const ORG = "insert into org(id,name,kind,cohort) values($1,$2,'foundation','institution')", line = (q: PGlite, t: string) => q.query("insert into audit(actor,kind,subject,summary) values('Ana','x','x',$1)", [t]);
const names = async (q: PGlite) => (await q.query<{ name: string }>("select name from org order by id")).rows.map((r) => r.name), lines = async (q: PGlite) => (await q.query<{ summary: string }>("select summary from audit order by id")).rows.map((r) => r.summary);
beforeAll(async () => { a = new PGlite("memory://"); b = new PGlite("memory://"); await Promise.all([a.exec(SCHEMA), b.exec(SCHEMA)]); }, 60_000);
afterAll(async () => { await Promise.all([a.close(), b.close()]); });
beforeEach(async () => { for (const q of [a, b]) await q.exec("truncate org,audit cascade; drop table if exists journal,change cascade; alter sequence audit_id_seq restart"); s = shelf(); [A, B] = [await Journal.open(a, s), await Journal.open(b, s)]; (B as unknown as { every: number }).every = 0; (A as unknown as { every: number }).every = 0; });

test("a save in one place shows up in the other", async () => {
  await A.save("Ana", async () => { await a.query(ORG, ["1", "Harbor Trust"]); await line(a, "Added Harbor Trust"); }); await B.fresh();
  expect(await names(b)).toEqual(["Harbor Trust"]); expect((await b.query<{ what: string; by_name: string }>("select what,by_name from journal")).rows).toEqual([{ what: "Added Harbor Trust", by_name: "Ana" }]);
});
test("two saves at the same moment both survive", async () => {
  const hold = s.write; let first = true; s.write = async (e) => { if (first) { first = false; await B.save("Bo", async () => { await b.query(ORG, ["2", "Second"]); await line(b, "second"); }); } return hold(e); };
  await A.save("Ana", async () => { await a.query(ORG, ["1", "First"]); await line(a, "first"); }); await B.fresh();
  for (const q of [a, b]) { expect(await names(q)).toEqual(["First", "Second"]); expect((await lines(q)).sort()).toEqual(["first", "second"]); }
});
test("two people changing the same record: the second one is told, and nothing is lost", async () => {
  await A.save("Ana", async () => { await a.query(ORG, ["1", "Old"]); }); await B.fresh();
  const hold = s.write; let first = true; s.write = async (e) => { if (first) { first = false; await B.save("Bo", async () => { await b.query("update org set name='From Bo'"); }); } return hold(e); };
  await expect(A.save("Ana", async () => { await a.query("update org set name='From Ana'"); })).rejects.toThrow(/same moment/); expect(await names(a)).toEqual(["From Bo"]);
});
test("when storage does not answer, the save did not happen", async () => {
  s.down(true); await expect(A.save("Ana", async () => { await a.query(ORG, ["1", "Lost"]); })).rejects.toThrow(/could not be saved/); expect(await names(a)).toEqual([]);
  s.down(false); await A.save("Ana", async () => { await a.query(ORG, ["2", "Kept"]); }); await B.fresh(); expect(await names(b)).toEqual(["Kept"]);
});
test("undo puts it back, once, and not over a newer change", async () => {
  await A.save("Ana", async () => { await a.query(ORG, ["1", "Before"]); await line(a, "Added"); }); await A.save("Ana", async () => { await a.query("update org set name='After'"); await line(a, "Renamed"); });
  await expect(A.undo(1, "Ana")).rejects.toThrow(/afterwards/); await A.undo(2, "Ana"); expect(await names(a)).toEqual(["Before"]); await expect(A.undo(2, "Ana")).rejects.toThrow(/already/);
  await B.fresh(); expect(await names(b)).toEqual(["Before"]); expect((await lines(b)).at(-1)).toBe("Undid: Renamed");
});
test("a copy that opens later catches up, and new history lines keep counting", async () => {
  for (let i = 0; i < 15; i++) await A.save("Ana", async () => { await a.query(ORG, [String(i).padStart(2, "0"), `N${i}`]); await line(a, `l${i}`); });
  await b.exec("truncate org,audit cascade; drop table journal,change cascade; alter sequence audit_id_seq restart"); await b.exec(JOURNAL); await line(b, "local only"); B = await Journal.open(b, s);
  expect((await names(b)).length).toBe(15); expect((await lines(b)).sort()).toEqual([...Array.from({ length: 15 }, (_, i) => `l${i}`), "local only"].sort());
  await B.save("Bo", async () => { await line(b, "next"); }); expect((await lines(b)).at(-1)).toBe("next");
});
test("a save that fails halfway leaves nothing behind", async () => { await expect(A.save("Ana", async () => { await a.query(ORG, ["1", "Half"]); throw new Error("no"); })).rejects.toThrow("no"); expect(await names(a)).toEqual([]); expect(s.m.size).toBe(0); });
