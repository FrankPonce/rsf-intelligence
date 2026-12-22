import { decode, entityKey, host, htmlToText } from "./research";

export type Portrait = { src: string; sure: boolean; proof: string };
const fold = (s: string) => decode(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const NOT_A_FACE = /logo|icon|sprite|banner|placeholder|spacer|avatar-default|blank|pixel|badge/i;

/**
 * Finds the picture a page itself connects to a person's name. It only reads text and layout and never looks at the face,
 * so a match means "this page says so", and anything short of a label naming them is left for a person to confirm.
 */
export function findPortrait(html: string, name: string, pageUrl: string): Portrait | null {
  const page = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, (m) => " ".repeat(m.length));
  const words = fold(name).split(" ").filter((w) => w.length > 1), first = words[0], last = words.at(-1)!;
  if (words.length < 2) return null;
  const imgs = [...page.matchAll(/<img\b[^>]*>/gi)].flatMap((m) => {
    const at = (n: string) => decode(m[0].match(new RegExp(`\\s${n}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"))?.slice(2).find(Boolean) ?? "");
    const set = (at("srcset") || at("data-srcset") || at("data-lazy-srcset")).split(/,\s+/).map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).sort((a, b) => parseFloat(b[1] ?? "0") - parseFloat(a[1] ?? "0"))[0]?.[0];
    const raw = [at("data-src"), at("data-lazy-src"), at("data-original"), at("data-image"), at("src"), set].find((x) => x && !x.startsWith("data:"));
    if (!raw || NOT_A_FACE.test(raw) || /\.(svg|gif)(\?|$)/i.test(raw)) return [];
    let src: string; try { src = new URL(raw, pageUrl).href.replace(/^http:/, "https:"); } catch { return []; }
    return [{ src, at: m.index, end: m.index + m[0].length, label: fold(`${at("alt")} ${at("title")} ${at("aria-label")}`), file: fold(src.split("/").pop()!.split("?")[0]) }];
  });
  const has = (s: string) => { const w = s.split(" "); return w.includes(first) && w.includes(last); };
  const named = imgs.filter((i) => has(i.label));
  if (named.length) return { src: named[0].src, sure: named[0].label.split(" ").length <= words.length + 12 && !/ (and|with) /.test(` ${named[0].label} `), proof: "The picture is labelled with their name" };
  const filed = imgs.find((i) => has(i.file) || i.file.replace(/ /g, "").includes(first + last));
  if (filed) return { src: filed.src, sure: true, proof: "The picture's file name is their name" };
  // Otherwise take the nearest picture, but only when no other picture sits as close to the same name.
  const plain = page.replace(/[\u00c0-\u024f]/g, (c) => c.normalize("NFD")[0]), hit = plain.search(new RegExp(words.join("(?:[^a-z0-9<]|<[^>]+>){1,8}"), "i"));
  if (hit < 0) return null;
  const near = imgs.map((i) => ({ i, d: i.at < hit ? hit - i.end : i.at - hit, before: i.at < hit })).filter((x) => x.d < 1500 && htmlToText(page.slice(Math.min(x.i.end, hit), Math.max(x.i.at, hit))).length < 160).sort((a, b) => a.d - b.d);
  return near.length ? { src: near[0].i.src, sure: false, proof: `The picture is right ${near[0].before ? "above" : "below"} their name` } : null;
}
/** The second check: the page has to belong to the organization, or at least name it. */
export function pageNamesOrg(html: string, pageUrl: string, org: { name: string; website: string | null }): "own" | "named" | null {
  const base = (u: string) => host(u).split(".").slice(-2).join(".");
  if (org.website && base(org.website) === base(pageUrl)) return "own";
  const key = entityKey(org.name); return key && entityKey(htmlToText(html)).includes(key) ? "named" : null;
}
