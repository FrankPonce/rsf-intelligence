import fs from "node:fs";
import { expect, it } from "vitest";
import { NODES, WIRES } from "@/components/flow";
it("draws only steps that exist, points at real code and leaves nothing unconnected", () => {
  const ids = new Set(NODES.map((n) => n.id)); expect(ids.size).toBe(NODES.length);
  for (const [a, b] of WIRES) { expect(ids.has(a), a).toBe(true); expect(ids.has(b), b).toBe(true); }
  for (const n of NODES) { if (n.file) expect(fs.existsSync(n.file), n.file).toBe(true); expect(WIRES.some(([a, b]) => a === n.id || b === n.id), n.id).toBe(true); }
});
it("shares no box name with another screen, so its styles cannot hide one", () => {
  const css = fs.readFileSync("src/app/globals.css", "utf8"), names = (f: string) => new Set([...fs.readFileSync(f, "utf8").matchAll(/className=(?:"([^"]+)"|\{`([^`]+)`\})/g)].flatMap((m) => (m[1] ?? m[2]).split(/[^\w-]+/)).filter(Boolean));
  const at = css.indexOf("/* How it works"), own = new Set([...css.slice(at).matchAll(/(?:^|[}{,])\.([a-z][\w-]*)/gm)].map((m) => m[1])); expect(at).toBeGreaterThan(0); expect(own.size).toBeGreaterThan(5);
  const files = ["src/components", "src/app"].flatMap((d) => (fs.readdirSync(d, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx") && !/flow\.tsx$|how[\\/]page/.test(f)).map((f) => `${d}/${f}`));
  for (const f of files) for (const n of names(f)) expect(own.has(n), `${f} uses .${n}`).toBe(false);
});
