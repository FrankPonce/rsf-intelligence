import { memo } from "./memo";
import { decode, host, htmlToText } from "@/domain/research";
import { checkUrl, fetchPublic, SourceError } from "@/research/fetch";

export type Link = { url: string; text: string };
export type Page = { url: string; text: string; links: Link[]; pdf: boolean; read: string };
const TYPES = /^(text\/(html|plain)|application\/(xhtml\+xml|pdf))/i, last = new Map<string, Promise<void>>(), rules = new Map<string, Promise<string[]>>();
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** One request at a time per site, a second apart. */
export async function turn<T>(h: string, f: () => Promise<T>): Promise<T> { const before = last.get(h) ?? Promise.resolve(); let free!: () => void; last.set(h, new Promise((r) => (free = r))); await before; try { return await f(); } finally { setTimeout(free, 1000); } }

/** What the site asks robots not to read. A site without the file allows everything. */
export function robots(t: string): string[] {
  const out: string[] = []; let on = false, naming = false;
  for (const l of t.split(/\r?\n/)) { const m = l.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue; const k = m[1].toLowerCase(); if (k === "user-agent") { on = (naming && on) || m[2] === "*"; naming = true; } else { naming = false; if (on && (k === "disallow" || k === "allow") && m[2]) out.push((k === "allow" ? "+" : "-") + m[2]); } }
  return out;
}
export function allowed(list: string[], path: string) {
  let best = 0, ok = true;
  for (const r of list) { const p = r.slice(1), re = new RegExp("^" + p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\?\$$/, "$")); if (p.length >= best && re.test(path)) { best = p.length; ok = r[0] === "+"; } }
  return ok;
}
const linksOf = (html: string, base: string): Link[] => {
  const seen = new Set<string>(), out: Link[] = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const h = m[1].match(/href\s*=\s*["']?([^"'\s>]+)/i)?.[1]; if (!h || /^(#|mailto:|tel:|javascript:)/i.test(h)) continue;
    let u: URL; try { u = new URL(decode(h), base); } catch { continue; } u.hash = ""; if (u.protocol === "http:") u.protocol = "https:";
    if (u.protocol !== "https:" || seen.has(u.href)) continue; seen.add(u.href);
    const alt = [...m[2].matchAll(/\balt\s*=\s*"([^"]+)"/gi)].map((a) => a[1]).join(" "), title = m[1].match(/(?:title|aria-label)\s*=\s*"([^"]+)"/i)?.[1] ?? "";
    out.push({ url: u.href, text: decode((m[2].replace(/<[^>]+>/g, " ").trim() || alt || title)).replace(/\s+/g, " ").trim().slice(0, 90) });
  }
  return out;
};
const cache = new Map<string, Promise<Page>>();
/** Every page that could not be read and why, so nobody has to guess whether a site said no or was only slow. */
export const missed = new Map<string, string>();
export const BLANK = 150;
/** Slow, or not found under this exact name. A refusal is an answer and is never tried another way. */
const away = (e: unknown) => e instanceof SourceError && (e.retry || /no longer exists/.test(e.message));
export const swap = (url: string) => { const u = new URL(url); if (!/^(www\.)?[^.]+\.[^.]+$/.test(u.hostname)) return null; u.hostname = u.hostname.startsWith("www.") ? u.hostname.slice(4) : "www." + u.hostname; return u.href; };
export let fetched = 0;
export function readPage(raw: string): Promise<Page> {
  const url = checkUrl(raw.replace(/^http:/i, "https:")).href; if (!cache.has(url)) { const p = memo("page", url, () => load(url)).catch((e) => { const o = away(e) && swap(url); if (!o) throw e; return memo("page", o, () => load(o)).catch(() => { throw e; }); }); cache.set(url, p); p.then((x) => { if (x.text.length < BLANK) missed.set(url, "almost no readable text"); else missed.delete(url); }, (e) => { missed.set(url, (e as Error).message); if (away(e)) setTimeout(() => cache.delete(url), 90_000).unref?.(); }); } return cache.get(url)!;
}
async function load(url: string): Promise<Page> {
  const u = new URL(url), h = u.hostname;
  if (!rules.has(h)) rules.set(h, turn(h, () => fetchPublic(`https://${h}/robots.txt`, { old: true })).then((r) => robots(r.body), () => []));
  if (!allowed(await rules.get(h)!, u.pathname + u.search)) throw new SourceError("The site asks robots not to read this page.");
  const r = await turn(h, async () => { fetched++; try { return await fetchPublic(url, { types: TYPES, old: true, max: /\.pdf$/i.test(u.pathname) ? 25_000_000 : 6_000_000, headers: { accept: "text/html,application/pdf;q=0.9" } }); } catch (e) { if (!(e instanceof SourceError && e.retry)) throw e; await sleep(3000); return fetchPublic(url, { types: TYPES, old: true, max: /\.pdf$/i.test(u.pathname) ? 25_000_000 : 6_000_000, headers: { accept: "text/html,application/pdf;q=0.9" } }); } });
  const read = new Date().toISOString().slice(0, 10);
  if (/pdf/i.test(r.type)) { const { extractText, getDocumentProxy } = await import("unpdf"), t = await extractText(await getDocumentProxy(new Uint8Array(r.raw)), { mergePages: false }); return { url: r.url, text: t.text.slice(0, 40).map((x) => x.replace(/[ \t]+/g, " ")).join("\n").trim(), links: [], pdf: true, read }; }
  const html = r.raw.toString("utf8"); return { url: r.url, text: htmlToText(html), links: linksOf(html, r.url), pdf: false, read };
}

export type Topic = "rules" | "size" | "when" | "who" | "history" | "sponsors" | "donors" | "about";
const WANT: Record<Topic, RegExp> = {
  rules: /grant|apply|application|eligib|guideline|funding|fund(s|ing)\b|criteria|how.to|faq|priorit|what.we|program|donation.request|sponsorship/i,
  size: /grant|award|recipient|grantee|amount|guideline|faq|report|impact|sponsorship/i,
  when: /deadline|apply|application|cycle|calendar|timeline|dates|grant|news/i,
  who: /staff|team|board|contact|people|leadership|trustee|director|about/i,
  history: /grantee|recipient|award|past|recent|impact|stories|news|report|partner|communit/i,
  sponsors: /sponsor|partner|supporter|donor|funder|thank|support/i,
  donors: /donor|supporter|honou?r.roll|thank|(annual|impact).?reports?|giving.(circle|societ)|benefactor|philanthrop|our.sponsors|gala|major.gift/i,
  about: /about|mission|program|what.we|who.we|event|partner|team|story/i,
};
/** Same-site links that look able to answer the question, best first. */
export function promising(links: Link[], topic: Topic, base: string, n: number, skip: Set<string>): Link[] {
  const d = host(base), seen = new Set<string>();
  return links.filter((l) => host(l.url) === d && !skip.has(l.url) && !/\.(jpe?g|png|gif|svg|webp|zip|mp4|ics|docx?|xlsx?)(\?|$)|\/(login|cart|donate|tag|category|feed|wp-json)\b/i.test(l.url))
    .map((l) => ({ l, s: (WANT[topic].test(l.text) ? 3 : 0) + (WANT[topic].test(decodeURIComponentSafe(new URL(l.url).pathname)) ? 2 : 0) - new URL(l.url).pathname.split("/").length * 0.2 })).filter((x) => x.s > 1).sort((a, b) => b.s - a.s)
    .filter((x) => { const k = x.l.url.replace(/[/?]+$/, ""); return !seen.has(k) && !!seen.add(k); }).slice(0, n).map((x) => x.l);
}
/** The pages where asking for money starts: a grants page, then each program it lists. News and lists of past winners do not count. */
export function doors(links: Link[], base: string | string[], skip: Set<string>, n: number): Link[] {
  const all = [base].flat(), d = host(all[0]).split(".").slice(-2).join("."), gates = all.map((u) => new URL(u).pathname.replace(/\/$/, "")).filter((p) => p.length > 1 && /grant|fund|giv|appl/i.test(p)), key = (u: string) => u.replace(/[/?]+$/, ""), seen = new Set([...skip].map(key));
  return links.filter((l) => host(l.url).split(".").slice(-2).join(".") === d && !/\.(jpe?g|png|gif|svg|webp|zip|mp4|ics|docx?|xlsx?)(\?|$)/i.test(l.url)).map((l) => {
    const p = new URL(l.url).pathname, path = decodeURIComponentSafe(p).replace(/[-_/.]+/g, " "), both = `${l.text} ${path}`, child = gates.some((at) => p.startsWith(at + "/"));
    if (/\b(news|blog|press|careers?|jobs?|login|log in|sign in|awarded|recipients?|grantees?|winners?|annual report|donate|gift|stories|events?|admissions?|scholarship recipients)\b/i.test(both)) return { l, s: 0 };
    return { l, s: (/\bgrants?\b/i.test(l.text) ? 4 : 0) + (/\bgrants?\b/i.test(path) ? 2 : 0) + (/\b(funding|sponsorship|donation|charitable|community giving|in kind)\b/i.test(both) ? 2 : 0) + (/\b(appl(y|ication)|request|guidelines?|eligib\w+|how to)\b/i.test(both) ? 2 : 0) + (child ? 3 : 0) + (/youth|sport|player|girls|athlet|communit|nonprofit/i.test(l.text) ? 0.5 : 0) - p.split("/").length * 0.1 };
  }).filter((x) => x.s >= 3).sort((a, b) => b.s - a.s).filter((x) => { const k = key(x.l.url); return !seen.has(k) && !!seen.add(k); }).slice(0, n).map((x) => x.l);
}
const decodeURIComponentSafe = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
