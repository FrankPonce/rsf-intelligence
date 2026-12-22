/** First drafts of the course files that rest on research. Reflection, judgment and the memo in the student's own words are never written here. */
import { FIELDS, fits, need, type Field } from "@/domain/coursework";
import { invented, tidy } from "@/domain/letter";
import { proven, type Raw } from "@/domain/facts";
import { entityKey } from "@/domain/research";
import { CRITERIA, sentences } from "@/domain/rules";
import type { Strategy } from "@/domain/research";
import { study } from "./ai";
import { filingUrl, type Filing } from "./irs";
import * as P from "./prompts";
import type { Page } from "./site";
import type { Cand, OnFile, Profile, Run } from "./run";

export type Course = {
  writing: Record<string, string>; comparables: { name: string; place: string; mission: string; revenue: string; role: "competitor" | "financial peer" | "aspirational"; why: string; question: string; url: string; picked: boolean }[];
  practices: { who: string; workflow: string; problem: string; result: string; needs: string; relevance: string; unmeasured: string; basis: "self-reported" | "vendor" | "independent"; url: string }[];
  searches: { strategy: Strategy; query: string; url: string | null; found: number; note: string }[]; counter: { cand: string; name: string; text: string }[]; left: string[];
};
/** Published accounts of small nonprofits using AI, and who is doing the telling. */
const CASES = [
  { url: "https://www.philanthropy.com/solutions/nonprofits-are-turning-to-ai-to-save-time-and-money/", basis: "independent" as const },
  { url: "https://sourcetoad.com/case-study-boys-and-girls-clubs-big-bend/", basis: "vendor" as const },
  { url: "https://539405.fs1.hubspotusercontent-na1.net/hubfs/539405/AI%20Report/Virtuous%202026%20Nonprofit%20AI%20Adoption%20Report.pdf", basis: "vendor" as const },
];
const str = (v: unknown, n = 600) => (typeof v === "string" ? tidy(v.replace(/\s+/g, " ").trim()).slice(0, n) : ""), list = (v: unknown) => (Array.isArray(v) ? (v as Raw[]) : []), usd = (x: number) => "$" + x.toLocaleString("en-US");
export type Ctx = { run: Run; me: Profile; about: string; known: OnFile | null; page: (u: string) => Promise<Page>; peers: Filing[]; filings: (names: string[]) => Promise<Filing[]>; say: (s: string) => void; leaders: Cand[] };

/** Writes a set of answers, then sends back whatever is the wrong length, not in the sources, or not backed by them. */
async function write(fields: Field[], brief: string, source: string): Promise<{ done: Record<string, string>; left: string[]; why: string }> {
  const done: Record<string, string> = {}; let todo = fields, note = "";
  for (let i = 0; i < 4 && todo.length; i++) {
    const r = await study(P.COURSE, `${brief}\n\nWrite these, each at exactly the length given:\n${todo.map((f) => `- "${f.key.split("/")[1]}" (${need(f)}): ${f.label}. ${f.prompt}`).join("\n")}\n\nSOURCES\n${source}${note}`, 4000).catch(() => ({}) as Raw), a = ((r.answers ?? r) as Raw), got = todo.map((f) => ({ f, t: str(a[f.key.split("/")[1]], 3000) })), bad = new Map<string, string>();
    for (const { f, t } of got) { const x = invented(source + "\n" + brief, t).filter((w) => /\d/.test(w) || w.length > 3); if (!t) bad.set(f.key, "missing"); else if (!fits(f, t)) bad.set(f.key, `must be ${need(f)}`); else if (x.length) bad.set(f.key, `uses ${x.slice(0, 5).join(", ")}, which is not in the sources`); }
    const ok = got.filter((g) => !bad.has(g.f.key)), w = ok.length ? list((await study(P.CHECKED, `SOURCES\n${source}\n\nANSWERS\n${ok.map((g) => `[${g.f.key}] ${g.t}`).join("\n")}`, 1500).catch(() => ({ wrong: ok.map((g) => ({ key: g.f.key, why: "could not be checked" })) }) as Raw)).wrong) : [];
    for (const x of w) if (typeof x.key === "string" && ok.some((g) => g.f.key === x.key)) bad.set(x.key, str(x.why, 200) || "not backed by the sources");
    for (const g of got) if (!bad.has(g.f.key)) done[g.f.key] = g.t;
    todo = todo.filter((f) => bad.has(f.key)); note = `\n\nYour last answers were sent back:\n${todo.map((f) => `- ${f.key.split("/")[1]}: ${bad.get(f.key)}`).join("\n")}`;
  }
  return { done, left: todo.map((f) => f.key), why: note };
}

