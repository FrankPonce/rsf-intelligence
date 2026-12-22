import contract from "../../contracts/course.json";
import { sentences, type Lane, type Ranked } from "./rules";

export type CourseInput = {
  institutions: { id: string; ratings: Record<string, string>; notes: string; lane: Lane; name: string }[];
  shortlist: Ranked[];
  people: { orgId: string; name: string; title: string; why: string; url: string | null }[];
  claims: { orgId: string; field: string; text: string }[];
  peers: number; process: { label: string; text: string }[]; counterarguments: number; exports: string[];
  attestations: { requirement: string; by_name: string; link: string | null }[];
};
export type CourseRow = { id: string; deliverable: string; acceptance: string; state: "pending" | "blocked" | "passed"; findings: string[]; submitted: { by: string; link: string | null } | null };

const L = contract.limits;
/** Row counts alone never pass a requirement. Anything the app cannot see stays pending. */
export function courseStatus(d: CourseInput): CourseRow[] {
  const text = (org: string, f: string) => d.claims.find((c) => c.orgId === org && c.field === f)?.text ?? "";
  const name = (id: string) => d.institutions.find((i) => i.id === id)?.name ?? id;
  const five = d.shortlist;
  const checks: Record<string, () => string[]> = {
    E03: () => [d.peers === L.peers_selected ? "" : `${d.peers} of ${L.peers_selected} peers recorded.`, "The 6 to 8 peers considered before choosing three are not recorded here."],
    E04: () => [d.peers === 3 ? "" : "Three peer columns are needed.", "Social posting cadence is still unverified for the peers in the workbook."],
    E08: () => [d.institutions.length >= L.long_list[0] && d.institutions.length <= L.long_list[1] ? "" : `${d.institutions.length} candidates. The range is 15 to 20.`, "No log of the five discovery strategies or your own extra search angles was found in the workbook."],
    E09: () => [
      ...d.institutions.filter((i) => ["mission", "geography", "warm", "size"].some((k) => !i.ratings[k]) || !i.notes).map((i) => `${i.name} is missing a core rating or note.`),
      five.length === 5 ? "" : `${five.length} of 5 ranked.`,
      ...five.filter((r) => sentences(r.reason) < 2).map((r) => `Rank ${r.rank}, ${name(r.orgId)}: needs 2 to 3 sentences on why it is here.`),
      ...five.filter((r) => d.institutions.find((i) => i.id === r.orgId)?.lane !== "eligible").map((r) => `${name(r.orgId)} still has eligibility to confirm.`),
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
    E11: () => [d.attestations.find((a) => a.requirement === "E11")?.link ? "A link is recorded. Open it while signed out to check that viewers can read it." : "The process note is still rows inside the scoring sheet. The course asks for a separate Google Doc in your own words, linked from row 1 of the Lead Sheet."],
    E12: () => [d.exports.includes("recommendations") ? "" : "No recommendation deck has been exported yet.", "No recorded video or link is on file."],
  };
  return contract.requirements.map((r) => {
    const findings = checks[r.id]?.().filter(Boolean);
    const a = d.attestations.find((x) => x.requirement === r.id);
    return { ...r, state: findings ? (findings.length ? "blocked" : "passed") : "pending", findings: findings ?? ["This lives outside the app, so it has not been checked."], submitted: a ? { by: a.by_name, link: a.link } : null };
  });
}
