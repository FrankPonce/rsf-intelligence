/** Five kinds of opportunity, each judged by its own questions. A free visit is not a grant that failed. No I/O. */
export const KINDS = { funding: "Funding", relationship: "Relationship", inkind: "Goods and help", program: "Joining a program", event: "New event" } as const;
export type Kind = keyof typeof KINDS;
export const JUDGED: Record<Kind, string> = {
  funding: "RSF can apply, the size is worth the work, and the date can be met. A plain request is not marked down for being plain.",
  relationship: "It puts RSF in front of somebody who decides, costs little time, and could lead somewhere.",
  inkind: "It saves RSF a real cost and is easy to say yes to.",
  program: "Something that already runs, a good fit for the young people, and little for RSF to carry.",
  event: "What events like it really kept for small groups, against the hours it takes.",
};
type How = "grant" | "sponsor" | "join" | "host" | "milestone" | "inkind" | "staff" | "invite";
export const kindOf = (how: How): Kind => (({ grant: "funding", sponsor: "funding", milestone: "funding", invite: "relationship", inkind: "inkind", staff: "inkind", join: "program", host: "event" }) as const)[how];
/** Only these are held to a funder's rules about who gets money. */
export const forMoney = (how: How) => ["grant", "sponsor", "milestone"].includes(how);
/** idea, money, mission, lasting, fresh, doable, people, timing, proof. Each row adds up to 100. */
export const WEIGHTS: Record<Kind, [number, number, number, number, number, number, number, number, number]> = {
  funding: [30, 24, 10, 6, 2, 7, 5, 4, 12], relationship: [30, 12, 10, 5, 3, 16, 14, 4, 6], inkind: [32, 8, 12, 4, 4, 14, 8, 4, 14], program: [36, 6, 14, 8, 4, 12, 6, 4, 10], event: [28, 22, 6, 4, 3, 17, 4, 4, 12],
};
const GUEST = /\b(invit(e|es|ed|ing)|guests?|vip|honorary|behind[- ]the[- ]scenes|tour of|meet the|come (and|to) (see|watch))\b/i, SELLS = /\b(ticket(s|ed)?|fundrais\w*|admission|entry fees?|auction|rais(e|es|ing) (money|funds)|proceeds)\b/i;
/** "Come and see our game" was once filed as a new event and thrown out because nobody pays for such a thing. */
export const isVisit = (how: string, text: string, route: string) => how === "host" && !SELLS.test(text) && (GUEST.test(text) || route === "relationship");
