import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import net from "node:net";

/** Gives up in plain words. `retry` marks trouble that may clear on its own. */
export class SourceError extends Error { constructor(message: string, public retry = false, public waitMs = 30_000) { super(message); } }

const bad = new net.BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const) bad.addSubnet(a, n, "ipv4");
// Only globally routed IPv6 (2000::/3) is allowed, minus ranges that wrap or tunnel IPv4 addresses.
const good6 = new net.BlockList(); good6.addSubnet("2000::", 3, "ipv6");
const bad6 = new net.BlockList(); for (const [a, n] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) bad6.addSubnet(a, n, "ipv6");
export const isPublic = (ip: string) => (net.isIPv4(ip) ? !bad.check(ip, "ipv4") : net.isIPv6(ip) && good6.check(ip, "ipv6") && !bad6.check(ip, "ipv6"));
/** Sites that need someone's personal login. Paste what you read there as a note instead. */
const LOGIN = /(^|\.)(linkedin|facebook|instagram|x|twitter|tiktok)\.com$/;

export function checkUrl(raw: string) {
  let u: URL; try { u = new URL(raw); } catch { throw new SourceError("That is not a web address."); }
  if (u.protocol !== "https:") throw new SourceError("Only https pages can be read.");
  if (u.username || u.password || (u.port && u.port !== "443")) throw new SourceError("That address is not allowed.");
  if (LOGIN.test(u.hostname)) throw new SourceError("This site needs a personal login, so the app does not read it. Add what you saw as a note.");
  const h = u.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(h) ? !isPublic(h) : !h.includes(".") || /\.(local|internal|localhost|home|lan)$/.test(h)) throw new SourceError("That address is not on the public web.");
  return u;
}
/** The address is checked at the moment of connecting, so a name cannot resolve somewhere else afterwards. */
const lookup: net.LookupFunction = (name, opts, cb) => dns.lookup(name, { ...opts, all: true }, (e, list) => {
  if (e) return cb(e, "", 4);
  if (!list.length || list.some((a) => !isPublic(a.address))) return cb(Object.assign(new Error("private address"), { code: "EPRIVATE" }), "", 4);
  return (opts as { all?: boolean }).all ? (cb as unknown as (e: null, l: dns.LookupAddress[]) => void)(null, list) : cb(null, list[0].address, list[0].family);
});

/** Sent from https to the very same page on http: that site only works on http. Anywhere else, https gets the first try. */
export function follow(u: URL, to: string, old: boolean, bare: boolean) { const next = new URL(to, u), plain = old && next.protocol === "http:"; if (plain || bare) next.protocol = "https:"; return { href: next.href, bare: plain && next.href === u.href }; }
export type Got = { url: string; type: string; body: string; raw: Buffer };
/** What kind of file is wanted still counts after a redirect. Anything else in the headers was meant for the first address only. */
export const carry = (h?: Record<string, string>) => (h?.accept ? { accept: h.accept } : undefined);
export async function fetchPublic(raw: string, o: { json?: unknown; headers?: Record<string, string>; types?: RegExp; max?: number; old?: boolean } = {}, hops = 0, bare = false): Promise<Got> {
  // A few small foundations never set up https. Their public pages are read over plain http, only after https has failed, and never with a body.
  const u = checkUrl(raw), to = bare ? new URL(`http://${u.host}${u.pathname}${u.search}`) : u, body = o.json === undefined ? undefined : JSON.stringify(o.json);
  const r = await new Promise<{ status: number; to?: string; type: string; raw: Buffer; wait: number }>((ok, no) => {
    const req = (bare ? http : https).request(to, { method: body ? "POST" : "GET", lookup, agent: false, headers: { "user-agent": "research-workspace/1.0", accept: o.max ? "image/*" : "text/html,application/json;q=0.9,text/plain;q=0.8", "accept-encoding": "identity", ...(body ? { "content-type": "application/json", "content-length": Buffer.byteLength(body) } : {}), ...o.headers } }, (res) => {
      const status = res.statusCode ?? 0, type = String(res.headers["content-type"] ?? ""), wait = Number(res.headers["retry-after"]) * 1000 || 30_000, done = (raw: Buffer) => ok({ status, to: res.headers.location, type, raw, wait });
      if (status !== 200) { res.resume(); return done(Buffer.alloc(0)); }
      if (!(o.types ?? /^(text\/(html|plain)|application\/xhtml\+xml)/i).test(type)) { res.destroy(); return no(new SourceError(/pdf/i.test(type) ? "This is a PDF. Open it and add what you find as a note." : "This is not a readable web page.")); }
      const parts: Buffer[] = []; let size = 0;
      res.on("data", (d: Buffer) => { size += d.length; if (size > (o.max ?? 2_500_000)) { res.destroy(); no(new SourceError("The page is too large to read.")); } else parts.push(d); });
      res.on("end", () => done(Buffer.concat(parts))); res.on("error", no);
    });
    const t = setTimeout(() => req.destroy(new SourceError("The site took too long to answer.", true)), 20_000);
    req.on("close", () => clearTimeout(t));
    req.on("error", (e: NodeJS.ErrnoException) => no(e instanceof SourceError ? e : e.code === "EPRIVATE" ? new SourceError("That address is not on the public web.") : e.code === "ENOTFOUND" ? new SourceError("That site no longer exists or its name is wrong.") : new SourceError("The site could not be reached.", true)));
    req.end(body);
  }).catch((e) => { if (o.old && !bare && !body && e instanceof SourceError && /could not be reached/.test(e.message)) return null; throw e; });
  if (!r) return fetchPublic(raw, o, hops, true);
  if (r.status >= 300 && r.status < 400 && r.to) { if (hops >= 4) throw new SourceError("The page redirects too many times."); const n = follow(u, r.to, !!o.old, bare); return fetchPublic(n.href, { ...o, json: undefined, headers: carry(o.headers) }, hops + 1, n.bare); }
  if (r.status === 404 || r.status === 410) throw new SourceError("The page is gone (not found).");
  if (r.status === 401 || r.status === 403) throw new SourceError("The site refused an automated visit. Open it yourself and add what you see.");
  if (r.status === 429 || r.status >= 500) throw new SourceError(r.status === 429 ? "The source asked us to slow down." : "The site had a problem.", true, Math.min(r.wait, 120_000));
  if (r.status !== 200) throw new SourceError(`The site answered with an error (${r.status}).`);
  return { url: to.href, type: r.type, raw: r.raw, body: /^image|pdf|octet/i.test(r.type) ? "" : r.raw.toString("utf8") };
}
