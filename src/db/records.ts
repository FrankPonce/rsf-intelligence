import crypto from "node:crypto";
import { ACTOR, audit, type Db } from "./client";
import { need, Refused, tx } from "./mutations";
import { getProspects } from "./queries";
import { CRITERIA, RATINGS, slug } from "@/domain/rules";
import { domainOf, STRATEGIES } from "@/domain/research";
import { PURPOSES } from "@/domain/needs";
import { FIELDS } from "@/domain/coursework";
import { addCandidate, snap } from "@/research/engine";
import { linkAwards } from "./people";

export type In = Record<string, unknown>;
export const opt = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
export const link = (v: unknown, what = "A link") => { const s = need(v, what); if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(s)) throw new Refused("Links must start with https://"); return s; };
export const day = (v: unknown, what: string) => { const s = need(v, what); if (!/^\d{4}-\d\d-\d\d$/.test(s) || Number.isNaN(Date.parse(s))) throw new Refused("Use a date like 2027-01-15."); return s; };
export const one = <T extends string>(v: unknown, of: readonly T[], what: string) => { if (!of.includes(v as T)) throw new Refused(`Choose ${what}.`); return v as T; };
export const whole = (v: unknown, what: string, min = 0) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); if (v === "" || v == null || !Number.isInteger(n) || n < min || n > 1e9) throw new Refused(`${what} must be a whole number${min ? ` of at least ${min}` : ""}.`); return n; };
export const orgName = async (q: Db, id: unknown) => { const o = (await q.query<{ name: string }>("select name from org where id=$1", [id])).rows[0]; if (!o) throw new Refused("That organization does not exist.", 404); return o.name; };
export const uid = (...x: unknown[]) => crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);

export async function addClaim(q: Db, orgId: string, id: string, field: string, text: string, urls: string[], cell: string) {
  await q.query("insert into source(id,title,kind,audience,handling,digest) values('web','Public web page','web','internal','Public page read by the app or a researcher. Clear exact wording before using it outside RSF.','live') on conflict(id) do update set checked_at=now()");
  const p = (await q.query<{ revision: number; text: string; current: boolean }>("select revision,text,current from claim where id=$1 order by revision desc limit 1", [id])).rows[0];
  if (p?.current && p.text === text) return;
  if (p) await q.query("update claim set current=false where id=$1", [id]);
  await q.query("insert into claim(id,revision,org_id,field,text,urls,source_id,cell,audience,origin,src) values($1,$2,$3,$4,$5,$6,'web',$7,'internal','staff',$8)", [id, (p?.revision ?? 0) + 1, orgId, field, text, JSON.stringify(urls), cell, urls[0] ?? null]);
}

