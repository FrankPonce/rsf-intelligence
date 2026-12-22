"use client";
import Link from "next/link";
import { useState } from "react";
import type { Person, Prospect } from "@/db/queries";
import { EDGE_LABEL } from "@/domain/compose";
import { Head, initials, KindIcon, Lane } from "./ui";
export function Contacts({ ps }: { ps: Prospect[] }) {
  const [only, setOnly] = useState(false), all = ps.flatMap((p) => p.people.map((x) => ({ x, p }))).sort((a, b) => (a.p.rank ?? 9) - (b.p.rank ?? 9)), list = only ? all.filter((a) => a.p.rank) : all;
  const [id, setId] = useState(list[0]?.x.id), cur = list.find((l) => l.x.id === id) ?? list[0], gaps = ps.filter((p) => p.rank && !p.people.length);
  return <>
    <Head title="Contacts" sub="Named people, why they are the right door, and how to reach them" />
    <div className="filters"><button className="chip" aria-pressed={!only} onClick={() => setOnly(false)}>All contacts</button><button className="chip" aria-pressed={only} onClick={() => setOnly(true)}>Shortlist only</button></div>
    <div className="people"><div className="panel stack"><h2>{list.length} contacts</h2>
      {list.map(({ x, p }) => <button key={x.id} className="pcard" aria-pressed={x.id === cur?.x.id} onClick={() => setId(x.id)}><span className="ini" aria-hidden>{initials(x.name)}</span><span><strong>{x.name}</strong><br /><span className="small">{x.title}</span><br /><span className="small mute">{p.name}</span></span>{p.rank && <span className="tag solid">{p.rank}</span>}</button>)}
      {gaps.map((p) => <Link key={p.id} className="pcard" style={{ textDecoration: "none", borderStyle: "dashed" }} href={`/explore?view=list&sel=${p.id}`}><span className="ini" aria-hidden>?</span><span><strong>No named contact</strong><br /><span className="small mute">{p.name}. The course needs a name and title.</span></span><span className="tag solid">{p.rank}</span></Link>)}</div>
      {cur ? <Detail {...cur} /> : <div className="panel"><p>No named contacts have been verified yet.</p></div>}</div>
  </>;
}
function Detail({ x, p }: { x: Person; p: Prospect }) {
  return <div className="stack"><section className="panel row" style={{ gap: 22 }}><span className="ini big" aria-hidden>{initials(x.name)}</span><div className="stack" style={{ gap: 6 }}><h2 style={{ fontSize: 30 }}>{x.name}</h2><p>{x.title}</p><p className="row"><KindIcon kind={p.kind} />{p.name}</p><div className="row"><Link className="btn red" href={`/studio?org=${p.id}&format=email`}>Draft email</Link>{p.website && <a className="btn" href={p.website} target="_blank" rel="noreferrer">Website</a>}<Link className="btn" href={`/explore?view=list&sel=${p.id}`}>Open dossier</Link></div></div></section>
    <div className="two"><section className="panel stack"><h2>Why this contact</h2><p>{x.why}</p><p className="small mute">Source: {x.cell}{x.url && <>, <a href={x.url} target="_blank" rel="noreferrer">{new URL(x.url).hostname}</a></>}. Confirm the title is current before writing.</p></section>
      <section className="panel stack"><h2>Key details</h2><dl className="facts"><div><dt>Channel</dt><dd style={{ overflowWrap: "anywhere" }}>{x.channel ?? "No direct channel found"}</dd></div><div><dt>Location</dt><dd>{p.place}</dd></div><div><dt>Ask size</dt><dd>{p.size.text}</dd></div></dl><div><Lane lane={p.lane} /></div></section>
      <section className="panel stack"><h2>Route in</h2>{p.edges.map((e) => <div key={e.id} className={`edge ${e.state}`}><span>{e.from_node} <em>{e.verb}</em> {e.to_node}</span><span className="small mute">{EDGE_LABEL[e.state]}</span></div>)}{!p.edges.length && <p className="mute">No link found. Write to them directly.</p>}</section>
      <section className="panel stack"><h2>Next step</h2><p>{p.action?.text ?? "None recorded."}</p>{p.action?.ask && <p className="mute">{p.action.ask}</p>}</section></div></div>;
}
