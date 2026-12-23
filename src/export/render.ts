import ExcelJS from "exceljs";
import { AlignmentType, Document, Footer, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { Prospect } from "@/db/queries";
import type { Section } from "@/domain/compose";
import { sizeLabel } from "@/domain/door";
import contract from "../../contracts/course.json";
import { inBrief } from "@/domain/slides";
import { deck, type Slide } from "./deck";
import { docPdf } from "./pdf";
import { CRITERIA, type Ranked } from "@/domain/rules";

const RED = "D92D27", INK = "191919";
export type DraftSnapshot = { org: string; label: string; format: string; audience: string; revision: number; sections: Pick<Section, "key" | "heading" | "body">[]; missing: string[]; wip: boolean };

export async function draftDocx(d: DraftSnapshot) {
  const lines = (t: string) => t.split("\n").map((l) => new Paragraph({ spacing: { after: 120 }, ...(l.startsWith("• ") ? { bullet: { level: 0 } } : {}), children: [new TextRun(l.replace(/^• /, ""))] }));
  const bare = d.format === "email";
  const body = d.sections.filter((s) => s.body.trim() || d.wip).flatMap((s) => [
    ...(bare && s.key !== "subject" ? [] : bare ? [] : [new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 100 }, children: [new TextRun({ text: s.heading, color: INK, bold: true })] })]),
    ...(s.body.trim() ? lines(s.key === "subject" ? `Subject: ${s.body}` : s.body) : [new Paragraph({ children: [new TextRun({ text: `Missing: ${d.missing.find((m) => m.startsWith(s.heading)) ?? s.heading}`, italics: true, color: RED })] })]),
  ]);
  const doc = new Document({
    creator: "RSF Intelligence", title: `${d.label}: ${d.org}`, styles: { default: { document: { run: { font: "Arial", size: 22 } } } },
    sections: [{
      footers: d.audience === "internal" || d.wip ? { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ size: 16, color: "666666", text: d.wip ? "Work in progress. Not ready to send." : `Internal to RSF. Revision ${d.revision}.` })] })] }) } : undefined,
      children: [...(d.wip ? [new Paragraph({ children: [new TextRun({ text: "WORK IN PROGRESS", bold: true, color: RED })] })] : []), ...(bare ? [] : [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: d.audience === "internal" ? `${d.org}: ${d.label.toLowerCase()}` : "Reggie Stephens Foundation", bold: true, color: INK })] })]), ...body],
    }],
  });
  return Packer.toBuffer(doc);
}

export const draftPdf = (d: DraftSnapshot) => {
  const bare = d.format === "email", gap = (s: DraftSnapshot["sections"][number]) => ({ heading: bare ? undefined : s.heading, body: s.body.trim() ? (s.key === "subject" ? `Subject: ${s.body}` : s.body) : `Missing: ${d.missing.find((m) => m.startsWith(s.heading)) ?? s.heading}`, missing: !s.body.trim() });
  return docPdf({ title: bare ? null : d.audience === "internal" ? `${d.org}: ${d.label.toLowerCase()}` : "Reggie Stephens Foundation", parts: d.sections.filter((s) => s.body.trim() || d.wip).map(gap), wip: d.wip, foot: d.wip ? "Work in progress. Not ready to send." : d.audience === "internal" ? `Internal to RSF. Revision ${d.revision}.` : undefined });
};

