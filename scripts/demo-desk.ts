/** Puts work on the demo's desk, so the pages about needs, emails and past contact are not empty. Everything here is invented. */
import type { Db } from "../src/db/client";
import { saveNeed, logInteraction } from "../src/db/records"; import { getReady, writeLetter } from "../src/db/letters";
const BY = "Demo";
const NEEDS = [
  { title: "Spring flag football for girls", purpose: "flag", amount: 18000, uses: "Field time, uniforms, referees and two part-time coaches for one season.", people: "60 girls in grades 6 to 10", place: "Watsonville", neededBy: "2027-03-01", hours: "60", outcome: "How many finish the season, and how many come back" },
  { title: "College visit weekend", purpose: "scholarships", amount: 7500, uses: "A bus, two nights of rooms, and meals.", people: "24 students in grades 10 and 11", place: "Santa Cruz County", neededBy: "2027-04-10", hours: "30", outcome: "How many visit a campus for the first time" },
  { title: "Summer job shadowing", purpose: "workforce", amount: 12000, uses: "Travel, safety gear and a stipend for each student.", people: "20 students aged 16 to 18", place: "Santa Cruz and Monterey counties", neededBy: "2027-05-15", hours: "45", outcome: "How many are offered paid work" },
];
/** Earlier contact with groups that are not on the shortlist, so the next steps on Today stay as they are. */
const PAST: [string, { kind: string; day: string; note: string; outcome?: string; amount?: string }[]][] = [
  ["Coastline Run Club", [{ kind: "meeting", day: "2026-09-15", note: "Met at the club's autumn run and agreed to enter a charity team." }, { kind: "decision", day: "2026-10-06", note: "They will waive the entry fee for ten players.", outcome: "yes", amount: "400" }, { kind: "payment", day: "2026-11-12", note: "Raised by the team on race day.", amount: "1850" }]],
  ["Pelican Bank", [{ kind: "request", day: "2026-10-20", note: "Asked the branch manager about sponsoring a table.", amount: "2500" }, { kind: "decision", day: "2026-11-17", note: "This year's budget is spent. They asked us to write again in February.", outcome: "later" }]],
  ["Copperline Software", [{ kind: "introduction", day: "2026-12-03", note: "A team parent who works there passed our note to the community team." }]],
];
export async function fillDesk(q: Db) {
  for (const n of NEEDS) await saveNeed(null, { ...n, by: BY });
  for (const [org, list] of PAST) { const id = (await q.query<{ id: string }>("select id from org where name=$1", [org])).rows[0]?.id; if (!id) throw new Error(`The demo has no ${org}`); for (const x of list) await logInteraction(id, { ...x, by: BY }); }
  const top = await getReady(); for (const r of top) await writeLetter(r.p.id);
  return { needs: NEEDS.length, letters: top.length };
}
