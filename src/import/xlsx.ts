import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";

export type Cells = Map<string, string>; // "Sheet!A1" -> text
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(Number(d)) : ENT[n] ?? m));
const texts = (xml: string) => decode([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));
const attr = (tag: string, name: string) => { const m = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`)); return m ? decode(m[1]) : undefined; };
const MAX = 20_000_000;

/**
 * Reads cell values as text. ExcelJS cannot open workbooks whose XML uses a namespace prefix
 * (<x:workbook>), which is how the research workbook is saved, so tags are read with the prefix removed.
 * Formulas are ignored; only the last stored value is used.
 */
export async function readCells(from: string | Buffer): Promise<Cells> {
  const file = typeof from === "string" ? from : "This file", zip = await JSZip.loadAsync(typeof from === "string" ? await fs.readFile(from) : from);
  const read = async (p: string) => {
    const f = zip.file(p);
    if (!f) return "";
    const s = await f.async("string");
    if (s.length > MAX) throw new Error(`${path.basename(file)} is too large to import.`);
    return s.replace(/<(\/?)[A-Za-z_][\w.-]*:/g, "<$1");
  };
  const book = await read("xl/workbook.xml"), rels = await read("xl/_rels/workbook.xml.rels");
  if (!book) throw new Error(`${path.basename(file)} is not an Excel workbook.`);
  const target = new Map([...rels.matchAll(/<Relationship\b([^>]*)>/g)].map((m) => [attr(m[1], "Id"), attr(m[1], "Target") ?? ""]));
  const shared = [...(await read("xl/sharedStrings.xml")).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => texts(m[1] ?? ""));
  const out: Cells = new Map();
  for (const m of book.matchAll(/<sheet\b([^>]*)>/g)) {
    const name = attr(m[1], "name")!, t = target.get(m[1].match(/\s[\w]+:id="([^"]*)"/)?.[1]);
    if (!t) continue;
    const xml = await read(t.startsWith("/") ? t.slice(1) : path.posix.join("xl", t));
    for (const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const type = attr(c[1], "t"), ref = attr(c[1], "r"), v = c[2]?.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1];
      const s = type === "inlineStr" ? texts(c[2] ?? "") : v == null ? "" : type === "s" ? shared[Number(v)] ?? "" : decode(v);
      if (ref && s.trim()) out.set(`${name}!${ref}`, s.trim());
    }
  }
  return out;
}
