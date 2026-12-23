import fs from "node:fs";
import { expect, it } from "vitest";
import { NODES, WIRES } from "@/components/flow";
it("draws only steps that exist, points at real code and leaves nothing unconnected", () => {
  const ids = new Set(NODES.map((n) => n.id)); expect(ids.size).toBe(NODES.length);
  for (const [a, b] of WIRES) { expect(ids.has(a), a).toBe(true); expect(ids.has(b), b).toBe(true); }
  for (const n of NODES) { if (n.file) expect(fs.existsSync(n.file), n.file).toBe(true); expect(WIRES.some(([a, b]) => a === n.id || b === n.id), n.id).toBe(true); }
});
