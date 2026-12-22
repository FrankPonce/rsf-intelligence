import { cookies } from "next/headers"; import { redirect } from "next/navigation";
import { same, sign } from "@/proxy";
async function enter(f: FormData) {
  "use server";
  const code = process.env.RSF_PASSCODE; await new Promise((r) => setTimeout(r, 700)); // slows down guessing
  if (!code || !same(String(f.get("code") ?? "").trim().toLowerCase(), code)) redirect("/login?wrong=1");
  (await cookies()).set("rsf", sign(code), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 }); redirect("/");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ wrong?: string }> }) {
  const { wrong } = await searchParams;
  return <div className="gate"><form action={enter} className="panel stack">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/brand/logo.png" alt="RSF Intelligence, Reggie Stephens Foundation" width={206} height={134} /><label className="f">Passcode<input name="code" type="password" required autoFocus autoComplete="current-password" /></label>{wrong && <p className="err" role="alert">That passcode is not right.</p>}<button className="btn red">Open</button></form></div>;
}
