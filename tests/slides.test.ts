import fs from "node:fs"; import { expect, it } from "vitest"; import { inBrief, PHOTOS, photoFor } from "@/domain/slides";
it("cuts a long reason to its first full thought", () => {
  expect(inBrief("Example Trust gives across two counties and backs youth sports and college access, matching RSF's work. More text here.")).toBe("Example Trust gives across two counties and backs youth sports and college access.");
  expect(inBrief("Example Trust is the best matched local funder for this nonprofit: it gives here.")).toBe("Example Trust is the best matched local funder for RSF.");
  expect(inBrief("A reason ".repeat(40))).toBe(""); expect(inBrief("")).toBe("");
});
const pick = (name: string, need: string, place: string, used: string[] = []) => photoFor({ name, need, place }, used).file;
it("matches a photo to the funder, the program and the town", () => {
  expect(pick("Community Foundation Santa Cruz County", "General operations", "Aptos")).toBe("warriors"); expect(pick("Example Builders", "Youth trades pilot", "Watsonville")).toBe("school");
  expect(pick("Example Trust", "Girls flag football", "Salinas")).toBe("salinas"); expect(pick("Example Trust", "Girls flag football", "Monterey")).toBe("trophy"); expect(pick("Example Trust", "Youth fitness", "Carmel")).toBe("training");
});
it("does not show one photo twice while others are left, and has every file", () => { const used: string[] = []; for (const _ of PHOTOS) pick("Example Trust", "Girls flag football", "Salinas", used); expect(new Set(used).size).toBe(PHOTOS.length); for (const p of PHOTOS) expect(fs.existsSync(`public/photos/${p.file}.jpg`)).toBe(true); });
