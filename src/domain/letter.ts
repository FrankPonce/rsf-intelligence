import type { Prospect } from "@/db/queries";

/** What RSF says about itself in public. Letters may use these and nothing else about RSF. */
export const ABOUT = { url: "https://reggiestephens.org/", checked: "2026-12-22", facts: [
  "Reggie Stephens is a former NFL player who came home to Santa Cruz and founded the Reggie Stephens Foundation in 2018.",
  "The foundation works with young people through sports, arts, education and culture.",
  "Sunday Sessions are free and open to local youth.",
  "The third annual Girls Flag Football All-Star Game is January 24, 2027 at Harbor High School, with 46 athletes from Santa Cruz and Monterey counties.",
  "The foundation has a partnership with Morgan State University.",
  "The foundation runs scholarship programs, separate from the Morgan State partnership.",
] };
export type To = { name: string | null; role: string | null; email: string | null; friend: boolean };
export type Letter = { subject: string; body: string; why: string };
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;

/** Who the email goes to: a person RSF already knows if the next step names one, then a named contact, then the office address. */
export function recipient(p: Prospect): To {
  const friend = p.edges.find((e) => e.from_node === "RSF" && e.state !== "declined" && e.to_node !== p.name && p.action?.text.includes(e.to_node));
  if (friend) return { name: friend.to_node, role: "Someone RSF knows", email: null, friend: true };
  const named = p.people.find((x) => p.action?.text.includes(x.name)) ?? p.people.find((x) => EMAIL.test(x.channel ?? "")) ?? p.people[0];
  if (named) return { name: named.name, role: named.title, email: named.channel?.match(EMAIL)?.[0] ?? null, friend: false };
  return { name: null, role: "Grants office", email: p.claims.find((c) => c.field === "contacts" && c.audience !== "confidential")?.text.match(EMAIL)?.[0] ?? null, friend: false };
}
/** Research a letter may lean on. Staff notes, contact lists, guessed introductions and anything confidential or out of date stay out. */
export const letterFacts = (p: Prospect) => p.claims.filter((c) => ["funds", "opening", "precedent", "web"].includes(c.field) && c.audience !== "confidential" && !c.stale).map((c) => ({ id: c.id, revision: c.revision, text: c.text.replace(/\s+/g, " ").trim() }));
export const checksFor = (p: Prospect) => [...(p.action?.caution ? [p.action.caution] : []), ...p.gates.filter((g) => g.state !== "pass").map((g) => `Still open: ${g.rule}.`)];

