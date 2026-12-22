import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Pptx from "pptxgenjs";
import { PdfDeck } from "./pdf";

/** Deck styling after reggiestephens.org: black and red blocks, heavy uppercase headings, square corners. Impact and Arial ship with Office, so nothing needs installing. */
export type Slide = { notes?: string } & (
  | { kind: "text"; title: string; body: string }
  | { kind: "trio"; title: string; numbered?: boolean; band?: string; cards: { head: string; body: string; foot?: string }[] }
  | { kind: "profile"; rank: number; name: string; facts: [string, string][]; next: string; owner: string; rows: [string, string][] }
  | { kind: "table"; title: string; rows: [string, string][] });
const RED = "D42C25", HOT = "EF4037", INK = "111112", COAL = "1E1E20", PALE = "F3F2F0", HEAD = "Impact", BODY = "Arial";

/** Largest size, in points, at which the text fits a box measured in inches. PowerPoint does not shrink text until someone edits it. */
export function fitSize(text: string, w: number, h: number, max: number, min = 10, glyph = 0.52) {
  for (let s = max; s > min; s -= 0.5) {
    const per = Math.max(1, Math.floor((w * 72) / (s * glyph))), lines = text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil((l.length * 1.06) / per)), 0);
    if ((lines * s * 1.24) / 72 <= h) return s;
  }
  return min;
}

