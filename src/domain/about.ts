/** What the engine knows about RSF, one numbered line at a time, each with the page it came from. No I/O. */
type Me = { facts: string[]; programs: { name: string; what: string; quote: string }[]; partners: string[]; people: { name: string; title: string }[]; deep?: { text: string; quote: string; url: string }[]; own?: string[] };
const HOME = "https://reggiestephens.org/", IRS = "https://apps.irs.gov/app/eos/";
export function about(me: Me): { text: string; said: string; url: string }[] {
  const line = (text: string, said = text, url = HOME) => ({ text, said, url }), page = (q: string) => me.deep?.find((d) => d.quote.includes(q.slice(0, 60)))?.url ?? HOME;
  return [...me.facts.map((t) => line(t, t, IRS)), ...(me.own ?? []).map((t) => line(t, `RSF says: ${t}`)), ...me.programs.map((p) => line(`Runs ${p.name}: ${p.what} (“${p.quote}”)`, p.quote, page(p.quote))), ...(me.partners.length ? [line(`Names these partners on its site: ${me.partners.join(", ")}.`)] : []), ...(me.people.length ? [line(`People: ${me.people.map((p) => `${p.name}, ${p.title}`).join("; ")}.`)] : []), ...(me.deep ?? []).map((d) => line(`${d.text} (“${d.quote.replace(/\s+/g, " ")}”)`, d.quote.replace(/\s+/g, " "), d.url)), line("Budget, audited accounts and number of residents served by county are not public.")]
    // The model sees one line per number, so a line break inside a quote starts a new number here too.
    .flatMap((x) => x.text.split("\n").map((text) => ({ ...x, text }))).filter((x) => x.text);
}
