import { afterAll, beforeAll, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { diffSnap, entityKey, findTwin, htmlToText, missingAmounts, planPass, scanPage, type Org } from "@/domain/research";
import { composeOptions, eventMath, matchNeed, type Funder, type Need } from "@/domain/needs";
import { count, FIELDS, fits } from "@/domain/coursework";
import { checkUrl, isPublic } from "@/research/fetch";

let c: typeof import("@/db/client"), e: typeof import("@/research/engine"), r: typeof import("@/db/records"), q: typeof import("@/db/queries"), m: typeof import("@/db/mutations"), x: typeof import("@/export/create"), dir: string, id: string;
beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(process.env.RSF_TEST_TMP ?? os.tmpdir(), "rsf-"));
  Object.assign(process.env, { RSF_DATASET: "demo", RSF_DB_DIR: "memory://", RSF_EXPORT_DIR: dir });
  c = await import("@/db/client"); e = await import("@/research/engine"); r = await import("@/db/records"); q = await import("@/db/queries"); m = await import("@/db/mutations"); x = await import("@/export/create");
  await c.db();
});
afterAll(() => fs.rm(dir, { recursive: true, force: true }));
const by = "Test Person", find = async (o: string) => (await q.getProspects()).find((p) => p.id === o)!;

it("only connects to public https addresses", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "172.20.0.1", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fc00::1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:a00:1::"]) expect(isPublic(ip), ip).toBe(false);
  for (const ip of ["8.8.8.8", "2606:4700::1111"]) expect(isPublic(ip), ip).toBe(true);
  for (const u of ["http://example.org", "https://localhost/a", "https://127.0.0.1/", "https://[::1]/", "https://2130706433/", "https://user:pw@example.org", "https://example.org:8443", "https://www.linkedin.com/in/a", "file:///etc/passwd", "https://db.internal/"]) expect(() => checkUrl(u), u).toThrow();
  expect(checkUrl("https://example.org/a").hostname).toBe("example.org");
});

it("reads money, dates and rules from a page, and ignores scripts", () => {
  const t = htmlToText(`<script>var a="$9,999 grant award up to"</script><p>Awards range from $5,000 to $25,000 &amp; up.</p><p>Applications close March 15, 2027 at noon.</p><p>We do not fund general operating costs of any kind.</p><p>Welcome to our lovely website.</p>`);
  expect(t).not.toContain("9,999");
  expect(scanPage(t).map((f) => f.kind)).toEqual(["date", "amount", "rule"]);
  expect(missingAmounts("Up to $25K, once $40,000", t)).toEqual(["$40,000"]);
});

it("treats a shared tax ID as the same organization and a shared name as a question", () => {
  const known = [{ id: "a", name: "The Alder Fund, Inc.", ein: "123456789", domain: "alder.org" }, { id: "b", name: "State Parks", program: "Trails" }];
  expect(entityKey("The Alder Fund, Inc.")).toBe("alder");
  expect(findTwin({ name: "Other", ein: "123456789" }, known)).toMatchObject({ id: "a", sure: true });
  expect(findTwin({ name: "Alder Foundation" }, known)).toMatchObject({ id: "a", sure: false });
  expect(findTwin({ name: "State Parks", program: "Youth Access" }, known)).toBeNull();
});

it("checks eligibility on the top five before anything else", () => {
  const o = (x: Partial<Org>): Org => ({ id: "o", name: "O", rank: null, lane: "provisional", kind: "foundation", website: null, people: 1, urls: ["https://example.org/a"], openGates: 0, ...x });
  const jobs = planPass(2, { geography: "", focus: "" }, [o({ id: "late" }), o({ id: "five", rank: 5 }), o({ id: "gate", rank: 3, openGates: 1 })], false).sort((a, b) => a.priority - b.priority);
  expect(jobs.map((j) => (j.input as { orgId: string }).orgId)).toEqual(["gate", "five", "late"]);
  expect(planPass(4, { geography: "", focus: "" }, [o({ rank: 1, website: "https://example.org" })], false)).toEqual([]);
});

it("runs a pass, keeps failed searches and flags likely duplicates", async () => {
  id = (await e.startCycle({ name: "Winter", purpose: "New funders", geography: "Monterey Bay", focus: "youth sports", calls: 60, minutes: 30 })).id;
  await expect(e.startCycle({ name: "Two", purpose: "x", geography: "y", calls: 5, minutes: 5 })).rejects.toThrow(/already open/);
  await e.startPass(id); await e.settled();
  const s = await q.getResearch();
  expect(s.passes[0]).toMatchObject({ n: 1, state: "partial" }); expect(s.passes[0].stop_reason).toContain("could not be read");
  expect(s.searches.some((k) => k.state === "failed" && k.provider === "federal")).toBe(true); expect(s.searches.some((k) => k.state === "empty")).toBe(true);
  const names = s.candidates.map((k) => k.name);
  expect(names.filter((n) => n === "Cypress Point Youth Fund")).toHaveLength(1); expect(names).not.toContain("Pajaro Little League");
  expect(s.candidates.find((k) => k.name.startsWith("Lantern"))).toMatchObject({ state: "new", twin: "lantern-community-fund" });
  expect(s.passes[0].candidates).toBe(4);
});

