/** What RSF needs, what holds it back and what it can offer. The list is a starting point: nothing on it counts as a need until RSF says so. No I/O. */
export const WANTS = {
  money: { label: "Money for running costs", hint: "Staff, rent, insurance and the everyday bills", look: "fundraising that already runs and lets a small charity take part or be the beneficiary: giving days, shop and restaurant nights, charity places in races, concession stands at venues, companies that take nominations", re: /benefici|fundrais|giv(e|ing) day|nonprofit partner|spirit night|charit|concession|round.?up|nominat|apply/i },
  people: { label: "Staff and volunteers", hint: "Interns, volunteers, coaches, office help", look: "interns whose pay a college or public program covers, work-study and service-learning students, national service members, volunteer centers, professionals who give skilled help free, company volunteer teams", re: /intern|volunteer|service.?learning|work.?study|host (site|organi)|community partner|pro bono|employer|recruit|field study|placement/i },
  rides: { label: "Transportation", hint: "Vans, buses, fuel, drivers", look: "buses or vans lent or given to youth groups, free or cheap transit passes for young people, field trip transport grants, school district buses that community groups can book", re: /bus|van\b|vehicle|transport|transit|ride|field trip|pass(es)?\b|fleet/i },
  places: { label: "Places to train and meet", hint: "Fields, gyms, classrooms, an office", look: "fields, gyms, classrooms, meeting rooms and offices that charities can use free or cheaply: city parks departments, school districts, colleges, libraries, churches, nonprofit centers", re: /facilit|field|gym|room|rental|reserv|space|venue|civic center|use of/i },
  gear: { label: "Equipment", hint: "Balls, flags, uniforms, laptops", look: "sports equipment, uniforms, computers and supplies given or sold at cost to charities: equipment grants, reuse programs, technology donation programs, company product giving", re: /equipment|gear|donat|in.?kind|product|uniform|computer|supplies|grant|apply/i },
  intros: { label: "Introductions to donors", hint: "People who can open doors", look: "programs that put small charities in front of donors: board matching, giving circles that hear pitches, service clubs that host speakers, chambers of commerce, nonprofit networks and accelerators", re: /board|giving circle|speaker|member|network|nonprofit|pitch|chamber|present/i },
  learning: { label: "Good things for the young people", hint: "Scholarships, tutoring, jobs, trips", look: "free things young athletes could use now: scholarships, tutoring, college visits, paid training, career days, health checks, summer jobs, tickets", re: /scholarship|tutor|youth|student|college|career|apprentic|job|summer|outreach|ticket|free/i },
} as const;
export type Want = keyof typeof WANTS;
export const LEVELS = { most: "We need this most", some: "It would help", no: "Not now" } as const;
export type Level = keyof typeof LEVELS;
export type Wants = { needs: Partial<Record<Want, Level>>; limits: string[]; offers: string[] };
/** Taken from RSF's public work. Shown as a list to change, not as a promise. */
export const OFFERS = ["Speed, agility and leadership coaching", "Time with a founder who played in the NFL", "Work with young athletes and their families", "Help with outreach at community events", "A mention at games, at events and online"];
const line = (v: unknown, n = 200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : ""), rows = (v: unknown): unknown[] => (Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : []);
export function shapeWants(v: unknown): Wants {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, n = (o.needs && typeof o.needs === "object" ? o.needs : {}) as Record<string, unknown>;
  return { needs: Object.fromEntries((Object.keys(WANTS) as Want[]).flatMap((k) => (String(n[k]) in LEVELS ? [[k, n[k] as Level]] : []))), limits: rows(o.limits).map((x) => line(x)).filter(Boolean).slice(0, 20), offers: o.offers === undefined ? OFFERS : rows(o.offers).map((x) => line(x)).filter(Boolean).slice(0, 20) };
}
/** For the search. A need nobody confirmed is named as exactly that, so it can guide a search and never end up in a sentence. */
export function wantLines(w: Wants): string[] {
  const at = (l: Level) => (Object.keys(WANTS) as Want[]).filter((k) => w.needs[k] === l).map((k) => WANTS[k].label.toLowerCase()), most = at("most"), some = at("some"), no = at("no"), open = (Object.keys(WANTS) as Want[]).filter((k) => !w.needs[k]).map((k) => WANTS[k].label.toLowerCase());
  return [...(most.length ? [`It says it needs most: ${most.join("; ")}.`] : []), ...(some.length ? [`It says these would help: ${some.join("; ")}.`] : []), ...(no.length ? [`It does not want help now with: ${no.join("; ")}.`] : []), ...(open.length ? [`It has not said whether it needs: ${open.join("; ")}. Never write that it does.`] : []), ...w.limits.map((x) => `A limit it works under: ${x}`), ...(w.offers.length ? [`It can offer: ${w.offers.join("; ")}.`] : [])];
}
/** What to look for, the most wanted first. Something RSF ruled out is not looked for. */
export const toFind = (w: Wants): Want[] => { const r = { most: 0, some: 1, no: 9 }; return (Object.keys(WANTS) as Want[]).filter((k) => w.needs[k] !== "no").sort((a, b) => (r[w.needs[a]!] ?? 2) - (r[w.needs[b]!] ?? 2)); };
