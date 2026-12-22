import { CRITERIA } from "@/domain/rules";
/** Wording only. What comes back is checked in domain/facts before anything uses it. */
export const EXTRACT = `You pull facts about how an organization gives money out of one web page. Return JSON {"facts": [...]}, at most 14, most useful first. Empty list if the page has none.
Each fact: {"kind", "text", "quote", ...}. "quote" is copied from the page exactly, word for word, 8 to 60 words, one continuous passage. "text" is one plain sentence saying what it means, using only numbers that are in the quote.
Kinds and extra fields:
- rule: who or what can or cannot be funded. "effect": "requires" | "excludes" | "allows". "program" if it is about one program.
- amount: "amount": one of "range" (what a grantee can get), "program_cap" (most one grantee can get from one named program), "award" (one past grant to one organization), "cohort_total" (total split among several grantees), "program_total" (yearly or lifetime total given), "match_cap" (employee gift matching limit). "min", "max" as plain numbers or null. "program". "who": who this amount is for.
- deadline: "day" as YYYY-MM-DD if the page states the year, else null. "program".
- apply: how to ask or apply (letter first, online form, by invitation, no applications).
- contact: a named person who works there. "name", "title", "email" if shown.
- focus: what they say they care about funding, in their own words.
- award: a past grant or sponsorship to a named group. "who": the group. "max": the amount or null.
- news: a dated recent change: new program, new leader, new round.
Take care to tell apart money for one grantee from totals across many, and different programs with different limits.`;
export const SPONSORS = `This page belongs to a local youth or community group. List the businesses, foundations and agencies it names as sponsors, funders or partners. Return JSON {"facts": [...]}, at most 40. Each: {"kind":"sponsor","name": exactly as written,"who": the group that thanks them,"text": one plain sentence,"quote": the exact passage of the page that has the name, 8 words or more, copied word for word}. Leave out people, vendors of the website, social networks, sports leagues and the group itself.`;
export const PROFILE = `These pages belong to a small nonprofit. Return JSON {"programs":[{"name","what","quote"}],"partners":[{"name","quote"}],"people":[{"name","title","quote"}],"needs":[{"title","why","purpose","quote"}]}. Every quote is copied word for word from the pages. needs: 3 to 6 things its own programs would need money for, inferred from what it says it runs. purpose is one of flag, athletics, scholarships, workforce, event, operating. Do not invent amounts.`;
export const NEARBY = `Name organizations that might give money, sponsorship or in-kind help to the small nonprofit described, and that would not show up in a list of California private foundations: large employers and companies based or operating near it, sports teams and leagues with community programs, sports equipment makers, banks and credit unions, hospitals, and national funders of the kind of work it does. Return JSON {"names":[up to 34 {"name","site": official home page,"why": a few words}]}. Real organizations only. Local employers first, and spread them across industries. Your answer is only a list of places to look: each is checked on its own website before anyone sees it.`;
export const PICK = `You choose the next page to open to answer one research question. Return JSON {"urls":[at most 2, copied exactly from the list],"reason": one short sentence}. Return an empty list if none is likely to answer it.`;
export const SITES = `Return JSON {"sites":[up to 3 https home pages]} for the official website of this organization. Only ones you believe exist. Empty list if unsure.`;
export const JUDGE = `You decide whether one funder is worth a small nonprofit's time today. You get the nonprofit's profile and numbered facts about the funder. Use only those facts, and cite their ids.
Return JSON {
"ratings": {${CRITERIA.map((c) => `"${c.key}"`).join(", ")}: each {"value":"Strong"|"Partial"|"Weak"|"Unknown","reason": one or two sentences,"facts":[ids]}},
"gates":[{"rule": the requirement in a few words,"state":"pass"|"fail"|"unresolved","reason","facts":[ids]}],
"shut":[ids of amount facts for programs this nonprofit could not use],
"program":[the one or two amount facts, "range" or "program_cap", for the program this nonprofit would most likely apply to first. [] if none fits],
"case": two sentences, the strongest honest case for contacting them,
"against": one or two sentences, the strongest reason not to,
"next":[up to 3 {"question","why","topic":"rules"|"size"|"who"|"when"|"history"|"ask"}]
}
How to rate. mission: Strong needs grants or rules aimed at youth sports, girls' sports, or college access for underserved youth; general education alone is Partial. geography: Strong needs grants or rules covering Santa Cruz or Monterey County. warm: Strong needs a documented relationship with the nonprofit itself; a shared grantee or partner is Partial at most; none found is Unknown. size: Strong if a realistic single grant is $10,000 to $150,000, Partial if $2,000 to $10,000. corporate: an employee match or company giving route it could use. flag: money for girls' or women's sports, best if flag football. trades: money for youth careers or trades.
gates: only real requirements that decide whether this nonprofit may apply: place served, type of organization, whether applications are taken, budget or age limits, program area, open dates. pass only when the profile proves it. fail only when a fact rules it out for the whole funder, not for one of several programs. Otherwise unresolved.
next: questions whose answers could change this decision and that a public page could answer. Skip questions only the nonprofit's staff can answer.`;
export const DOSSIER = `You prepare a small nonprofit's founder for a first conversation with one funder. Use only the numbered facts and the profile. Every sentence that states a fact ends with its fact ids in square brackets, like [f3]. Return JSON {
"profile": 3 to 5 sentences on who they are, what they fund, typical size and any recent opening,
"why_now": one sentence, or "" if no fact supports urgency,
"framing": 3 to 5 sentences on how to talk about the nonprofit's work to them, quoting one or two short phrases of the funder's own words in quotation marks,
"need": the title of the one need that fits best,
"ask": {"first": what to ask for in the first contact, "money": a realistic amount or "Ask them first", "basis": why that amount, with fact ids},
"person": {"name","title","why": 2 or 3 sentences on why this person and what to verify} using a named contact fact, or null,
"actions":[3 short steps in order, each starting with a verb],
"unsure":[up to 4 things still not known],
"ideas":[up to 2 {"title","what": two sentences,"builds_on": which current program,"with": names from the list of local groups that could share facilities, coaches or athletes, or [],"effort":"small"|"medium"|"large","costs":[what would need a price quote],"precedent": the closest past grant with its fact id or "","risk"}]
}
Ideas extend something the nonprofit already runs and match what this funder already pays for. Never state a cost, count or date that is not in the facts. Plain words, no hype, no dashes as punctuation.`;
export const CHECK = `You check a briefing against its evidence before a busy person relies on it. Each sentence cites fact ids. Return JSON {"wrong":[{"sentence": copied exactly from the briefing, without changing a character,"why"}]}. List a sentence only if its cited facts do not say it, say something different, or it treats a date before today as still ahead or a closed or not yet announced round as open. Advice and suggestions are fine. Rounding is fine. Empty list if all hold.`;
export const NAMES = `These are search results. Return JSON {"funders":[{"n": result number,"name": the organization that gives the money, exactly as written in the title or text}]}. Only organizations that give grants or sponsorships to nonprofits. Skip recipients, news outlets, directories and government agencies abroad.`;
