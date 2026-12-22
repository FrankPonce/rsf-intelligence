import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";

/* Draws the same slides and documents as the Office files. Fonts are embedded, so a PDF looks the same on any computer. */
const FILES = path.join(process.cwd(), "assets/fonts");
const fonts = (d: PDFKit.PDFDocument) => { for (const [k, f] of [["Head", "head.ttf"], ["Body", "body.ttf"], ["Bold", "bold.ttf"]]) d.registerFont(k, path.join(FILES, f)); };
const finish = (d: PDFKit.PDFDocument) => new Promise<Buffer>((ok, no) => { const p: Buffer[] = []; d.on("data", (b: Buffer) => p.push(b)); d.on("end", () => ok(Buffer.concat(p))); d.on("error", no); d.end(); });
type Opt = Record<string, unknown> & { x?: number; y?: number; w?: number; h?: number; fontFace?: string; fontSize?: number; bold?: boolean; color?: string; align?: "left" | "right" | "center"; valign?: string; fill?: { color: string; transparency?: number }; paraSpaceAfter?: number };
type Run = { text: string; options?: { bullet?: boolean } };

/** Stands in for the PowerPoint writer. The deck code calls the same few methods and gets PDF pages instead of slides. */
export class PdfDeck {
  layout = ""; title = "";
  private pages: { background: { color: string }; ops: ((d: PDFKit.PDFDocument) => void)[]; notes: string }[] = [];
  addSlide() {
    const page: PdfDeck["pages"][number] = { background: { color: "FFFFFF" }, ops: [], notes: "" }; this.pages.push(page);
    const box = (o: Opt) => [o.x ?? 0, o.y ?? 0, o.w ?? 1, o.h ?? 1].map((n) => n * 72) as [number, number, number, number];
    return {
      set background(b: { color: string }) { page.background = b; },
      addShape: (kind: string, o: Opt) => page.ops.push((d) => {
        const [x, y, w, h] = box(o); d.fillColor("#" + o.fill!.color, 1 - (o.fill!.transparency ?? 0) / 100);
        if (kind === "parallelogram") { const s = Math.min(w, h) * 0.25; d.polygon([x + s, y], [x + w, y], [x + w - s, y + h], [x, y + h]).fill(); } else d.rect(x, y, w, h).fill();
      }),
      addImage: (o: Opt & { data: string }) => page.ops.push((d) => { const [x, y, w, h] = box(o); d.save().rect(x, y, w, h).clip().image(Buffer.from(o.data.split("base64,")[1], "base64"), x, y, { cover: [w, h], align: "center", valign: "center" }).restore(); }),
      addText: (t: string | Run[], o: Opt) => page.ops.push((d) => {
        const [x, y, w, h] = box(o), runs: Run[] = typeof t === "string" ? t.split("\n").map((text) => ({ text })) : t, gap = o.paraSpaceAfter ?? 0, face = o.fontFace === "Impact" ? "Head" : o.bold ? "Bold" : "Body"; let size = o.fontSize ?? 14;
        const lay = () => { d.font(face).fontSize(size); return runs.map((r) => d.heightOfString(r.text || " ", { width: w - (r.options?.bullet ? size * 1.1 : 0), lineGap: size * 0.08 })); };
        let hs = lay(); const total = () => hs.reduce((a, b) => a + b, 0) + gap * (runs.length - 1);
        // The PDF measures its own fonts, so text that would spill over steps down a little instead of being cut.
        while (total() > h + 1 && size > 7) { size -= 0.5; hs = lay(); }
        let at = o.valign === "middle" ? y + Math.max(0, (h - total()) / 2) : y; d.fillColor("#" + (o.color ?? "000000"), 1);
        runs.forEach((r, i) => { const pad = r.options?.bullet ? size * 1.1 : 0; if (pad) d.circle(x + size * 0.35, at + size * 0.55, size * 0.16).fill(); d.text(r.text, x + pad, at, { width: w - pad, align: o.align ?? "left", lineGap: size * 0.08 }); at += hs[i] + gap; });
      }),
      addNotes: (n: string) => { page.notes = n; },
    };
  }
  async write() {
    const d = new PDFDocument({ autoFirstPage: false, margin: 0, info: { Title: this.title, Author: "Reggie Stephens Foundation" }, lang: "en-US" }); fonts(d);
    for (const p of this.pages) { d.addPage({ size: [960, 540], margin: 0 }); d.rect(0, 0, 960, 540).fill("#" + p.background.color); for (const op of p.ops) op(d); }
    // Sources sit in the speaker notes of the PowerPoint. A PDF has none, so they get their own pages at the end.
    const notes = this.pages.map((p, i) => ({ n: i + 1, t: p.notes })).filter((x) => x.t);
    if (notes.length) { d.addPage({ size: "LETTER", margin: 60 }); d.fillColor("#111112").font("Head").fontSize(24).text("NOTES AND SOURCES").moveDown(0.6); for (const x of notes) d.font("Bold").fontSize(11).fillColor("#111112").text(`Slide ${x.n}`).font("Body").fontSize(9.5).fillColor("#333333").text(x.t, { lineGap: 2 }).moveDown(1); }
    return finish(d);
  }
}

export type DocPart = { heading?: string; body: string; missing?: boolean };
/** Letters and course documents: black type on white, one column, page numbers when there is more than one page. */
export async function docPdf(o: { title: string | null; by?: string; parts: DocPart[]; foot?: string; wip?: boolean }) {
  const d = new PDFDocument({ size: "LETTER", margins: { top: 72, left: 72, right: 72, bottom: 72 }, bufferPages: true, info: { Title: o.title ?? "Draft", Author: o.by ?? "Reggie Stephens Foundation" }, lang: "en-US" }); fonts(d);
  if (o.wip) d.font("Bold").fontSize(11).fillColor("#D92D27").text("WORK IN PROGRESS").moveDown(0.6);
  if (o.title) d.font("Bold").fontSize(20).fillColor("#191919").text(o.title).moveDown(0.3);
  if (o.by) d.font("Body").fontSize(11).fillColor("#666666").text(o.by).moveDown(1);
  for (const p of o.parts) {
    if (p.heading) { if (d.y > 640) d.addPage(); d.moveDown(0.5).font("Bold").fontSize(13).fillColor("#191919").text(p.heading).moveDown(0.35); }
    for (const l of p.body.split("\n").filter((x) => x.trim())) { const b = l.startsWith("• "); d.font("Body").fontSize(11).fillColor(p.missing ? "#D92D27" : "#191919"); if (b) { const y = d.y; d.circle(78, y + 6, 1.8).fill(); d.text(l.slice(2), 90, y, { width: 450, lineGap: 3 }); d.x = 72; } else d.text(l, { lineGap: 3 }); d.moveDown(0.45); }
  }
  const { count } = d.bufferedPageRange();
  if (o.foot || count > 1) for (let i = 0; i < count; i++) { d.switchToPage(i); d.page.margins.bottom = 0; d.font("Body").fontSize(8).fillColor("#666666").text([o.foot, count > 1 && `Page ${i + 1} of ${count}`].filter(Boolean).join("  "), 72, 742, { width: 468, align: "center", lineBreak: false }); }
  return finish(d);
}