/** A sentence on a web page changes nothing until a person says what it means. */
export async function decideFinding(id: string, b: In) {
  const who = need(b.by, "Your name"), use = one(b.use, ["dismiss", "fact", "cap", "range", "date", "rule"] as const, "what this means");
  return tx(async (q) => {
    const f = (await q.query<{ org_id: string; quote: string; url: string; state: string; kind: string }>("select * from finding where id=$1 for update", [id])).rows[0];
    if (!f) throw new Refused("That finding does not exist.", 404);
    if (f.state !== "new") throw new Refused("Someone already decided this one.", 409);
    const name = await orgName(q, f.org_id), site = new URL(f.url).hostname.replace("www.", "");
    if (use !== "dismiss") await addClaim(q, f.org_id, `${f.org_id}/web-${id.slice(0, 10)}`, "web", ["gone", "conflict", "changed"].includes(f.kind) ? f.quote : `“${f.quote}”`, [f.url], site);
    if (use === "cap" || use === "range") {
      const max = whole(b.max, "The highest amount", 1), min = use === "range" && opt(b.min) ? whole(b.min, "The lowest amount") : null;
      if (min != null && min > max) throw new Refused("The lowest amount is above the highest.");
      await q.query("insert into amount(id,org_id,kind,label,min,max,cell,origin,src) values($1,$2,$3,$4,$5,$6,$7,'staff',$8)", [`${f.org_id}/amount/web-${id.slice(0, 10)}`, f.org_id, use === "cap" ? "program_cap" : "range", opt(b.label) ?? (use === "cap" ? "Program limit" : "Published range"), min, max, site, f.url]);
    }
    if (use === "date") await q.query("insert into key_date(id,org_id,label,day,kind,cell,origin,src) values($1,$2,$3,$4,$5,$6,'staff',$7)", [`${f.org_id}/date/web-${id.slice(0, 10)}`, f.org_id, need(b.label, "What happens on this date"), day(b.day, "The date"), one(b.dateKind ?? "closes", ["opens", "closes"] as const, "opens or closes"), site, f.url]);
    if (use === "rule") await addGate(q, f.org_id, need(b.label, "The rule in plain words"), one(b.state, ["pass", "fail", "unresolved"] as const, "whether RSF meets it"), `${who}: “${f.quote}”`, site, name, f.url);
    await q.query("update finding set state=$2, used_as=$3, by_name=$4, decided_at=now() where id=$1", [id, use === "dismiss" ? "dismissed" : "accepted", use, who]);
    const what = { dismiss: "Set aside a finding", fact: "Kept a fact", cap: "Recorded a program limit", range: "Recorded a giving range", date: "Recorded a date", rule: "Recorded an eligibility rule" }[use];
    await audit(q, "finding", f.org_id, `${name}: ${what.toLowerCase()}`, f.quote, b, who);
    return { summary: what };
  });
}
async function addGate(q: Db, orgId: string, rule: string, state: string, basis: string, cell: string, name: string, src: string) {
  const id = `${orgId}/gate/${slug(rule).slice(0, 80)}`;
  await q.query("insert into gate(id,org_id,rule,state,origin,basis,cell,src) values($1,$2,$3,$4,'staff',$5,$6,$7) on conflict(id) do update set state=excluded.state, origin='staff', basis=excluded.basis, checked_at=now()", [id, orgId, rule, state, basis, cell, src]);
  if (state !== "pass") await q.query("insert into question(id,org_id,kind,target,text,why) values($1,$2,'gate',$3,$4,$5) on conflict(id) do update set status='open'", [`q/${id}`, orgId, id, `Can RSF confirm: ${rule}?`, `${name} cannot move forward until this is settled.`]);
}

export async function decideCandidate(id: string, b: In) {
  const to = one(b.to, ["accepted", "rejected", "duplicate"] as const, "what to do with it"), who = need(b.by, "Your name"), reason = need(b.reason, "A reason");
  return tx(async (q) => {
    const c = (await q.query<{ name: string; program: string | null; url: string | null; place: string | null; state: string; why: string; org_id: string | null; ein: string | null }>("select * from candidate where id=$1 for update", [id])).rows[0];
    if (!c) throw new Refused("That prospect does not exist.", 404);
    if (c.org_id) throw new Refused("It is already on the long list.", 409);
    let orgId: string | null = null;
    if (to === "accepted") {
      const name = c.program ? `${c.name}: ${c.program}` : c.name; orgId = slug(name).slice(0, 90);
      if ((await q.query("select 1 from org where id=$1", [orgId])).rows.length) throw new Refused("An organization with this name is already listed. Mark this one as a duplicate.", 409);
      const kind = one(b.kind ?? "foundation", ["foundation", "company"] as const, "foundation or company");
      await q.query("insert into source(id,title,kind,audience,handling,digest) values('web','Public web page','web','internal','Public page read by the app or a researcher. Clear exact wording before using it outside RSF.','live') on conflict(id) do nothing");
      // Filing pages describe a prospect; they are not its website.
      const site = c.url && !/propublica\.org|grants\.gov|google\.com/.test(c.url) ? c.url : null;
      await q.query("insert into org(id,name,kind,cohort,website,place,focus,decision,source_id,cell) values($1,$2,$3,'institution',$4,$5,'[]','Added from research. Not rated yet.','web','Research')", [orgId, name, kind, site, c.place]);
      await addClaim(q, orgId, `${orgId}/notes`, "notes", [c.why, reason].filter(Boolean).join(" "), c.url ? [c.url] : [], "Research round");
    }
    await q.query("update candidate set state=$2, reason=$3, org_id=$4 where id=$1", [id, to, reason, orgId]);
    const kept = orgId ?? (to === "duplicate" ? (await q.query<{ id: string }>("select o.id from candidate c join org o on o.id=c.twin where c.id=$1", [id])).rows[0]?.id : null);
    if (kept) await linkAwards(q, id, kept);
    await audit(q, "candidate", orgId ?? c.name, `${to === "accepted" ? "Added to the long list" : to === "rejected" ? "Passed on" : "Marked as a duplicate"}: ${c.name}`, c.state, { to, reason }, who);
    return { orgId };
  });
}

