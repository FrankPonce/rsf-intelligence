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

/** Who the email goes to: a person RSF already knows if the next step names one, then a named contact, then the office address. Someone who works at the funder is a contact, however well RSF knows them. */
export function recipient(p: Prospect): To {
  const inside = new Set(p.people.map((x) => x.name)), friend = p.edges.find((e) => e.from_node === "RSF" && e.state !== "declined" && e.to_node !== p.name && !inside.has(e.to_node) && p.action?.text.includes(e.to_node));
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

export type Gift = { to: string; purpose: string; year: string };
/** What research adds to an email: who the reader is to RSF, the idea that fits this funder, what it paid for before, and what RSF really does. */
export type Kit = { reader: string[]; insider: boolean; seat: string | null; target: { name: string; title: string } | null; idea: { title: string; what: string } | null; now: string[]; gifts: Gift[]; them: string[]; rsf: string[] };
export const NO_KIT: Kit = { reader: [], insider: false, seat: null, target: null, idea: null, now: [], gifts: [], them: [], rsf: [] };

const MONTHS = "January February March April May June July August September October November December".split(" "), DATE = new RegExp(`\\b(${MONTHS.join("|")}) (\\d{1,2})(?:st|nd|rd|th)?(?:, (\\d{4}))?\\b`, "g");
/** Says next to every full date whether it has been and gone, so nobody writes about next month in the past tense. */
export const dated = (t: string, today: string) => t.replace(DATE, (m, mo, d, y) => (y ? `${m} (${`${y}-${String(MONTHS.indexOf(mo) + 1).padStart(2, "0")}-${d.padStart(2, "0")}` < today ? "in the past" : "still to come"})` : m));
const said = (t: string) => [...t.matchAll(DATE)].map((m) => `${m[1]} ${+m[2]}`), long = (day: string) => `${MONTHS[+day.slice(5, 7) - 1]} ${+day.slice(8, 10)}, ${day.slice(0, 4)}`;
/** Dates that are still ahead, from the settled rules and the calendar. */
export const ahead = (p: { gates: { day?: string | null; edge?: string | null; whole?: boolean | null }[]; dates: { day: string; label: string }[] }, today: string) => [...new Map([...p.gates.filter((g) => g.day).map((g) => [g.day!, `${g.whole ? `in ${long(g.day!).replace(/ \d+,/, "")}` : long(g.day!)}: ${g.edge === "news" ? "they say more about the next round" : g.edge === "opens" ? "applications open" : "deadline"}`] as const), ...p.dates.map((d) => [d.day, `${long(d.day)}: ${d.label}`] as const)].filter(([d]) => d >= today)).entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 3).map(([, t]) => t);

/** What the foundation does, in sentences that are already true and already written. The first one that fits the idea is used, and one with a date retires after it. */
const PROGRAMS: { fits: RegExp; until?: string; say: string }[] = [
  { fits: /flag football|girls|women/i, until: "2027-01-24", say: "On January 24, 46 athletes from Santa Cruz and Monterey counties play in our third annual Girls Flag Football All-Star Game at Harbor High School." },
  { fits: /college|hbcu|scholar/i, say: "We take local students to tour historically Black colleges, in partnership with Morgan State University." },
  { fits: /./, say: "Our Sunday Sessions give youth, high school and college athletes free speed, agility and leadership training." },
];
/** The one sentence about RSF that suits a topic and is still true today. */
export const aboutFor = (topic: string, today: string) => PROGRAMS.find((x) => x.fits.test(topic) && !(x.until && x.until < today))!.say;
/** Says what a gift was for in the funder's words, with the small word it needs. */
export const purposeOf = (p: string) => { const t = p.trim().replace(/^for /i, "").replace(/[.\s]+$/, ""); return !t ? "" : /^(support|provide|help|fund|promote|expand|build|create|improve|offer|assist|purchase|cover|give)\b(?! (for|of|services|groups))/i.test(t) ? `to ${t[0].toLowerCase()}${t.slice(1)}` : `for ${/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t}`; };
/** The next step was chosen by a person. An idea about some other kind of work stays out of its email and its proposal. */
export const sameWork = (ask: string) => { const kind = (t: string) => ["flag football", "trade|construction|career", "college|hbcu|scholar", "operat", "sunday|training|athlet|fitness", "invit|grant"].filter((k) => new RegExp(k, "i").test(t)), goal = kind(ask); return (t: string) => !goal.length || kind(t).some((k) => goal.includes(k)); };
const WHO = "I'm Reggie Stephens. I played in the NFL, came home to Santa Cruz and started the Reggie Stephens Foundation.";
export type Shape = "partner" | "cold" | "friend";
/** One piece of the email. Code writes the fixed ones. The AI words the others, and each may use its own facts and nothing else. */
export type Part = { fixed: string } | { key: "hook" | "idea" | "ask"; job: string; from: string[] };
export type Brief = { org: string; to: Pick<To, "name" | "role" | "friend">; shape: Shape; kit: Kit; ask: string; step: string; need: string; open: string[]; next: string[]; notes: string[]; today: string };
export type Asked = { shape: Shape; name: string; org: string; days: Set<string>; paragraphs: Part[][]; system: string; user: string; subject: string[] };
export function prompt(p: Prospect, to: To, kit: Kit = NO_KIT, today = new Date().toLocaleDateString("en-CA")): Asked {
  const partner = p.edges.some((e) => e.from_node === "RSF" && e.to_node === p.name && ["documented", "confirmed"].includes(e.state));
  return brief({ org: p.name, to, shape: to.friend ? "friend" : partner ? "partner" : "cold", kit, ask: p.action?.ask || "a short conversation", step: p.action?.text ?? "none", need: p.need ?? "", open: p.gates.filter((g) => g.state !== "pass").map((g) => g.rule), next: ahead(p, today), notes: letterFacts(p).map((f) => f.text), today });
}
/** Lays the email out before any AI sees it: which facts go in, in what order, and which sentences are already written. */
export function brief({ org: named, to, shape, kit, ask, need, next, notes, today }: Brief): Asked {
  const org = named.replace(/,? Inc\.?$/i, ""), long6 = (t: string) => new Set(t.toLowerCase().match(/[a-z]{6,}/g) ?? []), wants = long6(ask), told = long6(`${kit.idea?.title} ${kit.idea?.what}`), same = !!kit.idea && wants.size > 2 && [...wants].filter((w) => told.has(w)).length / wants.size > 0.7;
  const topic = `${kit.idea?.title ?? ""} ${kit.idea ? "" : `${need} ${ask}`}`, about = aboutFor(topic, today), first = (n: string) => n.split(" ")[0], gifts = kit.gifts.slice(0, 2);
  const hook: Part[] = shape !== "cold" && kit.reader.length ? [{ key: "hook", job: `One sentence, at most 30 words, that opens with what ${to.friend ? "you and the reader did together" : `RSF and ${org} have already done together. ${org} is the one that funds, RSF is the one that took part`}. Use the strongest one or two facts. Say "you" and "we". Do not say how anyone felt or what came of it.`, from: kit.reader.slice(0, 3).map((t) => dated(t, today)) }]
    : gifts.length ? [{ key: "hook", job: `One sentence, at most 30 words, that starts with "You" and says plainly that the reader's foundation or company paid for this. Name who got it and what for, in natural words. Do not say that you saw or noticed it, or that it is why you are writing. Pick the one closest to: ${need || kit.idea?.title || ask}.`, from: gifts.map((g) => `${org} funded: ${g.to}. For: ${g.purpose || "not stated"}. Year: ${g.year || "not stated"}.`) }]
    : next.length ? [{ key: "hook", job: "One sentence, at most 25 words, saying this date is why you are writing now.", from: [`${org}: ${next[0]}`] }] : [];
  const plan: Part = { key: "idea", job: `${shape === "friend" ? "Name the project itself, not the conversation about it. " : ""}One or two sentences, at most 45 words, that start with "I'd like to". Say what you would like to try and who it is for. It is a wish: nothing is running, agreed or planned yet. Say "we", not RSF. The sentence before already explains what we do, so name the program without explaining it again, and leave out lists of what it teaches.`, from: kit.idea ? [`${kit.idea.title}: ${kit.idea.what}`] : [`We would like: ${ask}`, ...(need && ![...need.toLowerCase().matchAll(/[a-z]{5,}/g)].some(([w]) => ask.toLowerCase().includes(w)) ? [`What it is for: ${need}`] : [])] };
  // Someone on our side should hear why this funder, not what we do.
  const past = notes.filter((t) => /support|funded|sponsor|backed|donat/i.test(t) && !/\bRSF\b|pending|confirm/i.test(t)).slice(0, 1).map((t) => `${org} in the past: ${t.replace(/\$[\d,.]+[KM]?\s*/g, "")}`); if (shape === "friend" && past.length && "from" in plan) { plan.from.push(...past); plan.job += ` Then say what ${org} did in the past that makes it a fit.`; }
  const paragraphs: Part[][] = shape === "friend"
    ? [[...hook, ...(kit.seat ? [] : [{ fixed: about }])], [plan, { fixed: kit.target ? `The person I want to talk to at ${org} is ${kit.target.name}, ${kit.target.title}.` : `I'm looking for the right person at ${org} to talk to.` }], [{ fixed: kit.target ? `Do you know ${first(kit.target.name)}, or someone there who does? If so, I'll send you two sentences you can forward.` : "Do you know anyone there? If so, I'll send you two sentences you can forward." }]]
    : [[...hook, ...(hook.length ? [] : [{ fixed: WHO }])], [{ fixed: shape === "partner" ? (hook.length ? about : `${WHO} ${about}`) : hook.length ? `${WHO} ${about}` : about }], ...(same || !kit.idea ? [] : [[plan]]), [{ key: "ask", job: "One question, at most 35 words, and nothing else. Ask for what the fact says, as one easy step. If the fact lists several topics or requests, ask for the first one only and leave the rest for later. Use the date only if it helps. Speak to the reader as you: say \"you\", never the name of their organization.", from: [`What to ask: ${ask}`, ...(next[0] ? [`Next date: ${next[0]}`] : [])] }]];
  const parts = paragraphs.flat().filter((x): x is Extract<Part, { key: string }> => "key" in x), given = parts.flatMap((x) => x.from);
  return { shape, name: to.name ? first(to.name) : "", org, days: new Set([...next, about].flatMap(said)), paragraphs, subject: [named, to.name ?? "", topic, about, ...given],
    system: `You fill in the blanks of an email from Reggie Stephens, founder of the Reggie Stephens Foundation (RSF), a small youth nonprofit in Santa Cruz. The rest of the email is already written.
Each blank has a job and its own facts. Use only the facts under that blank. If a fact does not say something, neither do you: no reasons, feelings, results, needs or history of your own.
Write as Reggie, in first person: plain, short, a little warm. The blanks have to read well next to the sentences around them, so do not repeat what those say.
Never use dashes as punctuation, he or she, amounts of money, flattery, or words like excited, passionate, impactful, align, reach out, empower.
Today is ${long(today)}. Never copy the words in brackets after a date.
Return JSON {"subject": string, ${parts.map((x) => `"${x.key}": string`).join(", ")}, "why": string}.
subject: 3 to 8 words that only fit this email, no colon. why: at most 25 words that tell Reggie why this reader, now. Call the reader by name there and use only the same facts.`,
    user: `TO: ${to.name ? `${to.name}, ${to.role}${to.friend ? "" : ` at ${org}`}` : `The grants office at ${org}`}\n\nTHE EMAIL\n${paragraphs.map((x) => x.map((y) => ("key" in y ? `[${y.key}]` : y.fixed)).join(" ")).join("\n\n")}\n\n${parts.map((x) => `[${x.key}]\nJob: ${x.job}\nFacts:\n${x.from.map((f) => `- ${f}`).join("\n")}`).join("\n\n")}` };
}
/** Puts the pieces together in the order code chose. */
export const assemble = (q: Asked, o: Record<string, unknown>) => q.paragraphs.map((x) => x.map((y) => ("key" in y ? tidy(headless(String(o[y.key] ?? ""), q.name)) : y.fixed)).filter(Boolean).join(" ")).filter(Boolean).join("\n\n");
const STALE = /hope this (email |note )?finds|reach(ing|ed)? out|exploring an idea|thought of you|\bexcited\b|passionate|impactful|\balign(s|ed|ment)?\b|synerg|partnership opportunit|make a difference|pick your brain|value your read|specifically because|caught my (eye|attention)|kept thinking|since then|(has|have) grown|tells me you|the same footing/i;
/** Takes off a greeting the writer added anyway, so nobody is greeted twice. */
export const headless = (body: string, name: string) => { const t = body.trim().replace(new RegExp(`^(?:(?:hi|hello|dear)\\b[^,\\n]*,|${name ? name.replace(/[^\p{L}'-]/gu, "") : "(?!)"},)\\s*`, "iu"), ""); return t && t[0].toUpperCase() + t.slice(1); };
/** What is wrong with the filled-in blanks, in words the writer can act on. Each one is held to its own facts, so a true name in the wrong place is caught too. */
export function faults(o: Record<string, unknown>, q: Asked): string[] {
  const out: string[] = [], text = (k: string) => (typeof o[k] === "string" ? tidy(o[k] as string) : ""), subject = text("subject"), fair = "Reggie Stephens Foundation RSF Santa Cruz 20 minutes";
  if (!subject || subject.split(/\s+/).length > 10) out.push("subject: write 3 to 8 words"); const odd = invented([...q.subject, fair].join("\n"), subject); if (odd.length) out.push(`subject: take out ${odd.join(", ")}`);
  for (const x of q.paragraphs.flat()) { if (!("key" in x)) continue; const t = text(x.key), say = (w: string) => out.push(`${x.key}: ${w}`); if (!t) { say("it is missing"); continue; }
    const made = invented([...x.from, x.job, fair, q.name].join("\n"), t), dull = t.match(STALE) ?? t.match(/\bempower\w*/), n = t.split(/\s+/).length, asks = (t.match(/\?/g) ?? []).length, late = said(t).filter((d) => !q.days.has(d));
    if (made.length) say(`take out ${made.slice(0, 6).join(", ")}, which its facts do not say`); if (dull) say(`"${dull[0]}" is a stock phrase, say the real thing`); if (n > 55) say(`${n} words is too long`); if (late.length) say(`${late.join(" and ")} is not a date ahead`);
    if (x.key === "ask" ? asks !== 1 || !t.endsWith("?") : asks) say(x.key === "ask" ? "write exactly one question and nothing after it" : "no questions here"); if (x.key === "idea" && !/^(I'd|I would|We'd|We would) like to\b/.test(t)) say(`start with "I'd like to"`);
    if (/\$\s?\d/.test(t)) say("leave money amounts out"); if (/\b(he|she|him|her|his|hers)\b/i.test(t)) say("use the name or they, never he or she"); if (/\bour founder\b|\bReggie Stephens (is|was|has|played|spoke)\b/i.test(t)) say("Reggie is the writer, so say I");
    if (q.shape !== "friend" && q.name.length > 2 && new RegExp(`\\b${q.name}\\b`).test(t)) say("you are writing to this person, so say you, not their name"); if (x.key === "ask" && t.includes(q.org)) say(`say you, not ${q.org}`); }
  const why = text("why"); if (/\b(he|she|him|her|his|hers)\b/i.test(why) || STALE.test(why)) out.push("why: plain words, and never he or she");
  return out;
}

/** Voice comes last, once every fact is in place. The writer sees the finished email and nothing else, so there is nothing to make up from. */
export const POLISH = `You are given a finished email from Reggie Stephens, a former NFL player who runs a small youth nonprofit in Santa Cruz. Every fact in it is right, but it reads like a form. Rewrite it so it sounds like Reggie typed it in one go to one person: plain, warm, direct, sentences that lead into each other.
You may join, split and reorder sentences and drop repeated words. Link the opening line to why it matters for this email, using only what the email already says.
Keep every name, date, number and program, keep the same request, and keep it a wish where it is a wish. Add no fact, reason, feeling, result or history. Do not say how the reader feels or what they believe. Say "you" for the reader's organization.
Two to four short paragraphs with a blank line between them, exactly one question, and it goes in the last paragraph. No greeting, no sign-off, no thank you, no dashes as punctuation, no he or she, no buzzwords, no flattery.
Return JSON {"body": string}.`;
/** What the smoothing changed that it should not have: anything new, and anything lost. */
export function drift(from: string, to: string, q: Pick<Asked, "days" | "org">): string[] {
  const out: string[] = [], made = invented(`${from}\n${q.org}`, to), lost = invented(to, from).filter((w) => !/^(RSF|Foundation|Stephens|Reggie)$/i.test(w) && !q.org.includes(w)), dull = to.match(STALE), n = to.split(/\s+/).length;
  if (made.length) out.push(`You added ${made.slice(0, 5).join(", ")}`); if (lost.length) out.push(`You lost ${lost.slice(0, 5).join(", ")}`); if (dull) out.push(`"${dull[0]}" is a stock phrase`);
  if ((to.match(/\?/g) ?? []).length !== 1 || !to.trim().split(/\n\s*\n/).at(-1)!.includes("?")) out.push("Ask exactly one question, in the last paragraph"); if (/\b(he|she|him|her|his|hers)\b/i.test(to)) out.push("Never he or she"); if (n > 150 || n < 35) out.push(`${n} words is the wrong length`); if (/\b(our founder|Reggie Stephens (is|was|has|runs))\b/i.test(to)) out.push("Reggie is the writer, so say I");
  if (to.split(/(?<=[.!?])\s+|\n+/).some((x) => said(x).some((d) => q.days.has(d)) && /\b(drew|brought|played|was held|took place)\b(?! in the NFL)/i.test(x))) out.push("That date is still ahead, so no past tense");
  return out;
}
/** A second reader who only looks for things nobody recorded: a feeling given to the reader, a reason, an order of events. */
export const PROOF = `You check the filled-in blanks of an email against the facts given for them. The sentences already written are checked and true. List every phrase in the email that states something as true about a person, an organization, the foundation, the young people or an event, and that the notes do not say or clearly imply. Look hardest at: why something happened, what someone felt, thinks or did, how things are changing, what order things happened in, what the young people need or do now, and an idea told as if it is already running.
Do not list: requests, offers, wishes, plans said as "I'd like to", simple rewording of a note, dates or places given in the notes, or the writer's opinion.
Return JSON {"unsupported": [{"phrase": string, "why": string}]}. An empty list is the normal result for a careful email.`;
const WORDS = "two three four five six seven eight nine ten eleven twelve dozen dozens hundred hundreds thousand thousands million percent".split(" ");
const OK = new Set("i i'm i'd i've i'll it's that's we're we've we'd we'll you're you've there's here's rsf a an the and or but for from with to in on at of by as if so our we us my me you your they their it this that these those what who when where how why would could can may is are was do does have has hi hello thank thanks help next first new youth grant grants call meeting question about before after".split(" ")), flat = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'").toLowerCase();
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
