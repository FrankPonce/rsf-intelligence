/** The first full thought of a longer reason, short enough to read from the back of a room. */
export function inBrief(t: string, max = 170) {
  const s = t.replace(/\s+/g, " ").trim().replace(/\bthis nonprofit\b/gi, "RSF"); if (!s) return "";
  const cut = [...s.matchAll(/[:;]\s|\.\s+(?=[A-Z])|,\s(?=(?:and (?:its|this|a|RSF)|so|matching|including|which|with)\b)/g)].map((m) => m.index).find((i) => i >= 45) ?? s.length, line = s.slice(0, cut).replace(/[.,:;]+$/, "");
  return line.length > max ? "" : line + ".";
}
/** RSF's own photos: what each one shows, who it involves and where it was taken. `aim` is where the people stand, so a narrow cut keeps them. */
export type Photo = { file: string; caption: string; aim: string; about: RegExp; who?: RegExp; town?: RegExp };
export const PHOTOS: Photo[] = [
  { file: "warriors", caption: "RSF girls at Women's Empowerment Night, March 2026", aim: "24% 50%", about: /girl|operat|general|basket/, who: /community foundation santa cruz/, town: /santa cruz|aptos/ },
  { file: "school", caption: "Cesar Chavez Middle School, Watsonville, February 2026", aim: "47% 50%", about: /trade|career|mentor|college|scholar|school|stem|educat/, town: /watsonville/ },
  { file: "trophy", caption: "Monterey County wins the RSF girls All-Star game, January 2026", aim: "36% 50%", about: /flag|girl/, town: /monterey/ },
  { file: "salinas", caption: "Girls flag football camp, Salinas, June 2026", aim: "50% 50%", about: /flag|girl/, town: /salinas/ },
  { file: "flag", caption: "RSF girls flag football", aim: "37% 50%", about: /flag|girl/ },
  { file: "training", caption: "Free training at Sunday Sessions", aim: "44% 50%", about: /fitness|training|athlet|health|sunday/ },
  { file: "coaching", caption: "Coaching at Sunday Sessions", aim: "72% 50%", about: /mentor|coach|youth/ },
  { file: "dunk", caption: "RSF All-Star basketball", aim: "50% 40%", about: /basket/ },
  { file: "team", caption: "RSF athletes and coaches", aim: "46% 50%", about: /operat|general|youth|sport/ },
  { file: "champions", caption: "RSF athletes and coaches", aim: "52% 50%", about: /team|sport/ },
];
/** The photo that belongs beside a funder: one it took part in, then the program it could pay for, then its own town. None shows twice while others are left. */
export function photoFor(p: { name: string; need: string; place: string }, used: string[]): Photo {
  const need = p.need.toLowerCase(), name = p.name.toLowerCase(), town = p.place.toLowerCase(), score = (x: Photo) => (x.who?.test(name) ? 8 : 0) + (x.about.test(need) ? 4 : 0) + (x.town?.test(town) ? 2 : 0) - (used.includes(x.file) ? 20 : 0);
  const best = PHOTOS.reduce((a, b) => (score(b) > score(a) ? b : a)); used.push(best.file); return best;
}