export async function deck(title: string, sub: string, slides: Slide[], wip: boolean, withCover = true, pdf = false) {
  const P = (Pptx as unknown as { default?: typeof Pptx }).default ?? Pptx, x = (pdf ? new PdfDeck() : new P()) as InstanceType<typeof P>;
  x.layout = "LAYOUT_WIDE"; x.title = title;
  const relief = `image/jpeg;base64,${(await readFile(join(process.cwd(), "public/brand/relief-cover.jpg"))).toString("base64")}`;
  // RSF's own photos live outside the shared code. Without them the deck still works, on terrain and black.
  const photo = (n: string) => readFile(join(process.cwd(), "public/photos", n)).then((b) => `image/jpeg;base64,${b.toString("base64")}`, () => null);
  const [action, player] = await Promise.all([photo("dunk.jpg"), photo("player.jpg")]);
  type S = ReturnType<typeof x.addSlide>;
  const box = (p: S, X: number, y: number, w: number, h: number, color: string, transparency = 0) => p.addShape("rect", { x: X, y, w, h, fill: { color, transparency }, line: { color, width: 0, transparency: 100 } });
  const slashes = (p: S, X: number, y: number, h: number) => { for (let i = 0; i < 3; i++) p.addShape("parallelogram", { x: X + i * h * 0.5, y, w: h * 0.5, h, fill: { color: HOT }, line: { color: HOT, width: 0, transparency: 100 } }); };
  const head = (p: S, t: string, X: number, y: number, w: number, h: number, color: string, max: number) => p.addText(t.toUpperCase(), { x: X, y, w, h, margin: 0, fontFace: HEAD, fontSize: fitSize(t.toUpperCase(), w, h, max, 16, 0.56), color, valign: "top" });
  const text = (p: S, t: string, X: number, y: number, w: number, h: number, color: string, max: number, more: object = {}) => p.addText(t, { x: X, y, w, h, margin: 0, fontFace: BODY, fontSize: fitSize(t, w, h, max), color, valign: "top", ...more });
  const banner = (p: S, t: string) => { box(p, 0, 0, 13.333, 1.35, INK); box(p, 0, 1.35, 13.333, 0.09, HOT); head(p, t, 0.7, 0.36, 10.4, 0.75, "FFFFFF", 36); slashes(p, 11.75, 0.42, 0.55); };

  if (withCover) {
  const cover = x.addSlide(); cover.background = { color: INK };
  cover.addImage({ data: relief, x: 0, y: 0, w: 13.333, h: 7.5, altText: "Shaded relief of the Central Coast and Monterey Bay" });
  if (action) { cover.addImage({ data: action, x: 7.36, y: 0, w: 5.973, h: 6.72, altText: "An RSF player going up for a dunk" }); box(cover, 7.27, 0, 0.09, 6.72, HOT); }
  box(cover, 0, 6.72, 13.333, 0.78, RED);
  slashes(cover, 0.75, 1.0, 0.7);
  head(cover, title, 0.75, 2.05, 6.2, 2.9, "FFFFFF", 60);
  text(cover, sub, 0.75, 5.2, 6, 0.9, "E9E7E4", 20);
  cover.addText("REGGIE STEPHENS FOUNDATION", { x: 0.75, y: 6.72, w: 7, h: 0.78, margin: 0, fontFace: HEAD, fontSize: 18, color: "FFFFFF", valign: "middle" });
  cover.addText("Terrain: USGS, NOAA, Mapzen", { x: 9.3, y: 6.72, w: 3.4, h: 0.78, margin: 0, fontFace: BODY, fontSize: 10, color: "FFFFFF", align: "right", valign: "middle" });
  }

  for (const s of slides) {
    const p = x.addSlide(); p.background = { color: "FFFFFF" };
    if (s.kind === "trio") {
      p.background = { color: INK }; head(p, s.title, 0.7, 0.55, 10.4, 0.8, "FFFFFF", 40); slashes(p, 11.75, 0.62, 0.55);
      const n = s.cards.length, tall = s.band ? 3.75 : 5.1, body = s.numbered ? 2.35 : tall - 1.6, w = (11.93 - (n - 1) * 0.25) / n, size = Math.min(...s.cards.map((c) => fitSize(c.body, w - 0.6, body, 24, 10)));
      s.cards.forEach((c, i) => {
        const X = 0.7 + i * (w + 0.25), lead = s.numbered && i === 0; box(p, X, 1.7, w, tall, lead ? RED : COAL); if (!lead) box(p, X, 1.7, w, 0.08, HOT);
        let y = 2.0; if (s.numbered) { p.addText(String(i + 1), { x: X + 0.3, y, w: 1.2, h: 0.85, margin: 0, fontFace: HEAD, fontSize: 54, color: lead ? "FFFFFF" : HOT, valign: "middle" }); y += 1; }
        head(p, c.head, X + 0.3, y, w - 0.6, 0.75, "FFFFFF", 23);
        p.addText(c.body, { x: X + 0.3, y: y + 0.85, w: w - 0.6, h: body, margin: 0, fontFace: BODY, fontSize: size, color: "FFFFFF", valign: "top" });
        if (c.foot) p.addText(c.foot, { x: X + 0.3, y: 6.27, w: w - 0.6, h: 0.35, margin: 0, fontFace: BODY, bold: true, fontSize: 12, color: "FFFFFF", valign: "middle" });
      });
      if (s.band) { box(p, 0.7, 5.7, 11.93, 1.1, RED); p.addText("FIRST STEP", { x: 1.0, y: 5.7, w: 2, h: 1.1, margin: 0, fontFace: HEAD, fontSize: 22, color: "FFFFFF", valign: "middle" }); text(p, s.band, 3.1, 5.7, 9.2, 1.1, "FFFFFF", 22, { bold: true, valign: "middle" }); }
    } else if (s.kind === "profile") {
      box(p, 0, 0, 4.5, 7.5, INK); box(p, 4.5, 0, 0.09, 7.5, HOT);
      p.addText(String(s.rank), { x: 0.6, y: 0.45, w: 1.5, h: 1.35, margin: 0, fontFace: HEAD, fontSize: 88, color: HOT, valign: "middle" });
      head(p, s.name, 0.6, 2.0, 3.5, 1.6, "FFFFFF", 34);
      s.facts.forEach(([k, v], i) => { const y = 3.95 + i * 1.6; text(p, k, 0.6, y, 3.5, 0.28, "B9B7B5", 14); text(p, v, 0.6, y + 0.3, 3.5, 1.15, "FFFFFF", 20, { bold: true }); });
      box(p, 5.15, 0.6, 7.5, 2.2, RED); p.addText("NEXT STEP", { x: 5.45, y: 0.78, w: 4, h: 0.35, margin: 0, fontFace: HEAD, fontSize: 16, color: "FFFFFF" });
      text(p, s.next, 5.45, 1.2, 6.9, 1.0, "FFFFFF", 26, { bold: true }); text(p, s.owner, 5.45, 2.35, 6.9, 0.3, "FFFFFF", 14);
      const each = 3.95 / s.rows.length, size = Math.min(...s.rows.map(([, v]) => fitSize(v, 7.5, each - 0.55, 22)));
      s.rows.forEach(([k, v], i) => { const y = 3.15 + i * each; if (i) box(p, 5.15, y - 0.12, 7.5, 0.015, "CFCCC8"); p.addText(k.toUpperCase(), { x: 5.15, y, w: 7.5, h: 0.34, margin: 0, fontFace: HEAD, fontSize: 18, color: RED }); p.addText(v, { x: 5.15, y: y + 0.38, w: 7.5, h: each - 0.55, margin: 0, fontFace: BODY, fontSize: size, color: "222222", valign: "top" }); });
    } else if (s.kind === "table") {
      banner(p, s.title);
      const each = Math.min(1.1, 5.2 / s.rows.length), size = Math.min(...s.rows.map(([, v]) => fitSize(v, 8, each - 0.14, 18)));
      s.rows.forEach(([k, v], i) => { const y = 1.8 + i * each; box(p, 0.7, y, 11.93, each - 0.08, PALE); box(p, 0.7, y, 0.09, each - 0.08, RED); text(p, k, 1.0, y, 2.9, each - 0.08, INK, 14, { bold: true, valign: "middle" }); p.addText(v, { x: 4.2, y, w: 8.2, h: each - 0.08, margin: 0, fontFace: BODY, fontSize: size, color: "222222", valign: "middle" }); });
    } else {
      box(p, 0, 0, 4.5, 7.5, INK); if (player) p.addImage({ data: player, x: 0, y: 0, w: 4.5, h: 7.5, altText: "An RSF player holding a basketball" }); box(p, 4.5, 0, 0.09, 7.5, HOT); slashes(p, 0.6, 0.65, 0.6);
      head(p, s.title, 0.6, 1.75, 3.5, 3.6, "FFFFFF", 44);
      p.addText("Reggie Stephens Foundation", { x: 0.6, y: 6.85, w: 3.5, h: 0.3, margin: 0, fontFace: BODY, fontSize: 12, color: "B9B7B5" });
      const L = s.body.split("\n").filter(Boolean), size = fitSize(L.join("\n"), 7, 5.6 - L.length * 0.14, 30, 11);
      p.addText(L.map((t) => ({ text: t.replace(/^• /, ""), options: { bullet: t.startsWith("• "), breakLine: true } })), { x: 5.3, y: 0.75, w: 7.35, h: 5.95, margin: 0, fontFace: BODY, fontSize: size, color: "222222", valign: "middle", paraSpaceAfter: 10 });
    }
    if (wip) p.addText("Work in progress", { x: 9.63, y: 6.95, w: 3, h: 0.3, margin: 0, fontFace: BODY, bold: true, fontSize: 12, color: RED, align: "right" });
    if (s.notes) p.addNotes(s.notes);
  }
  return (await x.write({ outputType: "nodebuffer" })) as Buffer;
}
