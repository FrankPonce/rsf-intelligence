/** Puts help from different places together around one program RSF already runs. Only things already found and checked are used, each for a different part, so no cost is paid for twice. Nobody in it has been asked. No I/O. */
import type { Help } from "./help";
import { sum } from "./help";
import { WANTS, type Want, type Wants } from "./wants";
export type Part = { role: Want; label: string; id: string; name: string; org: string; gives: string; needs: string; ask: string; asked: boolean; closes: string; sure: boolean };
export type Combo = { program: string; parts: Part[]; missing: string[]; open: string[] };
type Program = { name: string; what: string };
const PLAY = /\b(training|sessions?|team|football|basketball|speed|agility|league|practice|clinic)\b/i, TRIP = /\b(tour|trip|visit|travel|college|hbcu)\b/i, EVENT = /\b(game|tournament|showcase|gala|festival|event|all[- ]star)\b/i, OVER = /\b(past|ended|cancel|202[0-5])\b/i;
/** What each sort of program runs on, the part everything else waits for first. */
export const partsOf = (p: Program): Want[] => { const t = `${p.name} ${p.what}`; return TRIP.test(p.name) ? ["money", "rides", "people"] : EVENT.test(p.name) ? ["places", "people", "gear", "money"] : PLAY.test(t) ? ["places", "gear", "people", "money"] : ["money", "people"]; };
const COUNTY: [string, RegExp][] = [["Santa Cruz County", /\b(santa cruz|watsonville|aptos|capitola|scotts valley|felton|pajaro valley)\b/i], ["Monterey County", /\b(monterey|salinas|seaside|marina|soledad|king city|gonzales|greenfield)\b/i]];
export const countiesIn = (t: string) => COUNTY.filter(([, r]) => r.test(t)).map(([c]) => c);
/** Fits when both name the same county, or when one of them is not tied to a place at all. */
const near = (a: string[], b: string[]) => !a.length || !b.length || a.some((c) => b.includes(c));
export function combine(programs: Program[], help: Help[], w: Wants, today: string, n = 3): Combo[] {
  const used = new Map<string, number>(), out: Combo[] = [];
  for (const p of programs) { if (OVER.test(p.name)) continue; const home = countiesIn(`${p.name} ${p.what}`), base = home.length ? home : ["Santa Cruz County"], parts: Part[] = [], missing: string[] = [];
    for (const role of partsOf(p)) { if (w.needs[role] === "no") continue;
      // Goods for a sport come from anywhere. A room or a van has to be near, and its page has to say where it is.
      const fits = help.filter((h) => { const kind: Want = h.via === "national" && /equipment|apparel|uniform|gear|footwear/i.test(h.gives) ? "gear" : h.need, at = countiesIn(`${h.org} ${h.name} ${h.gives} ${h.who}`); return kind === role && (h.demand === "asking" || h.demand === "standing") && !h.shut && !(h.closes && h.closes <= today) && (["places", "rides"].includes(role) ? at.some((c) => base.includes(c)) : near(at, base)) && !parts.some((x) => x.org === h.org) && (used.get(h.id) ?? 0) < 2 && !(role === "money" && /capital|building|scholarship|consult/i.test(`${h.name} ${h.gives}`)); });
      const best = fits.sort((a, b) => sum(b) - (used.get(b.id) ?? 0) * 3 - sum(a) + (used.get(a.id) ?? 0) * 3)[0]; if (!best) { missing.push(WANTS[role].label); continue; }
      parts.push({ role, label: WANTS[role].label, id: best.id, name: best.name, org: best.org, gives: best.gives, needs: best.doubt, ask: best.ask, asked: false, closes: best.closes ?? "", sure: !!w.needs[role] || role === "money" }); }
    if (parts.length < 2 || new Set(parts.map((x) => x.org)).size < 2) continue; for (const x of parts) used.set(x.id, (used.get(x.id) ?? 0) + 1);
    out.push({ program: p.name, parts, missing, open: parts.filter((x) => !x.sure).map((x) => x.label) }); }
  return out.sort((a, b) => b.parts.length - b.missing.length - (a.parts.length - a.missing.length)).slice(0, n);
}