/** For searches the app cannot run itself. A search that found nothing is still worth keeping. */
export async function logSearch(b: In) {
  const strategy = one(b.strategy, STRATEGIES.map((s) => s.key), "a strategy"), query = need(b.query, "What you searched for"), who = need(b.by, "Your name"), found = b.found === "yes";
  const name = opt(b.name), url = opt(b.url) ? link(b.url) : null;
  if (name && !found) throw new Refused("You named a prospect but said nothing was found.");
  return tx(async (q) => {
    const cycle = (await q.query<{ id: string }>("select id from cycle where status='active' and kind='round'")).rows[0]?.id ?? null;
    const { rows: [s] } = await q.query<{ id: number }>("insert into search(cycle_id,strategy,provider,query,url,state,found,note,by_name) values($1,$2,'person',$3,$4,$5,$6,$7,$8) returning id", [cycle, strategy, query, url, found ? "ok" : "empty", found ? 1 : 0, opt(b.note) ?? "", who]);
    const n = name ? await addCandidate(q, { cycleId: cycle, searchId: s.id, strategy, name, url: url ?? undefined, domain: domainOf(url), why: opt(b.note) ?? "" }) : 0;
    await audit(q, "search", "research", `Searched “${query}”: ${found ? opt(b.note) ?? "found something" : "found nothing"}`, null, null, who);
    return { summary: name && !n ? "Logged. That prospect is already known." : name ? "Logged and added to review" : "Search logged" };
  });
}

export async function rate(orgId: string, b: In) {
  const key = one(b.criterion, CRITERIA.map((c) => c.key), "a criterion"), value = one(b.value, RATINGS, "a rating"), who = need(b.by, "Your name"), reason = need(b.reason, "What makes it that rating");
  await tx(async (q) => {
    const name = await orgName(q, orgId), p = (await q.query<{ revision: number; value: string }>("select revision,value from rating where org_id=$1 and criterion=$2 and current", [orgId, key])).rows[0];
    await q.query("update rating set current=false where org_id=$1 and criterion=$2", [orgId, key]);
    await q.query("insert into rating(org_id,criterion,value,revision,origin,reason) values($1,$2,$3,$4,'staff',$5)", [orgId, key, value, (p?.revision ?? 0) + 1, `${who}: ${reason}`]);
    await audit(q, "rating", orgId, `${name}: ${CRITERIA.find((c) => c.key === key)!.label} changed from ${p?.value ?? "Unknown"} to ${value}. ${reason}`, p?.value ?? null, value, who);
  });
  return { ok: true };
}

export async function addPerson(orgId: string, b: In) {
  const name = need(b.name, "A name"), title = need(b.title, "A current title"), why = need(b.why, "Why this is the right person"), url = link(b.url, "The page that shows this person's role"), who = need(b.by, "Your name");
  await tx(async (q) => {
    const org = await orgName(q, orgId);
    await q.query("insert into person(id,org_id,name,title,channel,why,url,cell,ord,origin,src) values($1,$2,$3,$4,$5,$6,$7,$8,(select coalesce(max(ord),-1)+1 from person where org_id=$2),'staff',$7) on conflict(id) do update set title=excluded.title, channel=excluded.channel, why=excluded.why, url=excluded.url, origin='staff', cell=excluded.cell", [`${orgId}/person/${slug(name)}`, orgId, name, title, opt(b.channel), why, url, `Added by ${who}`]);
    await audit(q, "person", orgId, `${org}: added ${name}, ${title}`, null, b, who);
  });
  return { ok: true };
}

