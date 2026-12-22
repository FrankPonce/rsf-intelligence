import type { Find } from "@/db/intel";
/** RSF's own photos, matched to what a funder could pay for. */
export const findPhoto = (f: Pick<Find, "ratings" | "dossier" | "key">) => { const t = `${f.dossier?.need ?? ""} ${f.dossier?.ideas.map((x) => x.title).join(" ") ?? ""}`.toLowerCase(); return /flag/.test(t) ? "flag" : /college|scholar|hbcu|tutor|educat/.test(t) ? "coaching" : /art|music/.test(t) ? "team" : /basket/.test(t) ? "dunk" : ["training", "champions", "player", "team"][f.key.charCodeAt(f.key.length - 1) % 4]; };
/** The same idea for a row of them, without showing one photo twice. */
export const photoRow = (fs: Pick<Find, "ratings" | "dossier" | "key">[]) => { const used: string[] = []; for (const f of fs) { const p = findPhoto(f); used.push(used.includes(p) ? ["training", "team", "coaching", "dunk", "player", "champions"].find((x) => !used.includes(x)) ?? p : p); } return used; };
