"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, LoaderCircle, Search as Glass } from "lucide-react";
import { mayStart, nextDay, STAGES, type Search } from "@/domain/progress";
import { day } from "@/domain/format";
import { myName, rememberName } from "./form";
import { send, useSend } from "./ui";

/** One button for the whole search, and where it has got to. */
export function Finder({ first, ready, here, ideas }: { first: Search | null; ready: boolean; here: boolean; ideas: number }) {
  const router = useRouter(), { busy, run, status } = useSend(), [s, setS] = useState(first), [by, setBy] = useState(""), [now] = useState(() => new Date().toISOString()), live = s?.state === "running", at = live ? STAGES.indexOf(s.step as (typeof STAGES)[number]) : -1;
  useEffect(() => setBy(myName()), []);
  const look = async () => { const r = await fetch("/api/research").then((x) => (x.ok ? x.json() : null), () => null) as Search | null; if (r) { setS(r); if (r.state !== "running") router.refresh(); } };
  useEffect(() => { if (!live) return; const t = setInterval(() => { if (!document.hidden) void look(); }, 30_000); return () => clearInterval(t); });
  const may = mayStart(s, now), next = nextDay(s);
  return <div className="finder">
    <section className="panel stack">
      {live ? <><h2>Searching now</h2><p>Started by {s.by}. It takes an hour or two. You can close this page and come back.</p><ol className="steps">{STAGES.map((x, i) => <li key={x} className={i < at ? "done" : i === at ? "now" : ""}>{i < at ? <Check size={17} aria-hidden /> : i === at ? <LoaderCircle size={17} aria-hidden /> : <i aria-hidden />}{x}</li>)}</ol>{at < 0 && <p className="mute">Getting ready.</p>}</>
        : <><h2>{s?.state === "done" ? `Last search finished ${day(s.ended!.slice(0, 10))}` : "Look for new funders, ideas and donors"}</h2>
          {s?.state === "done" && <p>It found {s.found} ideas worth a look. <Link href="/ideas">See the ideas</Link></p>}{s?.state === "failed" && <p className="gap">The last search stopped early. {s.why} You can start it again.</p>}
          <p>It works by itself and adds what it finds. Your notes, your answers and the order of your shortlist stay as they are.</p>
          {!here ? <p className="mute">Searches start on the live site.</p> : !ready ? <p className="mute">Searching is not switched on yet. The site needs its AI key first.</p> : may ? <form className="row who" onSubmit={(e) => { e.preventDefault(); rememberName(by); void run(async () => { const r = await send<{ summary: string }>("POST", "research", { by }); await look(); return r.summary; }); }}><label className="small">Your name<input name="by" value={by} required onChange={(e) => setBy(e.target.value)} /></label><button className="btn red" disabled={busy}><Glass size={17} aria-hidden />{busy ? "Starting" : "Find new opportunities"}</button></form>
            : <p>One search a month keeps the cost down. The next one can start on <b>{day(next!)}</b>.</p>}</>}{status}</section>
    <section className="panel stack"><h2>Before you search</h2><p>Is anything new at RSF? A new program, partner or award changes what it finds. <Link href="/about">Update the RSF profile</Link></p>{ideas > 0 && <p>You have {ideas} ideas to work through already. <Link href="/ideas">Open them</Link></p>}</section>
  </div>;
}
