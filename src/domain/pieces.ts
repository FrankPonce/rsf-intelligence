/** Cuts a page into short numbered pieces and finds the money, dates and addresses before the AI sees any of it. The AI points at a piece. It never copies one. No I/O. */
export type Piece = { n: number; text: string; under: string; /** Something was left out just before this piece. */ gap: boolean; money: { id: string; said: string; value: number }[]; dates: { id: string; said: string; day: string | null }[]; emails: string[] };
const words = (t: string) => t.split(/\s+/).filter(Boolean).length, MAX = 55;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONEY = /\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k|m|b|thousand|million|billion)?\b/gi;
const DATE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (20\d\d))?\b|\b(\d{1,2})\/(\d{1,2})\/(20\d\d|\d\d)\b/gi;
const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
/** Lines every site has and no funder means. */
const NOISE = /^(skip to (main )?content|menu|search|close|home|log ?in|sign in|sign up|subscribe|share|print|read more|learn more|back to top|next|previous|toggle navigation|we use cookies.*|this (web)?site uses cookies.*|accept( all)?( cookies)?|cookie (policy|settings)|privacy policy|terms of (use|service)|all rights reserved\.?|©.*|copyright.*)$/i;
const AMOUNTS = new Set(["range", "program_cap", "award_amount", "cohort_total", "program_total", "match_cap"]);
const sentences = (l: string) => l.split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z“"$(])/);
/** A short line with no full stop that opens a longer stretch: the title of what follows. */
const title = (l: string, next?: string) => words(l) <= 9 && !/[.!?;,|]$/.test(l) && !/@|\$|\d{3}/.test(l) && !!next && (words(next) > 9 || /[.!?]$/.test(next));

export function pieces(text: string): Piece[] {
  const lines = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean), out: { text: string; under: string; gap: boolean }[] = []; let under = "", held: string[] = [], gap = false;
  const flush = () => { if (held.length) { out.push({ text: held.join(" "), under, gap }); gap = false; } held = []; };
  lines.forEach((l, i) => {
    if (NOISE.test(l)) { flush(); gap = true; return; }
    if (title(l, lines[i + 1])) { flush(); under = l; held = [l]; return; }
    for (const s of words(l) > MAX ? sentences(l) : [l]) for (const part of words(s) > MAX * 2 ? s.match(new RegExp(`(?:\\S+\\s*){1,${MAX}}`, "g"))! : [s]) { if (held.length && words(held.join(" ")) + words(part) > MAX) flush(); held.push(part.trim()); }
  }); flush();
  let a = 0, d = 0; return out.map((p, i) => ({ n: i + 1, ...p,
    money: [...p.text.matchAll(MONEY)].filter((m) => Number(m[1].replace(/,/g, "")) > 0).map((m) => ({ id: `M${++a}`, said: m[0].trim(), value: Math.round(Number(m[1].replace(/,/g, "")) * ({ k: 1e3, t: 1e3, m: 1e6, b: 1e9 }[(m[2] ?? "")[0]?.toLowerCase() as "k"] ?? 1)) })),
    dates: [...p.text.matchAll(DATE)].map((m) => { const mo = m[1] ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : Number(m[4]), da = Number(m[2] ?? m[5]), y = m[3] ?? (m[6] ? (m[6].length === 2 ? "20" + m[6] : m[6]) : null); return { id: `D${++d}`, said: m[0], day: y && mo >= 1 && mo <= 12 && da >= 1 && da <= 31 ? `${y}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}` : null }; }),
    emails: p.text.match(MAIL) ?? [] }));
}
/** What the AI reads: every piece with its number, its heading, and the values code already found in it. */
export const sheet = (ps: Piece[]) => ps.map((p) => `[${p.n}]${p.under && !p.text.startsWith(p.under) ? ` (under “${p.under}”)` : ""} ${p.text}${p.money.length ? ` {money: ${p.money.map((m) => `${m.id}=${m.said}`).join(", ")}}` : ""}${p.dates.length ? ` {dates: ${p.dates.map((m) => `${m.id}=${m.day ?? `${m.said}, no year`}`).join(", ")}}` : ""}`).join("\n");
export const batches = (ps: Piece[], size = 15_000) => { const out: Piece[][] = [[]]; let n = 0; for (const p of ps) { if (n + p.text.length > size && out.at(-1)!.length) { out.push([]); n = 0; } out.at(-1)!.push(p); n += p.text.length; } return out; };

const numbers = (t: string): string[] => (t.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => x.replace(/,/g, "")), has = (t: string, k: string) => t.toLowerCase().includes(k.toLowerCase());
/**
 * Turns "piece 12, amount M3" into a full suggestion: the words, the values and the dates come from the page, not from the model.
 * When the sentence uses a number or a name printed right next to that piece, the quote grows to take it in.
 */
export function pointed(x: Record<string, unknown>, ps: Piece[]): Record<string, unknown> {
  // Small slips in the form are put right here, so a true fact is not lost to a wrong box.
  const r: Record<string, unknown> = { ...x }; if (AMOUNTS.has(String(r.kind))) { r.amount = r.kind; r.kind = "amount"; } if (!r.max && r.min) { r.max = r.min; r.min = null; }
  const at = ps.findIndex((p) => p.n === Number([r.at].flat()[0])); if (at < 0) return { ...r, quote: "" };
  const money = new Map(ps.flatMap((p) => p.money.map((m) => [m.id, m]))), dates = new Map(ps.flatMap((p) => p.dates.map((m) => [m.id, m]))), val = (v: unknown) => money.get(String(v ?? "").trim())?.value ?? null;
  const min = val(r.min), max = val(r.max), day = dates.get(String(r.day ?? "").trim()), text = String(r.text ?? "").trim().replace(/\b[MD]\d+\b/g, (id) => money.get(id)?.said ?? dates.get(id)?.said ?? id) || sentences(ps[at].text)[0].slice(0, 300), need = [...numbers(text), ...[r.min, r.max].flatMap((v) => (money.has(String(v)) ? numbers(money.get(String(v))!.said) : [])), ...(day ? numbers(day.said) : []), ...(["contact", "award", "sponsor"].includes(String(r.kind)) ? [r.kind === "award" ? r.who : r.name, r.kind === "contact" ? r.title : null].filter((x): x is string => typeof x === "string" && x.length > 2) : [])];
  let from = at, to = at; const quote = () => ps.slice(from, to + 1).map((p) => p.text).join(" "), lacks = () => need.filter((k) => !(/^\d/.test(k) ? numbers(quote()).includes(k) : has(quote(), k))).length;
  for (let i = 0; i < 2 && lacks(); i++) { const now = lacks(); let best = now, pick = 0; for (const s of [-1, 1]) { const f = from, t = to; if (s < 0 && from > 0 && !ps[from].gap) from--; else if (s > 0 && to < ps.length - 1 && !ps[to + 1].gap) to++; if (lacks() < best && words(quote()) <= 140) { best = lacks(); pick = s; } from = f; to = t; } if (!pick) break; if (pick < 0) from--; else to++; }

  const email = r.kind === "contact" ? ps.slice(Math.max(0, at - 1), at + 2).flatMap((p) => p.emails).find((e) => String(r.name ?? "").toLowerCase().split(/\s+/).some((w) => w.length > 2 && e.toLowerCase().includes(w))) : undefined;
  return { ...r, text, ...(r.kind === "contact" ? { name: String(r.name ?? "").replace(/,\s.*$/, "") } : {}), quote: quote(), min, max, day: day?.day ?? null, ...(r.kind === "contact" ? { email: email ?? "" } : {}) };
}