export const KINDS = ["note", "introduction", "invitation", "meeting", "request", "decision", "payment"] as const;
export async function logInteraction(orgId: string, b: In) {
  const kind = one(b.kind, KINDS, "what happened"), when = day(b.day, "The date"), who = need(b.by, "Who was involved from RSF"), note = need(b.note, "What happened");
  if (when > new Date().toLocaleDateString("en-CA")) throw new Refused("That date has not happened yet. Plan it as a next step instead.");
  const outcome = kind === "decision" ? one(b.outcome, ["yes", "no", "later", "stop"] as const, "the decision") : null, amount = opt(b.amount) ? whole(b.amount, "The amount") : null, next = opt(b.next);
  if (kind === "payment" && amount == null) throw new Refused("Enter the amount received.");
  if (outcome === "stop" && next) throw new Refused("They asked for no more contact, so there is no next step to set.");
  return tx(async (q) => {
    const name = await orgName(q, orgId);
    const a = (await q.query<{ id: string; status: string }>("select id,status from action where org_id=$1 for update", [orgId])).rows[0];
    if (next && a?.status === "suppressed") throw new Refused(`${name} asked not to be contacted. Record a new staff answer before planning anything.`, 409);
    await q.query("insert into interaction(org_id,person,kind,day,by_name,note,outcome,amount) values($1,$2,$3,$4,$5,$6,$7,$8)", [orgId, opt(b.person), kind, when, who, note, outcome, amount]);
    if (outcome === "stop") await q.query("insert into action(id,org_id,text,caution,status) values($1,$2,$3,$4,'suppressed') on conflict(id) do update set text=excluded.text, ask='', caution=excluded.caution, status='suppressed', updated_at=now()", [a?.id ?? `${orgId}/next`, orgId, `Do not contact ${name}`, `They asked for no more contact on ${when}. Leave them out of group invitations too.`]);
    else if (next) await q.query("insert into action(id,org_id,text,ask,caution,owner,due) values($1,$2,$3,$6,'',$4,$5) on conflict(id) do update set text=excluded.text, ask=excluded.ask, caution='', owner=coalesce(excluded.owner,action.owner), due=excluded.due, status='open', updated_at=now()", [a?.id ?? `${orgId}/next`, orgId, next, opt(b.owner), opt(b.due) ? day(b.due, "The due date") : null, opt(b.ask) ?? ""]);
    await audit(q, "interaction", orgId, `${name}: ${kind} on ${when}`, null, b, who);
    return { summary: outcome === "stop" ? "Saved. Outreach to them is now off." : next ? "Saved, with a new next step" : "Saved" };
  });
}

export async function saveNeed(id: string | null, b: In) {
  const who = need(b.by, "Your name"), title = need(b.title, "A short name for the need"), purpose = one(b.purpose, PURPOSES.map((p) => p.key), "what the money is for"), amount = whole(b.amount, "The amount", 1), uses = need(b.uses, "What the money pays for"), key = id || `${slug(title).slice(0, 60)}-${uid(title, Date.now()).slice(0, 4)}`;
  await tx(async (q) => {
    const old = id ? (await q.query("select * from need where id=$1", [id])).rows[0] : null; if (id && !old) throw new Refused("That need does not exist.", 404);
    await q.query(`insert into need(id,title,purpose,amount,uses,people,place,needed_by,hours,outcome,by_name,closed) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      on conflict(id) do update set title=excluded.title,purpose=excluded.purpose,amount=excluded.amount,uses=excluded.uses,people=excluded.people,place=excluded.place,needed_by=excluded.needed_by,hours=excluded.hours,outcome=excluded.outcome,by_name=excluded.by_name,closed=excluded.closed,updated_at=now()`,
      [key, title, purpose, amount, uses, opt(b.people) ?? "", opt(b.place) ?? "", opt(b.neededBy) ? day(b.neededBy, "The date") : null, opt(b.hours) ? whole(b.hours, "Staff hours") : null, opt(b.outcome) ?? "", who, b.closed === true || b.closed === "yes"]);
    await audit(q, "need", key, `${old ? "Changed" : "Added"} funding need: ${title}`, old, b, who);
  });
  return { id: key };
}

export async function saveConcept(b: In) {
  const decision = one(b.decision, ["accept", "defer", "reject"] as const, "a decision"), who = need(b.by, "Your name"), reason = need(b.reason, "A reason"), kind = one(b.kind, ["meeting", "event", "pilot"] as const, "an option");
  await tx(async (q) => {
    const name = await orgName(q, b.orgId), n = (await q.query<{ title: string }>("select title from need where id=$1", [b.needId])).rows[0]; if (!n) throw new Refused("Choose a funding need.", 404);
    const a = (await q.query<{ id: string; status: string }>("select id,status from action where org_id=$1", [b.orgId])).rows[0];
    if (decision === "accept" && a?.status === "suppressed") throw new Refused(`${name} asked not to be contacted.`, 409);
    await q.query("insert into concept(id,org_id,need_id,kind,plan,decision,reason,by_name) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(id) do update set plan=excluded.plan, decision=excluded.decision, reason=excluded.reason, by_name=excluded.by_name, at=now()", [`${b.orgId}/${b.needId}/${kind}`, b.orgId, b.needId, kind, JSON.stringify(b.plan ?? {}), decision, reason, who]);
    await audit(q, "concept", String(b.orgId), `${name}: ${{ accept: "chose", defer: "put off", reject: "ruled out" }[decision]} the ${{ meeting: "short meeting", event: "event invitation", pilot: "pilot" }[kind]} for ${n.title}`, null, b, who);
  });
  return { ok: true };
}

