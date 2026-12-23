"use client";
import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import type { Story } from "@/db/about";
import { day } from "@/domain/format";
import { myName, rememberName } from "./form";
import { send, useSend } from "./ui";

/** Everything the app says about RSF, on one page. */
export function AboutForm({ story: s }: { story: Story }) {
  const { busy, run, status } = useSend(), [a, setA] = useState(s.about), [by, setBy] = useState(""), today = new Date().toLocaleDateString("en-CA");
  const [partners, setPartners] = useState(s.about.partners.join("\n")), [news, setNews] = useState(s.about.news.join("\n")); useEffect(() => setBy(myName()), []);
  const put = (i: number, x: Partial<(typeof a.programs)[number]>) => setA({ ...a, programs: a.programs.map((p, k) => (k === i ? { ...p, ...x } : p)) });
  const area = (label: string, value: string, set: (v: string) => void, hint: string, rows = 2, optional = false) => <label className="f"><span>{label}{optional && <em> (optional)</em>}</span><textarea rows={rows} value={value} required={!optional} onChange={(e) => set(e.target.value)} /><span className="small">{hint}</span></label>;
  return <form className="aboutrsf" onSubmit={(e) => { e.preventDefault(); rememberName(by); void run(async () => { await send("POST", "about", { by, revision: s.revision, about: { ...a, partners, news } }); return "Saved. New emails and proposals use this from now on."; }); }}>
    <section className="panel stack"><h2>Who you are</h2>
      {area("How you introduce yourself in an email", a.intro, (intro) => setA({ ...a, intro }), "Written as you, in one or two sentences.")}
      {area("How a proposal introduces RSF", a.org, (org) => setA({ ...a, org }), "One sentence.")}
      {area("What RSF works on", a.work, (work) => setA({ ...a, work }), "One sentence that starts with “We”.")}</section>
    <section className="panel stack"><h2>Programs</h2><p>An email uses the one sentence that fits its topic. Put the most important first.</p>
      {a.programs.map((p, i) => <fieldset key={i} className="prog"><legend className="sr">Program {i + 1}</legend>
        <label className="f"><span>What you would say about it</span><textarea rows={2} value={p.say} required onChange={(e) => put(i, { say: e.target.value })} /></label>
        <div className="two"><label className="f"><span>Use it when the topic is</span><input value={p.when} placeholder="Anything" autoComplete="off" onChange={(e) => put(i, { when: e.target.value })} /></label><label className="f"><span>Stop using it after</span><input type="date" value={p.until} onChange={(e) => put(i, { until: e.target.value })} /></label><button type="button" className="btn" aria-label={`Remove program ${i + 1}`} onClick={() => setA({ ...a, programs: a.programs.filter((_, k) => k !== i) })}><X size={17} aria-hidden /></button></div>
        {p.until && p.until < today && <p className="small">This date has passed, so it is no longer used.</p>}</fieldset>)}
      <div><button type="button" className="btn" onClick={() => setA({ ...a, programs: [...a.programs, { say: "", when: "", until: "" }] })}><Plus size={17} aria-hidden />Add a program</button></div></section>
    <section className="panel stack"><h2>For research</h2><p>The search reads your website by itself. Add what the site does not say yet. Only write things you would say in public.</p>
      {area("News and facts", news, setNews, "One per line. For example, a new coach, a grant you won, or how many young people came last year.", 4, true)}
      {area("Partners", partners, setPartners, "One per line. People and groups you already work with.", 4, true)}</section>
    <div className="savebar"><label className="f"><span>Your name</span><input name="by" value={by} required onChange={(e) => setBy(e.target.value)} /></label><button className="btn red" disabled={busy}>Save</button>{status}{s.revision > 0 && <p className="small mute">Last changed by {s.by}, {day(s.day)}</p>}</div>
  </form>;
}
