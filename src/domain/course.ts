import contract from "../../contracts/course.json";
import { gaps, type Written } from "./coursework";
import { STRATEGIES } from "./research";
import { sentences, type Lane, type Ranked } from "./rules";

export type CourseInput = {
  institutions: { id: string; ratings: Record<string, string>; notes: string; lane: Lane; name: string }[];
  shortlist: Ranked[];
  people: { orgId: string; name: string; title: string; why: string; url: string | null }[];
  claims: { orgId: string; field: string; text: string }[];
  peers: number; social: { peer: string; text: string }[]; process: { label: string; text: string }[]; counterarguments: number; exports: string[];
  attestations: { requirement: string; by_name: string; link: string | null; link_state?: string | null }[];
  writing: Written; comparables: { name: string; role: string; picked: boolean }[]; practices: { basis: string }[];
  searches: { strategy: string; state: string }[]; frozen: boolean; undecided: number;
};
export type CourseRow = { id: string; deliverable: string; acceptance: string; state: "pending" | "blocked" | "passed"; findings: string[]; submitted: { by: string; link: string | null } | null };

const L = contract.limits;
/** Row counts alone never pass a requirement. Anything the app cannot see stays pending. */
export function courseStatus(d: CourseInput): CourseRow[] {
  const text = (org: string, f: string) => d.claims.find((c) => c.orgId === org && c.field === f)?.text ?? "";
  const name = (id: string) => d.institutions.find((i) => i.id === id)?.name ?? id;
  const five = d.shortlist;
  const checks: Record<string, () => string[]> = {
    E01: () => gaps("E01", d.writing),
    E02: () => gaps("E02", d.writing),
    E03: () => { const c = d.comparables, chosen = c.filter((x) => x.picked).length; return [
      c.length >= L.peers_discovered[0] && c.length <= L.peers_discovered[1] ? "" : `${c.length} of 6 to 8 comparable nonprofits recorded.`, chosen === L.peers_selected ? "" : `${chosen} of ${L.peers_selected} chosen.`,
      c.some((x) => x.role === "competitor") ? "" : "No realistic competitor recorded.", c.some((x) => x.role === "aspirational") ? "" : "No aspirational model recorded."]; },
    E04: () => [d.peers === 3 ? "" : "Three peer columns are needed.", ...d.social.filter((x) => !x.text.trim() || /unverified|not verified|could not|not checked|unknown|tbd/i.test(x.text)).map((x) => `${x.peer}: how often it posts is not verified yet.`)],
    E05: () => [d.practices.length >= L.ai_practices[0] && d.practices.length <= L.ai_practices[1] ? "" : `${d.practices.length} documented AI practices. The course asks for 2 or 3.`, ...gaps("E05", d.writing)],
    E06: () => [...gaps("E06", d.writing), gaps("E02", d.writing).length ? "Finish the fundraising overview (E02) first." : "", d.exports.includes("gap-assessment") ? "" : "The slide has not been exported yet."],
    E07: () => [...gaps("E07", d.writing), d.frozen ? "" : "No research round has frozen the finished criteria yet."],
    E08: () => [d.institutions.length >= L.long_list[0] && d.institutions.length <= L.long_list[1] ? "" : `${d.institutions.length} candidates. The range is 15 to 20.`, ...STRATEGIES.filter((x) => !d.searches.some((k) => k.strategy === x.key && k.state !== "failed")).map((x) => x.key === "own" ? "None of your own search angles is logged." : `${x.label}: no search logged.`), d.undecided ? `${d.undecided} possible prospects still need a yes or no.` : ""],
    E09: () => [
      ...d.institutions.filter((i) => ["mission", "geography", "warm", "size"].some((k) => !i.ratings[k]) || !i.notes).map((i) => `${i.name} is missing a core rating or note.`),
      five.length === 5 ? "" : `${five.length} of 5 ranked.`,
      ...five.filter((r) => sentences(r.reason) < 2).map((r) => `Rank ${r.rank}, ${name(r.orgId)}: needs 2 to 3 sentences on why it is here.`),
      ...five.filter((r) => d.institutions.find((i) => i.id === r.orgId)?.lane !== "eligible").map((r) => `${name(r.orgId)} has a rule only RSF or the funder can answer.`),
      d.counterarguments >= L.counterarguments_min ? "" : `${d.counterarguments} of 2 counterarguments recorded.`,
    ],
    E10: () => five.flatMap((r) => {
      const ppl = d.people.filter((p) => p.orgId === r.orgId && p.name && p.title && p.url);
      return [
        ppl.length ? "" : `${name(r.orgId)}: no named contact with a title and source.`,
        ppl.length && !ppl.some((p) => sentences(p.why) >= 2) ? `${name(r.orgId)}: contact reason needs 2 to 3 sentences.` : "",
        sentences(text(r.orgId, "framing")) < 3 ? `${name(r.orgId)}: framing note has ${sentences(text(r.orgId, "framing"))} of 3 to 5 sentences.` : "",
      ];
    }),
    E11: () => { const a = d.attestations.find((x) => x.requirement === "E11"); return [...gaps("E11", d.writing), !a?.link ? "No link to the separate Google Doc is recorded. It goes in row 1 of the Lead Sheet." : a.link_state === "open" ? "" : a.link_state === "closed" ? "The linked Doc asks for a sign-in, so reviewers cannot open it." : "The Doc link has not been checked yet."]; },
    E12: () => [d.exports.includes("recommendations") ? "" : "No recommendation deck has been exported yet.", d.attestations.some((x) => x.requirement === "E12" && x.link) ? "" : "No recorded video or link is on file."],
  };
  return contract.requirements.map((r) => {
    const findings = checks[r.id]?.().filter(Boolean);
    const a = d.attestations.find((x) => x.requirement === r.id);
    return { ...r, state: findings ? (findings.length ? "blocked" : "passed") : "pending", findings: findings ?? ["This lives outside the app, so it has not been checked."], submitted: a ? { by: a.by_name, link: a.link } : null };
  });
}
