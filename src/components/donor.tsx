"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarHeart, Gift, Landmark, ListChecks, MapPin, UserRound, X, type LucideIcon } from "lucide-react";
import type { Giver } from "@/db/donors";
import { PROOF, type ProofKind } from "@/domain/donors";
import { WARM } from "@/domain/ties";
import { BY, Form } from "./form";
import { Score } from "./reasons";
import { Warm } from "./ui";

const ICON: Record<ProofKind, LucideIcon> = { foundation: Landmark, gift: Gift, list: ListChecks, event: CalendarHeart }, site = (u: string) => { try { return new URL(u).hostname.replace("www.", ""); } catch { return u; } };
/** Loaded only when somebody looks for people, so the map stays quick. */
export function useGivers(on: boolean) {
  const [all, setAll] = useState<Giver[] | null>(null);
  useEffect(() => { if (!on || all) return; let live = true; fetch("/api/donors").then((r) => (r.ok ? r.json() : []), () => []).then((d) => live && setAll(d as Giver[])); return () => { live = false; }; }, [on, all]);
  return all;
}
/** What they gave, who could introduce RSF, and nothing about their private life. */
export function GiverFile({ d, hosted }: { d: Giver; hosted: boolean }) {
  const [say, setSay] = useState<"" | "kept" | "passed">(""), ways = d.ways.filter((w) => w.way !== "lead"), leads = d.ways.filter((w) => w.way === "lead");
  return <>
    <div className="row" style={{ gap: 14 }}><Score n={d.points} /><div className="row"><Warm v={d.warm.value} />{d.proofs[0] && <span className="small mute">{PROOF[d.proofs[0].kind]}</span>}</div></div>
    <div className="pitch">{d.proofs.slice(0, 6).map((p) => { const I = ICON[p.kind]; return <p key={p.id} className="why"><i><I size={18} aria-hidden /></i><span>{p.text} <a className="small mute" href={p.url} target="_blank" rel="noreferrer" title={p.quote ? `“${p.quote}”` : "Public tax return"}>{site(p.url)}</a></span></p>; })}</div>
    <h3>How to reach them</h3><p>{d.door}{d.funder && <> <Link href={`/explore?view=list&sel=${encodeURIComponent(d.funder.id)}`}>Open the foundation&apos;s file</Link></>}</p>
    <h3>{WARM[d.warm.value as keyof typeof WARM] ?? "Ways in"}</h3>
    {ways.length ? <ul className="bul">{ways.map((w) => <li key={w.note}>{w.note} {w.urls.map((u) => <a key={u} className="small" href={u} target="_blank" rel="noreferrer">{site(u)} </a>)}</li>)}</ul> : <p>Nobody RSF knows turned up around them.{leads[0] && ` ${leads[0].note}`}</p>}
    <details className="acc"><summary><UserRound size={19} aria-hidden /><b>Why {d.points} of 100</b></summary><div><ul className="bul small">{d.parts.map((p) => <li key={p.label}><b>{p.label}:</b> {p.why.replace(/[.]$/, "")}.</li>)}</ul></div></details>
    <p className="small mute">Only giving they made public. {d.proofs.length > 1 && !d.via && "Matched by name, so check it is the same person. "}No home address, wealth or family details are kept.</p>
    {say && <Form path={`donors/${d.id}`} submit={say === "kept" ? "Add them" : "Pass on them"} extra={{ to: say }} fields={[{ name: "reason", label: say === "kept" ? "Anything RSF knows about them" : "Why not", type: "area", rows: 2, optional: say === "kept" }, BY]} />}
    {!hosted && !say && d.state === "new" && <div className="row"><button className="btn red" onClick={() => setSay("kept")}>Add to our donors</button><button className="btn" onClick={() => setSay("passed")}>Pass</button></div>}
  </>;
}
export function GiverPanel({ d, name, onClose, hosted }: { d?: Giver; name: string; onClose: () => void; hosted: boolean }) {
  return <aside className="panel doss" aria-label={`${name}, donor found by research`} aria-busy={!d}><div className="top" style={{ backgroundImage: "linear-gradient(180deg,#14141500 0,#141415b8 62%,#141415),url(/photos/team.jpg)" }}><button className="x" onClick={onClose} aria-label="Close"><X size={18} /></button><div className="name"><i className="fresh"><UserRound size={22} aria-hidden /></i><h2 tabIndex={-1} id="dossier-title">{name}</h2></div></div>
    <div className="body">{d ? <><div className="row meta">{d.city && <span><MapPin size={15} aria-hidden />{d.city}</span>}<span className="tag aqua">New donor</span></div><GiverFile d={d} hosted={hosted} /></> : <p className="mute">Opening their file</p>}</div></aside>;
}
