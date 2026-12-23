"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BriefcaseBusiness, CalendarDays, Landmark, Search, UserRound } from "lucide-react";
import type { Standing } from "@/domain/settle";
import type { Shown } from "@/domain/door";
import { day } from "@/domain/format";
import { WARM } from "@/domain/ties";
import type { Rating } from "@/domain/rules";

export async function send<T = Record<string, unknown>>(method: string, path: string, body: unknown): Promise<T> {
  const res = await fetch("/api/" + path.split("/").map(encodeURIComponent).join("/"), { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) throw new Error("The app is not responding. Check that it is still running, then try again.");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data as T;
}
/** Runs a save, shows what happened, then refreshes server data. */
export function useSend() {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState("");
  async function run(fn: () => Promise<string | void>) {
    setBusy(true); setError(""); setDone("");
    try { const msg = await fn(); setDone(msg ?? ""); router.refresh(); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  }
  return { busy, run, status: <div aria-live="polite">{error && <p className="err">{error}</p>}{done && <p className="ok">{done}</p>}</div> };
}
/** RSF's own photos behind each heading. Explore keeps its map and Overview its hero. */
const SHOT: Record<string, string> = { pipeline: "champions", contacts: "team", relationships: "team", calendar: "player", research: "flag", needs: "training", insights: "reggie", studio: "coaching", deliverables: "champions", coursework: "coaching", data: "player", log: "training" };
export function Head({ title, sub, children, search = true }: { title: string; sub: string; children?: React.ReactNode; search?: boolean }) {
  const shot = SHOT[usePathname().split("/")[1]];
  return <>{shot && <div className="shot" aria-hidden style={{ backgroundImage: `url(/photos/${shot}.jpg)`, backgroundPositionY: shot === "reggie" ? "6%" : undefined }} />}<header className="head"><div><h1>{title}</h1><p>{sub}</p></div><div className="right">{children}{search && <SearchBox />}</div></header></>;
}
function SearchBox() {
  const router = useRouter(), ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  return <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); router.push(`/explore?view=list&q=${encodeURIComponent(ref.current!.value)}`); }}><Search size={18} aria-hidden /><input ref={ref} aria-label="Search organizations, people or programs" placeholder="Search organizations or people" /><kbd aria-hidden>Ctrl K</kbd></form>;
}
export const KindIcon = ({ kind, size = 18 }: { kind: string; size?: number }) => kind === "foundation" ? <Landmark size={size} aria-hidden /> : kind === "event" ? <CalendarDays size={size} aria-hidden /> : kind === "individual" ? <UserRound size={size} aria-hidden /> : <BriefcaseBusiness size={size} aria-hidden />;
export function Rate({ v }: { v?: Rating }) {
  const n = { Strong: 3, Partial: 2, Weak: 1, Unknown: 0 }[v ?? "Unknown"];
  return <span className="rate">{[1, 2, 3].map((i) => <b key={i} className={i <= n ? "on" : ""} />)}<span>{v ?? "Unknown"}</span></span>;
}
/** How RSF is connected, in words. Looking and finding nothing is an answer too. */
export const Warm = ({ v }: { v?: Rating }) => <span className={`warm ${(v ?? "Unknown").toLowerCase()}`}>{WARM[v ?? "Unknown"]}</span>;
export const Lane = ({ s }: { s: Standing }) => <span className={`tag ${s.tone}`}>{s.text}</span>;
/** A photo only shows once its page ties it to this person. Until then, initials. */
// eslint-disable-next-line @next/next/no-img-element
export const Face = ({ x, big, any }: { x: { id: string; name: string; photo?: { state: string; at: string } | null }; big?: boolean; any?: boolean }) => x.photo && (x.photo.state === "shown" || (any && x.photo.state === "suggested")) ? <img className={`ini ${big ? "big" : ""}`} src={`/api/photos/${x.id.split("/").map(encodeURIComponent).join("/")}?v=${x.photo.at}`} alt={big ? `Photo of ${x.name}` : ""} /> : <span className={`ini ${big ? "big" : ""}`} aria-hidden>{initials(x.name)}</span>;
export const initials = (n: string) => n.split(" ").map((w) => w[0]).filter(Boolean).slice(0, 2).join("");
/** One action, why, the page that decided it, when that was read, and what is still unknown. */
export const Next = ({ m }: { m: Shown }) => <div className={`move ${m.kind}`}><strong>{m.verb}</strong><p>{m.text}</p><p className="small mute">{m.why} {m.src && <a href={m.src} target="_blank" rel="noreferrer">{new URL(m.src).hostname.replace("www.", "")}</a>}{m.checked && `, checked ${day(m.checked)}`}</p>{m.left && <p className="small"><b>Still to find out:</b> {m.left}</p>}</div>;
