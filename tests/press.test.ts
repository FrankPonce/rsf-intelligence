import { expect, it, vi } from "vitest";
const posts = [["Couple gives to youth field", "Ana Vega donated to the field."], ["Lawsuit over field", "Ana Vega donated and was sued."]].map(([t, c], i) => ({ link: `https://example.org/${i}`, date: "2026-10-01T00:00:00", title: { rendered: t }, content: { rendered: `<p>${c}</p>` } }));
// Shaped like the real fetcher: a large download comes back as bytes. Reading only the text field once hid every local story.
vi.mock("@/research/fetch", async (real) => ({ ...(await real<object>()), fetchPublic: async (u: string) => (/robots/.test(u) ? { url: u, type: "text/plain", body: "", raw: Buffer.alloc(0) } : { url: u, type: "application/json", body: "", raw: Buffer.from(JSON.stringify(/lookout/.test(u) ? posts : [])) }) }));
it("reads local stories and skips scandals", async () => { const { press } = await import("@/intel/signals"), got = await press("Ana Vega", "Ana Vega"); expect(got.map((p) => p.url)).toEqual(["https://example.org/0"]); });