export async function saveComparable(b: In) {
  const name = need(b.name, "A name"), who = need(b.by, "Your name");
  await tx(async (q) => {
    await q.query("insert into comparable(name,place,mission,revenue,role,why,question,url,by_name) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(name) do update set place=excluded.place,mission=excluded.mission,revenue=excluded.revenue,role=excluded.role,why=excluded.why,question=excluded.question,url=excluded.url,by_name=excluded.by_name",
      [name, need(b.place, "A location"), need(b.mission, "A one-sentence mission"), need(b.revenue, "Revenue and its year, or “not found”"), one(b.role, ["competitor", "financial peer", "aspirational"] as const, "a role"), need(b.why, "Why it is comparable"), opt(b.question) ?? "", link(b.url), who]);
    await audit(q, "peer", name, `Recorded ${name} as a comparable nonprofit`, null, b, who);
  });
  return { ok: true };
}
export async function pickComparable(name: string, b: In) {
  await tx(async (q) => {
    if (b.picked === true && (await q.query<{ n: number }>("select count(*)::int n from comparable where picked and name<>$1", [name])).rows[0].n >= 3) throw new Refused("Three are already chosen. Take one off first.", 409);
    if (!(await q.query("update comparable set picked=$2 where name=$1 returning name", [name, b.picked === true])).rows.length) throw new Refused("That organization is not recorded.", 404);
    await audit(q, "peer", name, `${b.picked === true ? "Chose" : "Took off"} ${name} as one of the three peers`);
  });
  return { ok: true };
}
export async function savePractice(b: In) {
  const who = need(b.who, "Who does this"), workflow = need(b.workflow, "What they do"), name = need(b.by, "Your name");
  await tx(async (q) => {
    await q.query("insert into practice(id,who,workflow,problem,result,needs,relevance,unmeasured,basis,url,by_name) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(id) do update set problem=excluded.problem,result=excluded.result,needs=excluded.needs,relevance=excluded.relevance,unmeasured=excluded.unmeasured,basis=excluded.basis,url=excluded.url,by_name=excluded.by_name",
      [uid(who.toLowerCase(), workflow.toLowerCase()), who, workflow, need(b.problem, "The problem it solves"), need(b.result, "The result reported, or “none reported”"), need(b.needs, "What it takes to run"), need(b.relevance, "Why it matters to RSF"), need(b.unmeasured, "What nobody has measured"), one(b.basis, ["self-reported", "vendor", "independent"] as const, "who reported the result"), link(b.url), name]);
    await audit(q, "practice", who, `Recorded an AI practice at ${who}`, null, b, name);
  });
  return { ok: true };
}

/** Course answers belong to the person who wrote them, so every save keeps the author and the older version. */
export async function saveWriting(key: string, b: In) {
  if (!FIELDS.some((f) => f.key === key)) throw new Refused("That section does not exist.", 404);
  const author = need(b.author, "Your name"), body = String(b.body ?? "").trim(), expected = Number(b.expectedRevision ?? 0);
  return tx(async (q) => {
    const p = (await q.query<{ revision: number; body: string }>("select revision,body from writing where key=$1 for update", [key])).rows[0];
    if ((p?.revision ?? 0) !== expected) throw new Refused("This section was saved somewhere else. Reload before editing.", 409);
    if (p?.body === body) return { revision: p.revision };
    const rev = expected + 1;
    await q.query("insert into writing(key,body,author,revision) values($1,$2,$3,$4) on conflict(key) do update set body=excluded.body, author=excluded.author, revision=excluded.revision, at=now()", [key, body, author, rev]);
    await q.query("insert into writing_revision(key,revision,body,author) values($1,$2,$3,$4)", [key, rev, body, author]);
    await audit(q, "writing", key, `Saved ${key}, revision ${rev}`, null, null, author);
    return { revision: rev };
  });
}

export async function takeSnapshot(b: In) {
  const name = need(b.name, "A name"), ps = await getProspects();
  await tx(async (q) => { await q.query("insert into snapshot(name,actor,data) values($1,$2,$3)", [name, ACTOR, JSON.stringify(await snap(q, ps))]); await audit(q, "snapshot", "cycle", `Saved a snapshot: ${name}`); });
  return { ok: true };
}
