/** RSF in its own words. Staff edit these on the About page. Emails, proposals and research read them, so a new program never needs a developer. No I/O. */
import { OFFERS, shapeWants, type Wants } from "./wants";
export type Program = { say: string; when: string; until: string };
export type About = { intro: string; org: string; work: string; programs: Program[]; partners: string[]; news: string[] } & Wants;
/** What the page starts with, from RSF's public site in December 2026. */
export const OURS: About = {
  intro: "I'm Reggie Stephens. I played in the NFL, came home to Santa Cruz and started the Reggie Stephens Foundation.",
  org: "The Reggie Stephens Foundation (RSF) is a youth nonprofit in Santa Cruz, started by Reggie Stephens after playing in the NFL.",
  work: "We work with young people through sports, arts, education and culture.",
  programs: [
    { say: "On January 24, 46 athletes from Santa Cruz and Monterey counties play in our third annual Girls Flag Football All-Star Game at Harbor High School.", when: "flag football, girls, women", until: "2027-01-24" },
    { say: "We take local students to tour historically Black colleges, in partnership with Morgan State University.", when: "college, hbcu, scholar", until: "" },
    { say: "Our Sunday Sessions give youth, high school and college athletes free speed, agility and leadership training.", when: "", until: "" },
  ],
  partners: [], news: [], needs: {}, limits: [], problems: [], offers: OFFERS,
};
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), full = (t: string) => (!t || /[.!?]$/.test(t) ? t : t + "."), rows = (v: unknown) => (Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : []);
/** Whatever came from the form or an old save, in one safe shape. */
export function shape(v: unknown): About {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { intro: full(text(o.intro, 300)), org: full(text(o.org, 300)), work: full(text(o.work, 300)),
    programs: rows(o.programs).map((x) => (x ?? {}) as Record<string, unknown>).map((x) => ({ say: full(text(x.say, 320)), when: text(x.when, 200), until: /^\d{4}-\d\d-\d\d$/.test(String(x.until)) ? String(x.until) : "" })).filter((x) => x.say).slice(0, 12),
    partners: rows(o.partners).map((x) => text(x, 120)).filter(Boolean).slice(0, 60), news: rows(o.news).map((x) => full(text(x, 320))).filter(Boolean).slice(0, 30), ...shapeWants(o) };
}
/** What has to be fixed before it can be saved, in words for the person typing. */
export const wrong = (a: About): string => (!a.intro ? "Write how you introduce yourself." : !a.org ? "Write how a proposal introduces RSF." : !a.work ? "Write what RSF works on." : !a.programs.some((p) => !p.when && !p.until) ? "Keep one program with no topics and no end date. It is the one used when nothing else fits." : "");
const words = (t: string) => t.toLowerCase().split(",").map((w) => w.trim()).filter((w) => w.length > 2);
/** The one sentence about RSF that suits a topic and is still true today. */
export const sentenceFor = (a: About, topic: string, today: string) => { const t = topic.toLowerCase(), live = a.programs.filter((p) => !p.until || p.until >= today); return (live.find((p) => words(p.when).some((w) => t.includes(w))) ?? live.find((p) => !p.when) ?? live[0])?.say ?? a.work; };
/** The same facts for research, one line each. A program that has ended is not something RSF runs. */
export const linesOf = (a: About, today: string) => [a.org, a.work, ...a.programs.filter((p) => !p.until || p.until >= today).map((p) => p.say), ...a.news].filter(Boolean);
