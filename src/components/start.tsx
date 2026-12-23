"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Copy, Download, Mail, Play } from "lucide-react";
import type { Ready } from "@/db/letters";
import type { Mark } from "@/db/intel";
import { Pitch } from "./reasons";
import { fileHref, rememberName, type Made } from "./form";
import { sizeLabel } from "@/domain/door";
import { Face, Next, send, useSend } from "./ui";

const DONE = "rsf-contacted";
export function Start({ list, first, ai, write, hosted, marks }: { write: boolean; marks: Record<string, Mark>; list: Ready[]; first?: string; ai: boolean; hosted: boolean }) {
  const [id, setId] = useState(first ?? list[0]?.p.id), [done, setDone] = useState<string[]>([]), all = useSend(), x = list.find((r) => r.p.id === id) ?? list[0], n = list.filter((r) => r.letter).length;
  useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(DONE) ?? "[]")); } catch {} }, []);
  const mark = (o: string) => setDone((d) => { const next = [...new Set([...d, o])]; try { localStorage.setItem(DONE, JSON.stringify(next)); } catch {} return next; });
  const deck = async () => { grab(await send<Made>("POST", "exports", { kind: "recommendations", pdf: true })); };
  if (!x) return <section className="hero lead"><h1>Nothing is ready yet</h1><p>Rank a shortlist and the people to contact appear here.</p><div><Link className="btn red" href="/pipeline">Open the shortlist</Link></div></section>;
  const count = ["No", "One", "Two", "Three", "Four", "Five"][n] ?? n;
  return <div className="start"><header className="hero band"><div><h1>{n ? `${count} ${n === 1 ? "email is" : "emails are"} ready` : "Let's get this ready"}</h1><p>{n ? "Pick a person, read it, change anything you like, then open it in your email. Nothing goes out until you press send there." : "One press writes an email and a meeting brief for each person on the shortlist."}</p></div>
    <div className="row"><Link className="btn red" href="/present"><Play size={17} aria-hidden />Watch the presentation</Link><button className="btn" disabled={all.busy} onClick={() => all.run(deck)}><Download size={17} aria-hidden />Slides as PDF</button>{!hosted && write && <button className="btn" disabled={all.busy} onClick={() => all.run(async () => { for (const r of list) await send("POST", `letters/${r.p.id}`, {}); return "All written."; })}>{all.busy ? "Working" : n ? "Write all again" : "Write them all"}</button>}</div>{all.status}</header>
    <div className="desk trio"><section className="panel"><h2>Who to contact</h2><div className="stack" style={{ gap: 8, marginTop: 12 }}>{list.map((r) => <button key={r.p.id} className="pcard" aria-pressed={r.p.id === x.p.id} onClick={() => setId(r.p.id)}><Person r={r} /><span><strong>{r.letter?.to_name ?? (r.letter ? "Grants office" : r.p.people[0]?.name ?? r.p.name)}</strong><br /><span className="small mute">{r.p.name}</span></span>{done.includes(r.p.id) ? <span className="tick" title="You opened or copied this one"><Check size={15} aria-label="Opened" /></span> : <span className="n">{r.p.rank}</span>}</button>)}</div></section>
      <Letter key={x.p.id + (x.letter?.body ?? "") + (x.letter?.subject ?? "")} x={x} ai={ai} write={write} hosted={hosted} onUse={() => mark(x.p.id)} />
      <Side x={x} hosted={hosted} m={marks[x.p.id]} /></div></div>;
}
const Person = ({ r, big }: { r: Ready; big?: boolean }) => { const who = r.p.people.find((y) => y.name === r.letter?.to_name); return who ? <Face x={who} big={big} /> : <Face x={{ id: "", name: r.letter?.to_name ?? r.p.name }} big={big} />; };
/** Saves a finished file straight away, so one press is enough. */
function grab(f: Made) { const a = document.createElement("a"); a.href = fileHref(f); a.download = f.file; document.body.append(a); a.click(); a.remove(); }