it("adds an accepted prospect as unrated and unconfirmed", async () => {
  const k = (await q.getResearch()).candidates.find((n) => n.name === "Cypress Point Youth Fund")!;
  await expect(r.decideCandidate(k.id, { to: "accepted", by, reason: "" })).rejects.toThrow(/reason/);
  const { orgId } = await r.decideCandidate(k.id, { to: "accepted", by, reason: "Funds youth programs nearby." });
  const p = await find(orgId!); expect(p.lane).toBe("provisional"); expect(p.ratings).toEqual({}); expect(p.size.text).toBe("Range unknown");
  await r.rate(orgId!, { criterion: "mission", value: "Strong", by, reason: "Two youth grants on its filing." });
  expect((await find(orgId!)).ratings.mission).toBe("Strong");
});

it("turns a page sentence into a rule only when a person says so", async () => {
  await e.startPass(id); await e.settled();
  const f = (await q.getResearch()).findings, rule = f.find((k) => k.org_id === "alder-county-giving-fund" && k.kind === "rule")!;
  expect(f.some((k) => k.kind === "gone")).toBe(true); expect(rule.quote).toContain("501(c)(3)");
  // Five funders cite the same guidelines page. Each of them gets its own findings from it.
  expect(new Set(f.filter((k) => k.url === "https://example.org/guidelines").map((k) => k.org_id)).size).toBeGreaterThan(4);
  const before = (await find("alder-county-giving-fund")).gates.length;
  await r.decideFinding(rule.id, { by, use: "rule", label: "Applicant is a 501(c)(3)", state: "pass" });
  const p = await find("alder-county-giving-fund"); expect(p.gates).toHaveLength(before + 1); expect(p.claims.some((k) => k.field === "web")).toBe(true);
  await expect(r.decideFinding(rule.id, { by, use: "dismiss" })).rejects.toThrow(/already decided/);
  const a = f.find((k) => k.org_id === "alder-county-giving-fund" && k.kind === "amount")!; await r.decideFinding(a.id, { by, use: "cap", max: "1,500" });
  expect((await find("alder-county-giving-fund")).size.max).toBe(1500);
  // A workbook re-import must not undo what people decided here.
  const src = await (await import("@/import/run")).loadSources(c.sourceDir()); await (await import("@/import/run")).commitImport(await c.db(), src, "Test");
  expect((await find("alder-county-giving-fund")).size.max).toBe(1500); expect((await find("cypress-point-youth-fund")).ratings.mission).toBe("Strong");
});

it("pauses at the request limit and picks up where it stopped", async () => {
  await e.closeCycle(id); id = (await e.startCycle({ name: "Tight", purpose: "Test", geography: "Bay", calls: 3, minutes: 30 })).id;
  const { queued } = await e.startPass(id); await e.settled();
  let s = await q.getResearch(); expect(s.passes[0]).toMatchObject({ state: "paused", calls: 3 }); expect(s.jobs.filter((j) => j.state === "paused")).toHaveLength(queued - 3);
  await e.setLimits(id, { calls: 50, minutes: 30 }); await e.settled();
  s = await q.getResearch(); expect(s.passes[0].calls).toBe(queued); expect(s.jobs.every((j) => ["completed", "failed"].includes(j.state))).toBe(true);
});

it("recovers work a crashed process left behind, and stop keeps results", async () => {
  const pg = await c.db();
  await pg.query("insert into pass(cycle_id,n) values($1,2)", [id]);
  await pg.query("insert into job(id,cycle_id,pass,kind,label,input,priority,state,attempts,lease_until) values('crash',$1,2,'search','x',$2,0,'running',1,now()-interval '1 minute')", [id, JSON.stringify({ strategy: "womens", provider: "news", query: "again" })]);
  e.kick(); await e.settled();
  expect((await q.getResearch()).jobs.find((j) => j.id === "crash")).toMatchObject({ state: "completed", attempts: 2 });
  await pg.query("update pass set state='running' where cycle_id=$1 and n=2", [id]); await pg.query("insert into job(id,cycle_id,pass,kind,label,input,priority,not_before) values('later',$1,2,'search','x','{}',0,now()+interval '1 hour')", [id]);
  await e.stopPass(id); expect((await q.getResearch()).jobs.find((j) => j.id === "later")!.state).toBe("cancelled");
});

it("retries a slow source, then records the failure", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const t = await e.tools(), { SourceError } = await import("@/research/fetch"), news = t.providers.find((p) => p.key === "news")!; let n = 0;
  news.run = async () => { n++; throw new SourceError("The source asked us to slow down.", true, 20); };
  const pg = await c.db(); await pg.query("insert into pass(cycle_id,n) values($1,3)", [id]);
  await pg.query("insert into job(id,cycle_id,pass,kind,label,input,priority) values('slow',$1,3,'search','x',$2,0)", [id, JSON.stringify({ strategy: "womens", provider: "news", query: "slow" })]);
  e.kick(); await e.settled();
  expect(n).toBe(3); const s = await q.getResearch(); expect(s.jobs.find((j) => j.id === "slow")!.state).toBe("failed"); expect(s.searches.filter((k) => k.query === "slow")).toHaveLength(1);
  await expect(e.startPass(id)).rejects.toThrow(/unlikely to change|All four/);
});

