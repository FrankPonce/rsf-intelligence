import { CRITERIA } from "./rules";

type Unit = "words" | "sentences" | "paragraphs";
export type Field = { key: string; doc: string; label: string; prompt: string; min: number; max: number; unit: Unit };
const COUNT: Record<Unit, (t: string) => number> = {
  words: (t) => t.trim().split(/\s+/).filter(Boolean).length,
  sentences: (t) => t.replace(/\b(?:e\.g|i\.e|etc|vs|Dr|Mr|Ms|Mrs|St|U\.S)\./g, "").split(/[.!?]+(?:["”’)]*)(?:\s|$)/).filter((s) => s.trim()).length,
  paragraphs: (t) => t.split(/\n+/).filter((p) => p.trim()).length,
};
export const count = (f: Pick<Field, "unit">, t: string) => COUNT[f.unit](t);
export const need = (f: Field) => `${f.min === f.max ? f.min : `${f.min} to ${f.max}`} ${f.max === 1 ? f.unit.slice(0, -1) : f.unit}`;
export const fits = (f: Field, t: string) => { const n = count(f, t); return n >= f.min && n <= f.max; };

const TEST: Record<string, string> = {
  mission: "Strong needs real grants or rules for youth athletics, women's sports or college access. General education language is only partial.",
  geography: "Strong needs giving in the area plus a fit with where RSF serves. “Based in” and “serves residents of” are different rules.",
  warm: "Strong needs a documented direct relationship or a reachable shared network. A named connector can still say no.",
  size: "Strong needs program awards near $10K to $75K for companies or $25K to $150K for foundations. Look twice at minimums near $250K.",
  corporate: "Strong needs a match, workplace campaign or giving route RSF can actually use. A shared platform alone is not a relationship.",
  flag: "Strong needs a recent commitment to flag football or girls' sports. A broad equity statement says little about money.",
  trades: "Strong needs awards for youth training, apprenticeships or career paths. Check what RSF already does and what would need a partner.",
};
const f = (doc: string, key: string, label: string, prompt: string, min: number, max: number, unit: Unit): Field => ({ key: `${doc}/${key}`, doc, label, prompt, min, max, unit });
export const DOCS = [
  { id: "E01", title: "Context memo", file: "context-memo", hint: "Your own understanding, before any AI help" },
  { id: "E02", title: "Fundraising overview", file: "fundraising-overview", hint: "What RSF says about itself, against what a stranger can verify" },
  { id: "E07", title: "Shortlisting criteria", file: "shortlisting-criteria", hint: "Write all seven before the first search. Opening a research round freezes them" },
  { id: "E06", title: "Gap assessment slide", file: "gap-assessment", hint: "One slide, so every box is short" },
  { id: "E11", title: "Process note", file: "process-note", hint: "What you actually did. The app shows its log but never writes this for you" },
] as const;
export const FIELDS: Field[] = [
  f("E01", "skills", "Skills you bring", "What can you already do that helps here, and what do you want to get better at?", 2, 8, "sentences"),
  f("E01", "goal", "Your goal", "What do you want to be true for you by week eight?", 1, 5, "sentences"),
  f("E01", "funding", "How nonprofits raise money", "Cover individual donors, institutions, corporate and workplace giving, and earned revenue.", 3, 14, "sentences"),
  f("E01", "restricted", "Restricted and unrestricted money", "What is the difference, and why does it matter to a small team?", 2, 8, "sentences"),
  f("E01", "limits", "AI's role and the team's limits", "What should AI do here, what should it not do, and how much time do staff really have?", 2, 10, "sentences"),
  f("E01", "change", "RSF's theory of change", "Keep three things apart: what RSF does, what it has measured, and what it hopes for.", 3, 12, "sentences"),
  f("E02", "channels", "Funding channels", "Which exist today, and how established is each one?", 2, 14, "sentences"),
  f("E02", "collateral", "Materials", "What does RSF hand or send to funders, and what state is it in?", 2, 14, "sentences"),
  f("E02", "relationships", "Relationships that open doors", "Who already helps, and how?", 2, 14, "sentences"),
  f("E02", "footprint", "Public footprint", "Website, social channels, press and filing. What can a stranger verify?", 2, 14, "sentences"),
  f("E02", "questions", "Open questions", "Where do the internal account and the public record disagree or go quiet?", 1, 14, "sentences"),
  f("E02", "form", "Form answer", "Value proposition, current funding sources and a critique of the materials, all together.", 100, 150, "words"),
  ...CRITERIA.map((c) => f("E07", c.key, c.label, `What it means, what counts as strong evidence, and one judgment call. ${TEST[c.key]}`, 2, 4, "sentences")),
  f("E05", "synthesis", "What these practices add up to", "One paragraph across the practices you recorded. Say what is still unproven.", 3, 9, "sentences"),
  f("E06", "gap", "The gap", "The slide's headline. One specific gap.", 4, 14, "words"),
  f("E06", "rsf", "RSF today", "What RSF does now, from your overview.", 8, 40, "words"),
  f("E06", "peers", "What three peers do", "The pattern across them that matters here.", 8, 40, "words"),
  f("E06", "ai", "What AI practice shows", "What a documented practice made possible, and who reported it.", 8, 40, "words"),
  f("E06", "action", "First step", "Something RSF could do with the people it has.", 5, 24, "words"),
  f("E11", "inputs", "What you started with", "Which files, sheets, people and rules did you work from?", 1, 3, "paragraphs"),
  f("E11", "steps", "What you did, in order, and why", "Walk through the real sequence.", 1, 3, "paragraphs"),
  f("E11", "judgment", "Judgment calls", "Where did you overrule a score or a suggestion? Include your two counterarguments.", 1, 3, "paragraphs"),
  f("E11", "tools", "Tools, pages and searches", "Name the ones you used, including the searches that failed.", 1, 3, "paragraphs"),
  f("E11", "scales", "What scales, and what needs RSF", "Which parts could run every quarter, and which depend on people who know RSF?", 1, 2, "paragraphs"),
  f("E11", "quarterly", "Link to the AI practices", "Connect the practices you studied to running this each quarter.", 2, 3, "sentences"),
];
export const fieldsOf = (doc: string) => FIELDS.filter((x) => x.doc === doc);
export type Written = Record<string, { body: string; author: string; revision: number }>;
/** Empty when the document is complete. Otherwise one line per gap. */
export const gaps = (doc: string, w: Written) => fieldsOf(doc).flatMap((x) => { const b = w[x.key]?.body ?? ""; return !b ? [`“${x.label}” is not written yet.`] : fits(x, b) ? [] : [`“${x.label}” is ${count(x, b)} ${x.unit}. It needs ${need(x)}.`]; });