function Letter({ x: { p, letter: l, old }, ai, write, hosted, onUse }: { write: boolean; x: Ready; ai: boolean; hosted: boolean; onUse: () => void }) {
  const [to, setTo] = useState(l?.to_email ?? ""), [subject, setSubject] = useState(l?.subject ?? ""), [body, setBody] = useState(l?.body ?? ""), [copied, setCopied] = useState(false), { busy, run, status } = useSend();
  const again = <button className="btn" disabled={busy} onClick={() => run(async () => { await send("POST", `letters/${p.id}`, {}); })}>{busy ? "Writing" : l ? "Write again" : "Write the email"}</button>;
  if (!l) return <article className="paper none"><h2>No email yet</h2><p>{ai ? "It is written from the recorded facts about this funder and what RSF says about itself in public." : "Without an AI key you get a short plain letter from the recorded facts."}</p><div>{again}</div>{status}</article>;
  const dirty = to !== (l.to_email ?? "") || subject !== l.subject || body !== l.body;
  const copy = async () => { try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); setCopied(true); setTimeout(() => setCopied(false), 2500); onUse(); } catch { setCopied(false); } };
  return <article className="paper mail"><label className="line"><span>To</span><input value={to} placeholder={`Add ${l.to_name ?? "their"} email address`} onChange={(e) => setTo(e.target.value)} type="email" /></label><label className="line"><span>Subject</span><input value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
    {old && <p className="gap">A fact behind this email changed after it was written. Read it again before using it.</p>}
    <textarea aria-label="Email" value={body} onChange={(e) => setBody(e.target.value)} />
    <div className="row acts"><a className="btn dark" href={`mailto:${encodeURIComponent(to).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`} onClick={onUse}><Mail size={17} aria-hidden />Open in my email</a><button className="btn" onClick={copy}><Copy size={16} aria-hidden />{copied ? "Copied" : "Copy"}</button>{!hosted && write && again}</div>
    {!hosted && dirty && <form className="row who" onSubmit={(e) => { e.preventDefault(); const by = String(new FormData(e.currentTarget).get("by")); rememberName(by); run(async () => { await send("PUT", `letters/${p.id}`, { to_email: to, subject, body, by }); return "Saved."; }); }}><label className="small">Your name<input name="by" required /></label><button className="btn" disabled={busy}>Save changes</button></form>}{status}</article>;
}
function Side({ x, hosted, m }: { x: Ready; hosted: boolean; m?: Mark }) {
  const { p, letter: l, checks } = x, { busy, run, status } = useSend(), who = p.people.find((y) => y.name === l?.to_name);
  return <section className="panel stack"><div className="row" style={{ flexWrap: "nowrap", alignItems: "center" }}><Person r={x} big /><div><h2>{l?.to_name ?? p.name}</h2><p className="small mute">{who?.title ?? l?.to_role ?? ""}</p></div></div>
    <Next m={p.move} />
    {m && <div><h3>What to talk about</h3><Pitch m={m} who={l?.to_name ?? undefined} max={1} /></div>}
    {l?.why && <div><h3>Why them</h3><p>{l.why}</p></div>}
    <dl className="facts"><div><dt>What it could support</dt><dd>{p.need}</dd></div><div><dt>{sizeLabel(p.size.basis)}</dt><dd>{p.size.text}</dd></div></dl>
    {!!checks.length && <div><h3>Know before you send</h3><ul className="bul small">{checks.map((c) => <li key={c}>{c}</li>)}</ul></div>}
    <div className="row">{l && <button className="btn" disabled={busy} onClick={() => run(async () => { grab(await send<Made>("POST", "exports", { kind: "draft", orgId: p.id, format: "brief", pdf: true })); })}><Download size={16} aria-hidden />{busy ? "Making it" : "Meeting brief"}</button>}<Link className="btn" href={`/explore?view=list&sel=${p.id}`}>See the evidence</Link>{!hosted && <Link className="btn" href={`/studio?org=${p.id}`}>Other formats</Link>}</div>{status}</section>;
}
