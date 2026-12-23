/** Where a search started from the site has got to. No I/O. */
export type Search = { n: number; by: string; started: string; state: "running" | "done" | "failed"; step: string; at: string; slices: number; ended?: string; run?: string; found?: number; why?: string };
export const REST_DAYS = 28, QUIET_MIN = 12;
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;
/** One full search a month, because each one costs AI credit. One that failed may be tried again right away. */
export const nextDay = (s: Search | null) => (s && s.state === "done" ? new Date(Date.parse(s.started) + REST_DAYS * 864e5).toISOString().slice(0, 10) : null);
export const mayStart = (s: Search | null, now: string) => !s || s.state === "failed" || (s.state === "done" && days(s.started, now) >= REST_DAYS);
/** A running search reports every minute or two. Silence means it needs a push. */
export const silent = (s: Search | null, now: string) => !!s && s.state === "running" && (Date.parse(now) - Date.parse(s.at)) / 60_000 > QUIET_MIN;
export const STAGES = ["Reading RSF's website", "Reading tax returns", "Reading funders' websites", "Checking the rules", "Reading local news and events", "Thinking up and testing ideas", "Looking for donors", "Writing it up"] as const;
/** The engine's own words, turned into one of eight steps anyone can follow. It never goes backwards. */
const SAID: RegExp[] = [/^$/, /^\d+ California grantmakers|returns|^Downloading/, /^\d+ steps, |neighbour sites|open searches|^Finishing the longlist|^Warm links|^Followed every site|read for (background|ties)/, /open rules:|^Audit of/, /^Local papers|^Help that already exists|developments the papers|had something RSF could add|^Events here/, /^(Opportunities|Signals|A second opinion)/, /^Donors/, /^(Course files|AI practice)|first messages/];
export function stageOf(line: string, was = 0): number { const l = line.replace(/^\d+s /, ""); return Math.max(was, SAID.findLastIndex((r) => r.test(l))); }
