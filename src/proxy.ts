import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/** Only the hosted copy asks for a passcode. Every page, photo and file sits behind it. */
export const sign = (code: string) => crypto.createHmac("sha256", code).update("rsf-viewer-v1").digest("hex");
export const same = (a: string, b: string) => { const x = crypto.createHash("sha256").update(a).digest(), y = crypto.createHash("sha256").update(b).digest(); return crypto.timingSafeEqual(x, y); };
/** Photos rarely change, so the browser keeps them for a day. Set only on real answers, never on "enter the passcode". */
const go = (at: string) => { const r = NextResponse.next(); if (/^\/(photos|brand|vendor)\//.test(at)) r.headers.set("cache-control", "private, max-age=86400"); return r; };
export function proxy(req: NextRequest) {
  const code = process.env.RSF_PASSCODE, at = req.nextUrl.pathname;
  // The open copy holds fictional records only (see src/db/client.ts), so there is nothing to lock.
  if (!process.env.RSF_HOSTED || process.env.RSF_PUBLIC) return at === "/login" ? NextResponse.redirect(new URL("/", req.url)) : go(at);
  if (code && same(req.cookies.get("rsf")?.value ?? "", sign(code))) { const r = go(at); r.headers.set("x-robots-tag", "noindex, nofollow"); return r; }
  if (at === "/login") return NextResponse.next();
  // The search machine has no cookie. It carries its own one-time pass, which the route checks.
  if (at === "/api/research/step" && req.method === "POST" && req.headers.get("x-rsf-search")) return NextResponse.next();
  if (at.startsWith("/api/") || req.method !== "GET") return Response.json({ error: "Enter the passcode first." }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}
export const config = { matcher: ["/((?!_next/static|_next/image|brand/|favicon.ico).*)"] };
