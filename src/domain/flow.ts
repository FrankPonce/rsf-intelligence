/** The research, step by step. Each one hands its result to the next. AI reads and proposes; code checks, counts and decides. */
export const FLOW: { title: string; by: "AI" | "Code" | "AI, checked by code"; what: string; said: RegExp }[] = [
  { title: "Know RSF", by: "AI, checked by code", what: "Reads RSF's site for programs, people and needs", said: /RSF pages: / },
  { title: "Follow the money", by: "Code", what: "Reads tax returns for who pays for youth work here", said: /California grantmakers/ },
  { title: "Find businesses", by: "AI, checked by code", what: "Local sponsors, employers and company giving pages", said: /neighbour sites|open searches/ },
  { title: "Investigate", by: "AI, checked by code", what: "Opens the page most likely to change the order", said: /stopped changing|Reached the|Nothing left/ },
  { title: "Trace links", by: "Code", what: "From who RSF knows to each funder", said: /^\d+s Warm links/ },
  { title: "Answer rules", by: "AI, checked by code", what: "Each rule ends one of three ways: RSF qualifies, it opens on a date, or somebody has to ask", said: /open rules:/ },
  { title: "Audit", by: "AI, checked by code", what: "A skeptic looks for a missed rule and sends it back", said: /Audit of/ },
  { title: "Find a reason", by: "AI, checked by code", what: "Anniversaries, public interests and what events really earn", said: /^\d+s Signals:/ },
  { title: "Test ideas", by: "AI, checked by code", what: "Every idea is researched, argued against and scored", said: /Opportunities:/ },
  { title: "Write it up", by: "AI, checked by code", what: "Plans for the leaders, then the course files", said: /Course files:/ },
  { title: "Keep what still holds", by: "Code", what: "Opens the page of every earlier find this search missed, and keeps the ones still there", said: /Kept from the search before/ },
];
export const flow = (log: string[]) => FLOW.map(({ said, ...f }) => ({ ...f, made: (log.filter((l) => said.test(l)).at(-1) ?? "").replace(/^\d+s /, "").replace(/ Not good enough to keep.*$/, "") }));
/** The few log lines worth keeping once a run is over. */
export const stepLines = (log: string[]) => FLOW.flatMap((f) => log.filter((l) => f.said.test(l)).at(-1) ?? []);