export async function courseDrafts(c: Ctx): Promise<Course> {
  const out: Course = { writing: {}, comparables: [], practices: [], searches: [], counter: [], left: [] }, of = (d: string) => FIELDS.filter((f) => f.doc === d), take = (r: Awaited<ReturnType<typeof write>>) => { Object.assign(out.writing, r.done); out.left.push(...r.left); if (r.left.length) c.say(`Not kept: ${r.why.split("\n").filter((l) => l.startsWith("- ")).join(" ").slice(0, 400)}`); };
  const pages = (await Promise.allSettled([...new Set(c.me.pages)].map(c.page))).flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])), own = `${c.about}\n\n${pages.map((p) => `PAGE ${p.url}\n${p.text.slice(0, 5000)}`).join("\n\n")}`.slice(0, 42_000);

  // Comparable nonprofits: real filings, revenue copied from them, one competitor and one to look up to.
  const mine = c.known?.peers ?? [], ideas = list((await study(P.PEERS, c.about, 1200).catch(() => ({}) as Raw)).names).map((x) => str(typeof x === "string" ? x : x.name, 90)).filter(Boolean), pool = [...c.peers, ...(await c.filings(ideas))].filter((f, i, a) => a.findIndex((y) => y.ein === f.ein) === i && !mine.some((m) => entityKey(m.name) === entityKey(f.name)) && (f.revenue ?? 0) > 20_000).slice(0, 60);
  const picked = await study(P.COMPARE, `NONPROFIT\n${c.about}\n\nALREADY CHOSEN (place and mission still needed)\n${mine.map((m) => `* ${m.name}: ${m.notes}`).join("\n") || "none"}\n\nOTHERS WITH A TAX RETURN\n${pool.map((f, i) => `${i + 1}. ${f.name}, ${f.city} ${f.state}. Revenue ${usd(f.revenue ?? 0)} for the year ending ${f.period}. ${f.mission.slice(0, 220)}`).join("\n")}`, 4000).catch(() => ({}) as Raw), role = (v: unknown) => (["competitor", "financial peer", "aspirational"] as const).find((x) => x === v) ?? "financial peer";
  for (const x of list(picked.chosen)) { const m = mine.find((y) => entityKey(y.name) === entityKey(str(x.name))); if (m && str(x.mission) && !out.comparables.some((y) => y.name === m.name)) out.comparables.push({ name: m.name, place: str(x.place, 80) || "California", mission: str(x.mission), revenue: m.revenue, role: role(x.role), why: str(x.why), question: str(x.question), url: m.url, picked: true }); }
  for (const x of list(picked.others)) { const f = pool[Number(x.n) - 1]; if (!f || out.comparables.length >= 7 || out.comparables.some((y) => y.name === f.name)) continue; const said = `${f.name} ${f.city} ${f.mission} ${c.about} ${f.revenue}`, why = str(x.why); out.comparables.push({ name: f.name, place: `${f.city}, ${f.state}`, mission: str(x.mission) || f.mission, revenue: `${usd(f.revenue ?? 0)}, year ending ${f.period}`, role: role(x.role), why: invented(said, why).some((w) => /\d/.test(w)) ? `Runs similar work in ${f.city}.` : why, question: str(x.question), url: filingUrl(f.ein), picked: out.comparables.filter((y) => y.picked).length < 3 }); }

  // AI at other nonprofits: the page has to be open, and what is claimed has to be on it.
  for (const s of CASES) try {
    const p = await c.page(s.url), r = await study(P.PRACTICE, `About the nonprofit reading this:\n${c.about}\n\nPAGE ${s.url}\n${p.text.slice(0, 40_000)}`, 1500), q = proven({ kind: "focus", text: str(r.result), quote: r.quote } as Raw, p, "x"), who = str(r.who, 120);
    if ("why" in q || !who || !p.text.toLowerCase().includes(who.toLowerCase().split(/[,(]/)[0].trim())) { c.say(`AI practice left out: ${"why" in q ? q.why : "name is not on the page"}`); continue; }
    out.practices.push({ who, workflow: str(r.workflow), problem: str(r.problem), result: str(r.result), needs: str(r.needs), relevance: str(r.relevance), unmeasured: str(r.unmeasured), basis: s.basis, url: s.url });
  } catch (e) { c.say(`AI practice page not read: ${(e as Error).message}`); }

  // What was really searched, by the course's own headings.
  const st = c.run.stats, co = c.run.cands.filter((x) => x.kind === "company" && x.read.length && x.read[0] !== "none"), sp = c.run.cands.filter((x) => x.found.some((f) => /sponsor|supporter/i.test(f))), ppl = c.run.cands.flatMap((x) => x.facts.filter((f) => f.kind === "contact")), ways = c.run.cands.filter((x) => x.routes.length), flag = c.run.cands.filter((x) => x.facts.some((f) => /flag football|girls|women/i.test(f.text)));
  out.searches.push({ strategy: "directory", query: "IRS list and tax returns of California grantmakers", url: "https://www.irs.gov/charities-non-profits/form-990-series-downloads", found: st.localGivers, note: `${st.funders} grantmakers listed, ${st.returns} returns read, ${st.localGivers} gave in Santa Cruz or Monterey County.` });
  out.searches.push({ strategy: "employee", query: "Giving pages of companies near RSF", url: null, found: co.length, note: `Read the community giving pages of ${co.length} companies, including ${co.slice(0, 5).map((x) => x.name).join(", ")}.` });
  out.searches.push({ strategy: "role", query: "Who runs grants or community giving at each funder", url: null, found: ppl.length, note: `${ppl.length} named people with a title and a page, across ${new Set(ppl.map((f) => f.url)).size} pages.` });
  out.searches.push({ strategy: "womens", query: '"girls flag football" (grant OR sponsor)', url: null, found: flag.length, note: `News search, then funder pages. ${flag.length} funders mention girls, women or flag football, including ${flag.slice(0, 4).map((x) => x.name).join(", ")}.` });
  out.searches.push({ strategy: "warm", query: "Partners, shared grantees and shared board names", url: null, found: ways.length, note: `${ways.length} funders have a possible way in. ${c.run.cands.filter((x) => x.routes.some((r) => r.state === "documented")).length} rest on something both sides published.` });
  out.searches.push({ strategy: "own", query: "Who sponsors the youth groups next door", url: null, found: sp.length, note: `Read neighbouring youth groups' sponsor pages. ${sp.length} businesses or funders came from there.` });

  take(await write(of("E02"), "Task: an overview of how the nonprofit raises money today, based only on what a stranger can see in public. Say plainly where the public record is silent.", own));
  const top = c.leaders.slice(0, 8).map((x) => `${x.name}: ${CRITERIA.map((k) => `${k.label} ${x.ratings[k.key]?.value ?? "Unknown"} (${x.ratings[k.key]?.reason ?? ""})`).join("; ")}`).join("\n");
  take(await write(of("E07"), "Task: define seven criteria for choosing funders. Each answer says what the criterion means here, what counts as strong evidence, and one judgment call shown by a funder below.", `${c.about}\n\nHOW EACH WAS RATED\n${P.JUDGE.slice(P.JUDGE.indexOf("How to rate."), P.JUDGE.indexOf("gates: only"))}\n\nREAL RATINGS\n${top}`));
  const cases = out.practices.map((p) => `${p.who} (${p.basis}): ${p.workflow} Problem: ${p.problem} Result: ${p.result} Needs: ${p.needs} Not measured: ${p.unmeasured}`).join("\n");
  if (out.practices.length > 1) take(await write(of("E05"), "Task: one paragraph on what these practices add up to for a very small nonprofit.", `${c.about}\n\nPRACTICES\n${cases}`)); else out.left.push("E05/synthesis");
  const e2 = of("E02").map((f) => out.writing[f.key]).filter(Boolean).join("\n");
  if (e2 && out.practices.length) take(await write(of("E06"), "Task: one slide that names one specific fundraising gap at the nonprofit, sets it against its peers and an AI practice, and gives a first step a team of a few people could take. Count the words.", `NONPROFIT\n${e2}\n\nPEERS\n${mine.map((m) => `${m.name}: ${m.notes}`).join("\n")}\n${out.comparables.map((x) => `${x.name}: ${x.why}`).join("\n")}\n\nAI PRACTICES\n${cases}`)); else out.left.push(...of("E06").map((f) => f.key));

  // Two close calls: the best case for the one that just missed.
  const five = c.leaders.slice(0, 5), near = c.leaders.slice(5, 7);
  for (const [i, x] of near.entries()) { const y = five[five.length - 1 - i]; if (!y) continue; const src = [x, y].map((k) => `${k.name}\nFor: ${k.case}\nAgainst: ${k.against}\n${k.facts.slice(0, 30).map((f) => f.text).join(" ")}`).join("\n\n"), t = str((await study(P.COUNTER, `JUST MISSED: ${x.name}\nCHOSEN INSTEAD: ${y.name}\n\n${src}`, 600).catch(() => ({}) as Raw)).text, 900); if (sentences(t) >= 3 && !invented(src, t).some((w) => /\d/.test(w))) out.counter.push({ cand: x.id, name: x.name, text: t }); }
  c.say(`Course files: ${Object.keys(out.writing).length} sections, ${out.comparables.length} comparable nonprofits, ${out.practices.length} AI practices, ${out.counter.length} close calls${out.left.length ? `. Not good enough to keep: ${out.left.join(", ")}` : ""}`);
  return out;
}
