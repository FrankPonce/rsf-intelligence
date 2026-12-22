import path from "node:path";
import JSZip from "jszip";
import { decode, htmlToText } from "@/domain/research";
import { readCells } from "./xlsx";

export type Passage = { at: string; text: string };
export type Table = { name: string; header: string[]; rows: string[][] };
export type Read = { passages: Passage[]; tables: Table[] };
export const KINDS = ["xlsx", "csv", "docx", "pptx", "pdf", "txt", "md", "html", "htm"] as const;
const MAX_ROWS = 2000, MAX_TEXT = 1_500_000;
/** The file itself is the problem, so the message is for the person who chose it. */
export class Unreadable extends Error {}

export function csv(t: string): string[][] {
  const out: string[][] = [[]]; let cell = "", q = false; const s = t.replace(/^\ufeff/, ""), sep = (s.split("\n")[0].match(/\t/g)?.length ?? 0) > (s.split("\n")[0].match(/,/g)?.length ?? 0) ? "\t" : ",";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true;
    else if (c === sep) { out.at(-1)!.push(cell.trim()); cell = ""; }
    else if (c === "\n") { out.at(-1)!.push(cell.trim()); cell = ""; out.push([]); }
    else if (c !== "\r") cell += c;
  }
  out.at(-1)!.push(cell.trim());
  return out.filter((r) => r.some(Boolean));
}
const table = (name: string, rows: string[][]): Table[] => {
  // The heading row is the first one with at least two filled cells; title rows above it are common.
  const h = rows.findIndex((r) => r.filter(Boolean).length > 1); if (h < 0) return [];
  const w = Math.max(...rows.map((r) => r.length)), fill = (r: string[]) => Array.from({ length: w }, (_, i) => r[i] ?? "");
  return [{ name, header: fill(rows[h]).map((x, i) => x || `Column ${i + 1}`), rows: rows.slice(h + 1, h + 1 + MAX_ROWS).map(fill) }];
};
const chunks = (text: string, at: (i: number) => string): Passage[] => text.slice(0, MAX_TEXT).split(/\n\s*\n|\n(?=\s*(?:[-•*]|\d+[.)])\s)/).map((x) => x.replace(/[ \t]+/g, " ").trim()).filter((x) => x.length > 1).map((x, i) => ({ at: at(i), text: x.slice(0, 6000) }));
const col = (ref: string) => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Turns a file into passages and tables to choose from. Text inside it is only ever treated as content. */
export async function readFile(name: string, buf: Buffer): Promise<Read> {
  const ext = path.extname(name).slice(1).toLowerCase(), zip = async (what: string) => { try { return await JSZip.loadAsync(buf); } catch { throw new Unreadable(`This is not a working ${what} file. If it has a password, remove it first.`); } };
  const part = async (z: JSZip, p: string) => { const s = (await z.file(p)?.async("string")) ?? ""; if (s.length > 30_000_000) throw new Unreadable("This file is too large to read."); return s; };
  if (ext === "csv") return { passages: [], tables: table("Sheet", csv(buf.toString("utf8"))) };
  if (ext === "xlsx") {
    let cells: Awaited<ReturnType<typeof readCells>>; try { cells = await readCells(buf); } catch { throw new Unreadable("This is not a working Excel file. If it has a password, remove it first."); }
    const sheets = new Map<string, string[][]>();
    for (const [k, v] of cells) { const i = k.lastIndexOf("!"), n = k.slice(0, i), ref = k.slice(i + 1), r = Number(ref.replace(/\D/g, "")) - 1; if (r > MAX_ROWS + 50) continue; const s = sheets.get(n) ?? sheets.set(n, []).get(n)!; (s[r] ??= [])[col(ref)] = v; }
    return { passages: [], tables: [...sheets].flatMap(([n, rows]) => table(n, Array.from(rows, (r) => Array.from(r ?? [], (c) => c ?? "")).filter((r) => r.some(Boolean)))) };
  }
  if (ext === "docx") {
    const x = await part(await zip("Word"), "word/document.xml"); if (!x) throw new Unreadable("This is not a working Word file.");
    const run = (p: string) => decode(p.replace(/<w:(?:tab|br)\b[^>]*>/g, " ").replace(/<w:del\b[\s\S]*?<\/w:del>/g, "").replace(/<[^>]+>/g, "")).trim();
    const tables = [...x.matchAll(/<w:tbl>([\s\S]*?)<\/w:tbl>/g)].flatMap((t, i) => table(`Table ${i + 1}`, [...t[1].matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)].map((r) => [...r[0].matchAll(/<w:tc>([\s\S]*?)<\/w:tc>/g)].map((c) => run(c[1])))));
    return { tables, passages: [...x.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, "").matchAll(/<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g)].map((m) => run(m[1] ?? "")).filter((t) => t.length > 1).map((t, i) => ({ at: `Paragraph ${i + 1}`, text: t })) };
  }
  if (ext === "pptx") {
    const z = await zip("PowerPoint"), n = Object.keys(z.files).map((f) => Number(f.match(/^ppt\/slides\/slide(\d+)\.xml$/)?.[1])).filter(Boolean).sort((a, b) => a - b), out: Passage[] = [];
    for (const i of n) for (const s of (await part(z, `ppt/slides/slide${i}.xml`)).matchAll(/<p:txBody>([\s\S]*?)<\/p:txBody>/g)) { const t = [...s[1].matchAll(/<a:p\b[\s\S]*?<\/a:p>/g)].map((p) => decode([...p[0].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => m[1]).join(""))).filter((x) => x.trim()).join("\n"); if (t.length > 1) out.push({ at: `Slide ${i}`, text: t }); }
    return { passages: out, tables: [] };
  }
  if (ext === "pdf") {
    let pages: string[]; try { const { extractText } = await import("unpdf"); pages = (await extractText(new Uint8Array(buf), { mergePages: false })).text; } catch { throw new Unreadable("This PDF could not be opened. If it has a password, remove it first."); }
    const passages = pages.flatMap((t, i) => chunks(t, () => `Page ${i + 1}`)); if (!passages.length) throw new Unreadable("This PDF is a scan with no text in it. Run text recognition on it first.");
    return { passages, tables: [] };
  }
  if (["txt", "md"].includes(ext)) return { passages: chunks(buf.toString("utf8"), (i) => `Paragraph ${i + 1}`), tables: [] };
  if (["html", "htm"].includes(ext)) return { passages: chunks(htmlToText(buf.toString("utf8")).replace(/\n/g, "\n\n"), (i) => `Paragraph ${i + 1}`), tables: [] };
  throw new Unreadable(ext === "doc" || ext === "xls" ? `Open it in Office and save it as .${ext}x first.` : "Use Word, Excel, PowerPoint, PDF, CSV, text or web page files.");
}
