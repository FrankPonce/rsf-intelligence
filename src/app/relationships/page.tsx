import Link from "next/link";
import { Answer } from "@/components/answer";
import { Few } from "@/components/deep";
import { Places } from "@/components/places";
import { Head } from "@/components/ui";
import { EDGE_LABEL } from "@/domain/compose";
import { getProspects, getQuestions, sortQuestions } from "@/db/queries";
export default async function Page() {
  const ps = await getProspects(), qs = await getQuestions(), open = sortQuestions(qs, ps), done = qs.filter((q) => q.status === "answered");
  const routes = ps.filter((p) => p.edges.length && p.cohort === "institution").sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)), sponsors = ps.filter((p) => p.cohort === "sponsor");
  return <><Head title="Relationships" sub="Which introductions are real, and which still need a yes"><Places at="relationships" /></Head>
    <div className="over"><div className="stack">
      <section className="panel"><h2>Routes into funders</h2><Few n={5} what="funders">{routes.map((p) => <li key={p.id}><Link href={`/explore?view=network&sel=${p.id}`}><strong>{p.rank ? `${p.rank}. ` : ""}{p.name}</strong></Link>{p.edges.map((e) => <div key={e.id} className={`edge ${e.state}`}><span>{e.from_node} <em>{e.verb}</em> {e.to_node}</span><span className="small mute">{EDGE_LABEL[e.state]}</span></div>)}{p.edges[0].note && <p className="small mute">{p.edges[0].note}</p>}</li>)}</Few></section>
      <section className="panel" id="sponsors"><h2>Golf tournament logos</h2><p className="small mute">A logo shows an appearance. Payment, tier and willingness to return come from staff.</p><Few n={6} what="companies">{sponsors.map((p) => <li key={p.id}><Link href={`/explore?view=list&sel=${p.id}`}><strong>{p.name}</strong></Link><span>{p.action?.text}</span></li>)}</Few></section></div>
      <div className="stack"><section className="panel" id="questions"><h2>Questions for RSF staff</h2><Few n={5} what="questions">{open.map((q) => <li key={q.id}><span className="small mute">{q.org}</span><Answer q={q} /></li>)}</Few></section>
        {!!done.length && <section className="panel"><h2>Answered</h2><Few n={3} what="answers">{done.map((q) => <li key={q.id}><span className="small mute">{q.org}</span><Answer q={q} /></li>)}</Few></section>}</div></div></>;
}
