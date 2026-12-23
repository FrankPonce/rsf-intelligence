/** A planning budget made by code from prices somebody published. A thing with no published price is listed as missing and never guessed. No I/O. */
export type Price = { amount: number; quote: string; url: string };
export const CHECKED = "2026-12-22";
const SUHSD = "https://resources.finalsite.net/images/v1747153983/salinasuhsdorg/k55lthchx6f4beiiiot9/fee-schedule.pdf";
export const PRICES = {
  field: { amount: 66, quote: "Youth Non-Profit - $66/hr.", url: "https://www.santacruzca.gov/files/assets/city/v/1/pr/documents/sports-and-classes/2026-skf-reservation-packet.pdf" },
  // The district's full day price, "not to exceed".
  gym: { amount: 150, quote: "Gymnasiums, full day, $150.00", url: SUHSD },
  stadium: { amount: 500, quote: "Stadiums, full day, $500.00", url: SUHSD },
  // The Bureau prints a yearly figure for coaches and no hourly one, so it is divided by a full working year of 2,080 hours.
  coach: { amount: 29.39, quote: "Coaches and Scouts, annual mean wage $61,130", url: "https://www.bls.gov/oes/2023/may/oes_42100.htm" },
  cover: { amount: 2.5, quote: "1 Day, $2.50 for each participant", url: "https://www.chappellinsurance.com/youth-sports-camp-insurance-rates" },
} satisfies Record<string, Price>;
export type Line = { what: string; sum: string; amount: number; url: string };
export type Budget = { lines: Line[]; total: number; plan: string; each: string; missing: string[]; ways?: Way[] };
/** The same day with somebody else carrying part of it. Hours are the engine's own estimate. */
export type Way = { way: string; cash: number; hours: string; if: string };

const DAY = /showcase|all-star|tournament|sports day|education day|\bclinic\b|festival|one-day|\bday\b|\bnight\b/i, SEASON = /sessions|training|cohort|practice|workshops/i, OTHER = /scholarship|\btour\b|career|construction|navigation|digital media|software|meeting space|fish|boat|surf|golf|\brun\b|running|\brace\b|breakfast|dinner|party|\btalk\b|speaker/i;
const COVERED = /coach|stipend|facilit|rental|permit|insur|\bfield\b|\bgym|\bsite\b|venue|\bstaff\b/i;
export const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** A season is ten weekly sessions and an event is one day. The counts are our own plan and are always shown, so RSF can change them. */
export function budget(o: { title: string; what: string; how: string; prices: string[] }, where = ""): Budget | null {
  const said = `${o.title} ${o.what}`; if (!["grant", "sponsor", "host", "milestone"].includes(o.how) || OTHER.test(o.title)) return null;
  const day = DAY.test(o.title); if (!day && !SEASON.test(said)) return null;
  // A funder that only pays for one county is priced there, whatever the plan is called.
  const south = /salinas|monterey/i.test(`${said} ${where}`), P = PRICES, line = (what: string, sum: string, amount: number, p: Price): Line => ({ what, sum, amount: Math.round(amount), url: p.url });
  const kids = day ? 50 : 25, days = day ? 1 : 10, coaches = day ? 6 : 2, hours = day ? 6 : 3;
  const place = day ? (south ? line("School stadium", `1 day at ${money(P.stadium.amount)}`, P.stadium.amount, P.stadium) : line("City field", `6 hours at ${money(P.field.amount)}`, 6 * P.field.amount, P.field))
    : south ? line("School gym", `${days} days at ${money(P.gym.amount)}`, days * P.gym.amount, P.gym) : line("City field", `${days} sessions of 2 hours at ${money(P.field.amount)} an hour`, days * 2 * P.field.amount, P.field);
  const lines = [place, line("Coaches", `${coaches} coaches, ${hours} hours each${day ? "" : ` a session, ${days} sessions`}, at ${money(P.coach.amount)}`, coaches * hours * days * P.coach.amount, P.coach), line("Insurance", `${kids} people, ${days} ${days > 1 ? "days" : "day"}, at ${money(P.cover.amount)}, plus a $25 fee`, kids * days * P.cover.amount + 25, P.cover)], total = lines.reduce((a, x) => a + x.amount, 0);
  const [spot, crew, safe] = lines.map((x) => x.amount), ways: Way[] = day ? [{ way: "RSF runs it", cash: total, hours: "70 to 140", if: "RSF finds the place, the crew and the cover itself" }, { way: "A partner hosts", cash: crew, hours: "20 to 40", if: "the partner brings the place and its own cover" }, { way: "The funder hosts", cash: Math.round(crew / 2) + safe, hours: "12 to 25", if: "they give the place and some staff for the day" }, { way: "Join an event that exists", cash: 0, hours: "8 to 16", if: "there is one that fits, with a place for youth" }]
    : [{ way: "RSF pays for everything", cash: total, hours: "10 to 24", if: "nobody gives anything" }, { way: "Somebody gives the place", cash: total - spot, hours: "12 to 28", if: "a school, a club or the funder lends it" }];
  return { lines, total, ways, plan: day ? `One day for ${kids} young people` : `${days} weekly sessions for ${kids} young people`, each: `${money(Math.round(total / (kids * days)))} for each young person${day ? "" : " at each session"}`, missing: o.prices.filter((x) => !COVERED.test(x)).filter((x, i, all) => !all.some((y, j) => j !== i && x.toLowerCase().includes(y.toLowerCase()) && (x.length > y.length || j < i))) };
}
