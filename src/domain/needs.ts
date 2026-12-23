import { day } from "./format";
import { money, type Lane } from "./rules";

export const PURPOSES = [
  { key: "flag", label: "Girls' flag football", direct: /flag football/i, near: /youth sports|girls|women|athletic|youth programs/i },
  { key: "athletics", label: "Youth athletics", direct: /youth sports|running|fitness|athletic/i, near: /youth programs|community/i },
  { key: "scholarships", label: "Scholarships and college", direct: /college|scholar/i, near: /education/i },
  { key: "workforce", label: "Trades and careers", direct: /workforce|trades|career/i, near: /stem|education/i },
  { key: "event", label: "Event costs", direct: /sponsorship|event/i, near: /employee giving|community|youth sports/i },
  { key: "operating", label: "General operating costs", direct: /operating|operations|unrestricted/i, near: /$^/ },
] as const;
export type Need = { id: string; title: string; purpose: string; amount: number; uses: string; people: string; place: string; needed_by: string | null; hours: number | null; outcome: string; by_name: string; closed: boolean };
export type Funder = { id: string; name: string; kind: string; need: string | null; focus: string[]; lane: Lane; /** The status shown everywhere else. */ said?: string; size: { text: string; max: number | null }; claims: { field: string; text: string }[]; dates: { label: string; day: string; kind: string }[]; suppressed: boolean; rank: number | null; contact: string | null; warm: boolean };
/** ok: true supports it, false rules it out, null means someone has to check. */
export type Reason = { ok: boolean | null; text: string };
const quote = (claims: Funder["claims"], re: RegExp) => { for (const c of claims) { const s = c.text.split(/(?<=[.!?])\s+|\n|; /).find((x) => re.test(x)); if (s) return s.trim().replace(/[.;]$/, ""); } return null; };
const NO_OPS = /\bno (?:general )?operating|(?:not|n[o’']t) (?:fund|cover|pay|support)[^.]{0,40}operating|excludes? [^.]{0,30}operating/i, ONLY_SCHOLAR = /scholarships? only|only (?:funds?|for|supports?) scholarships?/i;

/** Can this funder pay for this need? Restrictions are quoted so a person can check the reading. */
export function matchNeed(n: Need, f: Funder, today: string): { status: "fits" | "check" | "no"; share: number | null; reasons: Reason[] } {
  const r: Reason[] = [], p = PURPOSES.find((x) => x.key === n.purpose)!, tags = [f.need ?? "", ...f.focus].join(" | ");
  if (f.suppressed) r.push({ ok: false, text: "They asked not to be contacted" });
  if (f.kind !== "individual") r.push(f.lane === "blocked" ? { ok: false, text: f.said ?? "Fails an eligibility rule" } : f.lane === "eligible" ? { ok: true, text: f.said ?? "Rules settled" } : { ok: null, text: f.said ?? "One thing to ask first" });
  const only = n.purpose !== "scholarships" && quote(f.claims, ONLY_SCHOLAR), noOps = n.purpose === "operating" && quote(f.claims, NO_OPS);
  if (noOps || only) r.push({ ok: false, text: `Restricted: “${noOps || only}”` });
  else if (n.purpose === "operating") { const yes = quote(f.claims, /general operating|unrestricted|operating support/i); r.push(yes || p.direct.test(tags) ? { ok: yes ? true : null, text: yes ? `Notes mention it: “${yes}”` : "Tagged for operations, with no quote behind it" } : { ok: null, text: "Nothing says they pay running costs" }); }
  else r.push(p.direct.test(tags) ? { ok: true, text: `Known interest: ${p.label.toLowerCase()}` } : p.near.test(tags) ? { ok: null, text: `Related interest only: ${f.focus.join(", ").toLowerCase() || f.need?.toLowerCase()}` } : { ok: false, text: "No recorded interest in this" });
  const share = f.size.max == null ? null : Math.min(1, f.size.max / n.amount);
  r.push(share == null ? { ok: null, text: "Gift size unknown" } : { ok: true, text: share === 1 ? "Could cover all of it" : `Could cover about ${Math.max(1, Math.round(share * 100))}%, up to ${money(f.size.max!)}` });
  const close = f.dates.filter((d) => d.kind === "closes" && d.day >= today).sort((a, b) => a.day.localeCompare(b.day))[0];
  if (n.needed_by) r.push(!close ? { ok: null, text: "No deadline on file to compare with your date" } : close.day > n.needed_by ? { ok: false, text: `Applications close ${day(close.day)}, after you need the money` } : { ok: null, text: `Applications close ${day(close.day)}. Ask when awards are paid` });
  return { status: r.some((x) => x.ok === false) ? "no" : r.some((x) => x.ok === null) ? "check" : "fits", share, reasons: r };
}

export type Plan = { cost: number; hours: number; income: number };
export type Option = { kind: "meeting" | "event" | "pilot"; title: string; what: string; ask: string; plan: Plan; assumes: string[]; fails: string; blocked: string | null };
/** At most three ways to start. Hours and costs are first guesses to edit, never facts about RSF. */
export function composeOptions(n: Need, f: Funder, ev: { name: string; confirmed: boolean }): Option[] {
  const most = f.size.max == null ? null : Math.min(f.size.max, n.amount), p = PURPOSES.find((x) => x.key === n.purpose)!.label.toLowerCase();
  return [
    { kind: "meeting", title: "Short meeting", what: f.contact ? `A 20-minute call with ${f.contact} about ${p}.` : `A 20-minute call about ${p}. Find the right person first.`, ask: "Advice on fit and how they like to be approached. No money yet.", plan: { cost: 0, hours: 3, income: 0 }, assumes: [f.warm ? "Someone will make the introduction" : "They answer a direct note", "One person prepares and joins"], fails: "No reply after two tries, or they say it does not fit.", blocked: null },
    { kind: "event", title: "Invite them to an event", what: `Host them at the next ${ev.name.replace(/\b20\d\d\b\s*/g, "").trim()} so they meet players and staff.`, ask: "Come as a guest first. A sponsorship is a separate conversation.", plan: { cost: 0, hours: 8, income: 0 }, assumes: ["A staff member hosts them on the day", "Guest costs are covered"], fails: "They attend but nobody follows up within a week.", blocked: ev.confirmed ? null : "The next event date and packages are not confirmed, so there is nothing to invite them to yet." },
    { kind: "pilot", title: "Fund a small pilot", what: `${n.title}: ${n.uses}`, ask: most == null ? "Their range is unknown, so ask what size they consider before naming a figure." : `${money(most)}${most < n.amount ? ` toward ${money(n.amount)}` : ""}.`, plan: { cost: n.amount, hours: n.hours ?? 40, income: most ?? 0 }, assumes: [n.hours == null ? "Staff hours are a guess. Set them on the need" : `${n.hours} staff hours are really available`, ...(most != null && most < n.amount ? [`Another ${money(n.amount - most)} comes from somewhere else`] : []), n.outcome ? `It can show: ${n.outcome}` : "RSF can agree on one result to measure"], fails: "Staff time runs out, or the result cannot be measured.", blocked: f.lane === "blocked" ? "This funder fails an eligibility rule." : null },
  ];
}

export type Event = { players: number; price: number; sponsorship: number; fixed: number; perPlayer: number; hours: number };
export function eventMath(e: Event) {
  const income = e.players * e.price + e.sponsorship, cost = e.fixed + e.players * e.perPlayer, net = income - cost, margin = e.price - e.perPlayer, gap = e.fixed - e.sponsorship;
  return { income, cost, net, perHour: e.hours > 0 ? Math.round(net / e.hours) : null, breakEven: gap <= 0 ? 0 : margin > 0 ? Math.ceil(gap / margin) : null };
}