/** Course documents carry the writer's own words and nothing else: no prompts, no app notes. */
export type CourseSnapshot = { title: string; author: string; sections: { heading: string; body: string }[]; wip: boolean };
export async function courseDocx(d: CourseSnapshot) {
  const para = (t: string) => t.split(/\n+/).filter((l) => l.trim()).map((l) => new Paragraph({ spacing: { after: 140, line: 300 }, children: [new TextRun(l.trim())] }));
  return Packer.toBuffer(new Document({ creator: d.author, title: d.title, styles: { default: { document: { run: { font: "Arial", size: 22 } } } }, sections: [{ children: [
    ...(d.wip ? [new Paragraph({ children: [new TextRun({ text: "WORK IN PROGRESS", bold: true, color: RED })] })] : []),
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: d.title, bold: true, color: INK, size: 40 })] }), new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: d.author, color: "666666" })] }),
    ...d.sections.flatMap((s) => [new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 100 }, children: [new TextRun({ text: s.heading, color: INK, bold: true })] }), ...(s.body ? para(s.body) : [new Paragraph({ children: [new TextRun({ text: "Not written yet", italics: true, color: RED })] })])]),
  ] }] }));
}
export const coursePdf = (d: CourseSnapshot) => docPdf({ title: d.title, by: d.author, wip: d.wip, parts: d.sections.map((s) => ({ heading: s.heading, body: s.body || "Not written yet", missing: !s.body })) });
export const gapPptx = (s: { gap: string; rsf: string; peers: string; ai: string; action: string; wip: boolean }, pdf = false) => deck("Where RSF could gain most", "Gap assessment", [{ kind: "trio", title: s.gap || "Gap not written yet", cards: [{ head: "RSF today", body: s.rsf }, { head: "Three peers", body: s.peers }, { head: "AI in practice", body: s.ai }], band: s.action }], s.wip, false, pdf);

export type Sheet = { name: string; header: string[]; rows: (string | number | null)[][]; widths: number[] };
export async function plainWorkbook(sheets: Sheet[]) {
  const wb = new ExcelJS.Workbook();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name, { views: [{ state: "frozen", ySplit: 1 }] }); ws.addRow(s.header); for (const r of s.rows) ws.addRow(r.map((c) => c ?? ""));
    s.widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    ws.eachRow((row, i) => row.eachCell((c) => { c.alignment = { wrapText: true, vertical: "top" }; c.font = { name: "Arial", size: 10, bold: i === 1 }; }));
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export const draftPptx = (d: DraftSnapshot, pdf = false) => deck("Reggie Stephens Foundation", `A conversation with ${d.org}`, d.sections.map((s) => ({ kind: "text" as const, title: s.heading, body: s.body || `Missing: ${d.missing.find((m) => m.startsWith(s.heading)) ?? ""}` })), d.wip, true, pdf);

const claim = (p: Prospect, f: string) => { const c = p.claims.find((x) => x.field === f); return c ? [c.text, ...c.urls].join("\n") : ""; };
export type BookSnapshot = { prospects: Prospect[]; shortlist: Ranked[]; processLink: string | null; process: { label: string; text: string }[] };

export function recommendationsPptx(s: BookSnapshot & { peers: { peer: string; category: string; text: string }[]; ideas?: { who: string; why: string; title: string }[] }, pdf = false) {
  const five = s.shortlist.map((r) => ({ r, p: s.prospects.find((p) => p.id === r.orgId)! }));
  const learn = s.peers.filter((x) => /could learn/i.test(x.category));
  const who = (p: Prospect) => p.action?.owner ? `Owner: ${p.action.owner}${p.action.due ? `, by ${p.action.due}` : ""}` : "Needs an owner";
  const asks = five.flatMap(({ p }) => p.questions.filter((q) => q.status === "open" && q.kind === "gate").map((q): [string, string] => [p.name, q.text]));
  const slides: Slide[] = [
    { kind: "trio", numbered: true, title: "First, second, third", cards: five.slice(0, 3).map(({ p }) => ({ head: p.name, body: p.move.text, foot: who(p) })), notes: "Ask who will own each step before moving on." },
    ...(s.ideas?.length ? [{ kind: "trio" as const, title: s.ideas.length === 3 ? "Start with these three" : "Start with these", cards: s.ideas.map((i) => ({ head: i.who, body: inBrief(i.why) || i.title })) }] : []),
    ...(learn.length ? [{ kind: "trio" as const, title: "What our peers suggest", cards: learn.slice(0, 3).map((l) => ({ head: l.peer, body: l.text })) }] : []),
    ...five.map(({ r, p }) => ({
      kind: "profile" as const, rank: r.rank, name: p.name, next: p.move.text, owner: who(p),
      facts: [[sizeLabel(p.size.basis), p.size.text], ["Contact", p.people[0] ? `${p.people[0].name}, ${p.people[0].title}` : "No named contact verified"]] as [string, string][],
      rows: [...(r.reason ? [["Why this rank", r.reason]] : []), ["Where the amount comes from", p.size.basis], ["Still to ask", p.gates.filter((g) => g.state === "unresolved").map((g) => g.rule).join("; ") || "Nothing recorded"]] as [string, string][],
      notes: p.claims.filter((c) => ["funds", "opening"].includes(c.field)).map((c) => `${c.text}\nSource: ${c.cell}, checked ${c.checked}. ${c.urls.join(" ")}`).join("\n\n"),
    })),
  ];
  // Eight questions to a slide keeps them readable from the back of a room.
  for (let i = 0; i < Math.max(1, asks.length); i += 8) slides.push({ kind: "table", title: i ? "More questions for RSF staff" : "Questions for RSF staff", rows: asks.length ? asks.slice(i, i + 8) : [["None", "No open questions."]] });
  return deck("Who to approach next, and why", "Internal recommendations for RSF leadership", slides, false, true, pdf);
}