it("matches a need without hiding what is unknown", () => {
  const n: Need = { id: "n", title: "Coaches", purpose: "operating", amount: 40000, uses: "Pay", people: "", place: "", needed_by: "2027-03-01", hours: null, outcome: "", by_name: "", closed: false };
  const f: Funder = { id: "f", name: "F", kind: "foundation", need: null, focus: ["Education"], lane: "provisional", size: { text: "", max: 10000 }, claims: [{ field: "funds", text: "Scholarships only; no operating costs." }], dates: [], suppressed: false, rank: null, contact: null, warm: false };
  const a = matchNeed(n, f, "2026-12-01"); expect(a.status).toBe("no"); expect(a.share).toBe(0.25); expect(a.reasons.find((k) => k.text.startsWith("Restricted"))!.text).toContain("no operating costs");
  const s = { ...n, purpose: "scholarships" }; expect(matchNeed(s, f, "2026-12-01").status).toBe("check");
  expect(matchNeed(s, { ...f, dates: [{ label: "", day: "2027-04-01", kind: "closes" }] }, "2026-12-01").status).toBe("no");
  const o = composeOptions(s, f, { name: "2026 Golf Tournament", confirmed: false }); expect(o).toHaveLength(3); expect(o[1].blocked).toContain("not confirmed"); expect(o[2].ask).toContain("$10,000"); expect(o[2].assumes.join()).toContain("$30,000");
  expect(eventMath({ players: 40, price: 200, sponsorship: 2000, fixed: 5000, perPlayer: 100, hours: 50 })).toEqual({ income: 10000, cost: 9000, net: 1000, perHour: 20, breakEven: 30 });
  expect(eventMath({ players: 10, price: 50, sponsorship: 0, fixed: 500, perPlayer: 60, hours: 0 })).toMatchObject({ breakEven: null, perHour: null });
});

it("records contact history and respects a request to stop", async () => {
  await r.logInteraction("harbor-trades-trust", { kind: "meeting", day: "2026-11-01", by, note: "Good call", next: "Send the budget" });
  expect((await find("harbor-trades-trust")).action).toMatchObject({ text: "Send the budget", ask: "", caution: "" });
  await expect(r.logInteraction("harbor-trades-trust", { kind: "note", day: "2999-01-01", by, note: "x" })).rejects.toThrow(/not happened yet/);
  await r.logInteraction("harbor-trades-trust", { kind: "decision", outcome: "stop", day: "2026-11-02", by, note: "Asked us to stop" });
  await expect(m.buildDraft("harbor-trades-trust", "email")).rejects.toThrow(/does not want/);
  await expect(r.logInteraction("harbor-trades-trust", { kind: "note", day: "2026-11-03", by, note: "x", next: "Call again" })).rejects.toThrow(/asked not to be contacted/);
});

it("keeps coursework in the writer's words and refuses a thin document", async () => {
  await expect(x.exportDoc("E07", false)).rejects.toThrow(/not written yet/);
  for (const f of FIELDS.filter((k) => k.doc === "E07")) await r.saveWriting(f.key, { author: "Sam Writer", expectedRevision: 0, body: "It means one thing. Strong looks like this." });
  await expect(r.saveWriting("E07/mission", { author: "Sam Writer", expectedRevision: 0, body: "Late edit." })).rejects.toThrow(/somewhere else/);
  const f = await x.exportDoc("E07", false), xml = (await (await JSZip.loadAsync(await fs.readFile(path.join(dir, f.file)))).file("word/document.xml")!.async("string")).replace(/<[^>]+>/g, " ");
  expect(xml).toContain("Project3_ShortlistingCriteria_SamWriter"); expect(xml).not.toContain("judgment call");
  const form = FIELDS.find((k) => k.key === "E02/form")!; expect(fits(form, "word ".repeat(120))).toBe(true); expect(fits(form, "word ".repeat(99))).toBe(false);
  expect(count({ unit: "sentences" }, "We used filings, e.g. the 990. Then we stopped!")).toBe(2);
  expect((await q.getCourse()).find((k) => k.id === "E07")!.findings.join()).toContain("frozen");
  expect((await x.exportDoc("E06", true)).file).toMatch(/^WIP-/);
  for (const k of ["longlist", "peer-analysis", "handoff"] as const) expect((await x.exportSheet(k, by)).file).toMatch(/xlsx$/);
});

it("says what moved since the last snapshot", () => {
  const o = { name: "A", rank: 1, lane: "eligible", ask: "x", contact: "None", action: "Call", facts: 2 };
  const d = diffSnap({ orgs: { a: o, b: { ...o, name: "B" } }, dates: [], open: 0 }, { orgs: { a: { ...o, rank: 3, facts: 3 } }, dates: [{ label: "Closes", day: "2027-01-01" }], open: 0 });
  expect(d.map((k) => k.what)).toEqual(["Rank", "Removed", "New date", "Facts on file"]);
});
