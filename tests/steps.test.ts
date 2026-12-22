import { expect, it } from "vitest";
import { flow, stepLines } from "@/domain/flow";
it("shows what each step made, from the run's own log", () => { const f = flow(stepLines(["1s Read 9 RSF pages: 5 programs", "9s 129 open rules: 48 met", "20s 18 open rules: 53 met", "30s Audit of 40 likely winners: 2 missed rules sent back, 1 changed status"])); expect(f.find((x) => x.title === "Settle rules")!.made).toBe("18 open rules: 53 met"); expect(f.find((x) => x.title === "Audit")!.made).toMatch(/^Audit of 40/); expect(f.find((x) => x.title === "Trace links")!.made).toBe(""); });