/** Lead Sheet in the course's 8-column order, plus both original orientations. Text cells only, never formulas. */
export async function leadWorkbook(s: BookSnapshot) {
  const wb = new ExcelJS.Workbook(), wrap = { alignment: { wrapText: true, vertical: "top" as const } };
  const five = s.shortlist.map((r) => ({ r, p: s.prospects.find((p) => p.id === r.orgId)! }));
  const L = wb.addWorksheet("Lead Sheet", { views: [{ state: "frozen", ySplit: 2, xSplit: 1 }] });
  L.addRow(["Process note:", s.processLink ?? "Not linked yet"]); L.addRow(contract.lead_columns);
  for (const { r, p } of five) L.addRow([p.name, [p.ratings.mission + ".", r.reason].join(" ").trim(), `${p.size.text}. ${p.size.basis}\n${claim(p, "scale")}`, claim(p, "funds"), p.claims.some((c) => c.field === "link") ? claim(p, "link") : "None identified",
    p.people.map((x) => `${x.name}, ${x.title}. ${x.why}${x.channel ? ` ${x.channel}` : ""}`).join("\n") || claim(p, "contacts"), claim(p, "framing"), String(r.rank)]);
  L.columns.forEach((c, i) => { c.width = i === 0 ? 26 : i === 7 ? 12 : 44; });
  const S = wb.addWorksheet("Scoring sheet", { views: [{ state: "frozen", ySplit: 1, xSplit: 1 }] });
  S.addRow(["Organization", ...CRITERIA.slice(0, 4).map((c) => c.label), "Notes", ...CRITERIA.slice(4).map((c) => c.label), "Decision"]);
  const inst = s.prospects.filter((p) => p.cohort === "institution");
  for (const p of inst) S.addRow([p.name, ...CRITERIA.slice(0, 4).map((c) => p.ratings[c.key]), claim(p, "notes"), ...CRITERIA.slice(4).map((c) => p.ratings[c.key]), p.decision]);
  S.columns.forEach((c, i) => { c.width = i === 0 ? 30 : i === 5 ? 70 : 20; });
  const D = wb.addWorksheet("Deep dives", { views: [{ state: "frozen", xSplit: 1, ySplit: 1 }] });
  const deep = inst.filter((p) => p.claims.some((c) => c.field === "funds")).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  D.addRow(["Prompt", ...deep.map((p) => (p.rank ? p.name : `${p.name} (reserve)`))]);
  for (const [label, f] of [["What they fund", "funds"], ["Giving scale", "scale"], ["Similar grants made", "precedent"], ["Why now", "opening"], ["Existing link to RSF", "link"], ["Contacts", "contacts"], ["Framing", "framing"], ["News", "news"]]) D.addRow([label, ...deep.map((p) => claim(p, f))]);
  D.columns.forEach((c, i) => { c.width = i === 0 ? 22 : 44; });
  const N = wb.addWorksheet("Process"); for (const x of s.process) N.addRow([x.label, x.text]); N.columns.forEach((c, i) => { c.width = i ? 100 : 24; });
  for (const ws of wb.worksheets) ws.eachRow((row, i) => row.eachCell((c) => { Object.assign(c, wrap); c.font = { name: "Arial", size: 10, bold: i === (ws === L ? 2 : 1) || c.fullAddress.col === 1 }; }));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