const hello = (to: To) => (to.name ? `Hi ${to.name.split(" ")[0]},` : "Hello,"), BYE = "Thank you,\nReggie Stephens\nReggie Stephens Foundation";
export const wrap = (to: To, body: string) => `${hello(to)}\n\n${body.trim()}\n\n${BYE}`;
/** Works without any AI: a short, plain letter made only of recorded words. */
export function plain(p: Prospect, to: To): Letter {
  const ask = (p.action?.ask ?? "").replace(/\.$/, ""), low = ask ? ask[0].toLowerCase() + ask.slice(1) : "a short conversation";
  return { subject: `Reggie Stephens Foundation and ${p.name}`, why: "", body: `I'm Reggie Stephens. I came home to Santa Cruz and founded the Reggie Stephens Foundation in 2018 to work with young people through sports, arts, education and culture.\n\n${to.friend ? `I'm hoping to connect with ${p.name}, and I thought of you. What I'd like to ask them for: ${low}.` : `I'd like to ask for ${low}.`}\n\nIs there a good time to talk?` };
}

export function prompt(p: Prospect, to: To) {
  const facts = letterFacts(p).map((f) => f.text), about = ABOUT.facts, who = to.friend ? `${to.name}, someone the foundation already knows. The email asks this person for help reaching ${p.name}. Do not write as if the reader works at ${p.name}. Ask whether they know someone there who could make a first conversation possible. This person knows the founder, so do not introduce yourself or say how you know each other.` : `${to.name ? `${to.name}, ${to.role}` : "the grants office"} at ${p.name}`;
  const partner = p.edges.some((e) => e.from_node === "RSF" && e.to_node === p.name && ["documented", "confirmed"].includes(e.state)), open = p.gates.filter((g) => g.state !== "pass").map((g) => g.rule);
  const source = [p.name, to.name ?? "", to.role ?? "", p.action?.text ?? "", p.action?.ask ?? "", p.need ?? "", ...facts, ...about].join("\n");
  return { source, system: `You write short emails for a small youth nonprofit. Write as its founder, in first person, warm and direct, like a busy person who means it.
Return JSON: {"subject": string, "body": string, "why": string}.
body: 80 to 130 words, two or three short paragraphs separated by a blank line. No greeting and no sign-off, those are added later. Say who you are in one sentence, why this reader in particular, then one clear request.
why: one sentence of at most 25 words telling the founder why this funder is worth contacting.
subject: at most 8 words, specific, no colon.
Use only the facts given. Never add a number, name, date, result, amount, promise or shared history that is not in them. Research notes are rough: turn them into natural sentences, and leave out anything unclear, internal or marked to confirm or verify. Do not state an amount of money you want.
Anything listed under "Not settled" is undecided: never write that it is true, planned or promised. A project that depends on it is an idea you are exploring.
If a fact about the foundation answers what this funder looks for, such as the county it serves, use that fact.
Say nothing about the reader's duties beyond their title.
Do not use dashes as punctuation, buzzwords, flattery, or phrases like "I hope this finds you well", "reaching out", "specifically because", "excited", "passionate", "impactful", "I'd value your read". Do not end with a thank you.`,
    user: `Reader: ${who}\nWhat to ask for: ${p.action?.ask ?? "a short conversation"}\nNext step on file: ${p.action?.text ?? "none"}${partner ? `\nThe foundation and ${p.name} have already worked together, so open with that instead of a long introduction.` : ""}${open.length ? `\nNot settled: ${open.join("; ")}` : ""}\nWhat it would support: ${p.need ?? "not decided"}\n\nResearch notes about ${p.name}:\n${facts.map((f) => "- " + f).join("\n") || "- none"}\n\nAbout the foundation:\n${about.map((f) => "- " + f).join("\n")}` };
}

const WORDS = "two three four five six seven eight nine ten eleven twelve dozen dozens hundred hundreds thousand thousands million percent".split(" ");
const OK = new Set("i i'm i'd i've i'll rsf a an the and or but for from with to in on at of by as if so our we us my me you your they their it this that these those what who when where how why would could can may is are was do does have has hi hello thank thanks help next first new youth grant grants call meeting question about before after".split(" ")), flat = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'").toLowerCase();
/** Numbers and names in the wording that the facts do not contain. A model that invents one gets sent back. */
export function invented(source: string, text: string): string[] {
  const src = flat(source), words = new Set(src.match(/[a-z][a-z'-]*/g) ?? []), nums = new Set((src.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, "").replace(/,/g, ""))), out = new Set<string>();
  for (const n of text.match(/\d[\d,.]*/g) ?? []) if (!nums.has(n.replace(/[,.]+$/, "").replace(/,/g, ""))) out.add(n);
  for (const w of flat(text).match(/[a-z]+/g) ?? []) if (WORDS.includes(w) && !words.has(w)) out.add(w);
  for (const s of text.replace(/\u2019/g, "'").split(/(?<=[.!?:])\s+|\n+/)) for (const m of s.matchAll(/[A-Z][\p{L}'-]*/gu)) {
    const w = flat(m[0]).replace(/'s$/, ""), first = m.index === 0 && !/^[A-Z][\p{L}'-]*\s+[A-Z]/u.test(s);
    if (!first && /(^|[^\p{L}])$/u.test(s.slice(0, m.index)) && !OK.has(w) && !words.has(w) && !words.has(w + "'s")) out.add(m[0]);
  }
  return [...out];
}
export const tidy = (s: string) => s.replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/[ \t]+\n/g, "\n").trim();
