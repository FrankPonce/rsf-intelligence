import sharp from "sharp";
import { audit, DATASET, db, type Db } from "./client";
import { need, Refused, tx } from "./mutations";
import { link, opt, uid, whole, type In } from "./records";
import { slug } from "@/domain/rules";
import { findTwin } from "@/domain/research";
import { findPortrait, pageNamesOrg, teamLinks } from "@/domain/portrait";
import { addCandidate, knownNames } from "@/research/engine";
import { fetchPublic } from "@/research/fetch";

/** A person who gives, kept apart from institutions: no eligibility rules, and never on the course shortlist. */
export async function addIndividual(b: In) {
  const name = need(b.name, "A name"), who = need(b.by, "Your name"), tie = need(b.tie, "How they know RSF"), basis = need(b.basis, "Where this came from"), id = `person-${slug(name)}`, knows = opt(b.knows);
  if (name.split(/\s+/).length < 2) throw new Refused("Enter a first and last name.");
  await tx(async (q) => {
    if ((await q.query("select 1 from org where id=$1", [id])).rows.length) throw new Refused(`${name} is already on file.`, 409);
    await q.query("insert into source(id,title,kind,audience,handling,digest) values('staff','Added by RSF staff','staff','internal','Personal information about a donor. Keep it inside RSF.','staff') on conflict(id) do nothing");
    await q.query("insert into org(id,name,kind,cohort,place,focus,need,decision,source_id,cell) values($1,$2,'individual','individual',$3,$4,$5,'Added by a person. Not scored.','staff',$6)", [id, name, opt(b.place), JSON.stringify([opt(b.interest)].filter(Boolean)), opt(b.interest), `Added by ${who}`]);
    await q.query("insert into claim(id,revision,org_id,field,text,source_id,cell,audience,origin) values($1,1,$2,'link',$3,'staff',$4,'internal','staff')", [`${id}/link`, id, `${tie} Source: ${basis}`, `Added by ${who}`]);
    await q.query("insert into person(id,org_id,name,title,channel,why,cell,origin) values($1,$2,$3,'Individual donor',$4,$5,$6,'staff')", [`${id}/person/${slug(name)}`, id, name, opt(b.channel), tie, `Added by ${who}`]);
    if (knows) {
      const e = `${id}/edge/knows`;
      await q.query("insert into edge(id,org_id,step,from_node,verb,to_node,state,note,origin,cell) values($1,$2,0,$3,'knows',$4,'reported',$5,'staff',$6)", [e, id, knows, name, `Reported by ${who}`, `Added by ${who}`]);
    }
    await audit(q, "individual", id, `Added individual donor ${name}`, null, null, who);
  });
  return { orgId: id, summary: `${name} added` };
}

export async function saveAward(b: In) {
  const recipient = need(b.recipient, "Which nonprofit got the grant"), funder = need(b.funder, "Who gave it"), url = link(b.url, "The page that shows the grant"), who = need(b.by, "Your name"), year = opt(b.year) ? whole(b.year, "The year", 1950) : null, amount = opt(b.amount) ? whole(b.amount, "The amount", 1) : null;
  if (year && year > new Date().getFullYear() + 1) throw new Refused("Check the year.");
  if (/reggie stephens/i.test(recipient)) throw new Refused("Use this for grants to other nonprofits. Record RSF's own gifts in the funder's history.");
  await tx(async (q) => {
    await q.query("insert into award(id,recipient,funder,amount,year,purpose,url,by_name,src) values($1,$2,$3,$4,$5,$6,$7,$8,$7) on conflict(id) do update set amount=excluded.amount, purpose=excluded.purpose, url=excluded.url, src=excluded.src, by_name=excluded.by_name", [uid(recipient.toLowerCase(), funder.toLowerCase(), year), recipient, funder, amount, year, opt(b.purpose) ?? "", url, who]);
    await audit(q, "award", recipient, `Recorded a grant from ${funder} to ${recipient}${year ? `, ${year}` : ""}`, null, b, who);
  });
  return { summary: "Grant recorded" };
}
/** A grant to someone like us is a precedent, not a promise, so it shows as one past award and never as a range. */
export async function linkAwards(q: Db, candidateId: string, orgId: string) {
  const { rows } = await q.query<{ id: string; recipient: string; amount: number | null; year: number | null; url: string }>("update award set org_id=$2 where candidate_id=$1 returning id,recipient,amount,year,url", [candidateId, orgId]);
  for (const a of rows) await awardAmount(q, a, orgId);
}
const awardAmount = async (q: Db, a: { id: string; recipient: string; amount: number | null; year: number | null; url: string }, orgId: string) => { if (a.amount) await q.query("insert into amount(id,org_id,kind,label,min,max,cell,origin,src) values($1,$2,'award',$3,null,$4,'Grant trail','staff',$5) on conflict(id) do nothing", [`${orgId}/amount/award-${a.id}`, orgId, `To ${a.recipient}${a.year ? `, ${a.year}` : ""}`, a.amount, a.url]); };

/** Takes the funder behind someone else's grant and puts it through the same checks as any other prospect. */
export async function testAward(id: string, b: In) {
  const who = need(b.by, "Your name");
  return tx(async (q) => {
    const a = (await q.query<{ id: string; recipient: string; funder: string; amount: number | null; year: number | null; purpose: string; url: string; org_id: string | null; candidate_id: string | null }>("select * from award where id=$1 for update", [id])).rows[0];
    if (!a) throw new Refused("That grant is not recorded.", 404);
    if (a.org_id || a.candidate_id) throw new Refused("This funder is already being looked at.", 409);
    const known = await knownNames(q), twin = findTwin({ name: a.funder }, known), org = twin && (await q.query<{ name: string }>("select name from org where id=$1", [twin.id])).rows[0];
    if (org && twin) {
      await q.query("update award set org_id=$2 where id=$1", [id, twin.id]); await awardAmount(q, a, twin.id);
      await audit(q, "award", twin.id, `Linked a grant to ${a.recipient} with ${org.name}`, null, null, who);
      return { summary: `${org.name} is already on file, so the grant was added to its record.` };
    }
    if (twin) { await q.query("update award set candidate_id=$2 where id=$1", [id, twin.id]); return { summary: `${a.funder} is already waiting under To review. The grant was attached to it.` }; }
    const cid = await addCandidate(q, { cycleId: null, searchId: null, strategy: "directory", name: a.funder, url: a.url, src: a.url, why: `Gave ${a.amount ? `$${a.amount.toLocaleString("en-US")}` : "a grant"} to ${a.recipient}${a.year ? ` in ${a.year}` : ""}${a.purpose ? ` for ${a.purpose}` : ""}. Check whether RSF could apply for the same money.` });
    if (!cid) throw new Refused("That funder was already reviewed. Look under To review with decided ones shown.", 409);
    await q.query("update award set candidate_id=(select id from candidate where name=$2 order by at desc limit 1) where id=$1", [id, a.funder]);
    await audit(q, "award", a.funder, `Sent ${a.funder} to review because it funded ${a.recipient}`, null, null, who);
    return { summary: `${a.funder} is now under To review.` };
  });
}

const shrink = (b: Buffer) => sharp(b, { limitInputPixels: 60_000_000 }).rotate().resize(360, 360, { fit: "cover", position: "top", withoutEnlargement: false }).flatten({ background: "#fff" }).jpeg({ quality: 82 }).toBuffer();
type P = { id: string; org_id: string; name: string; url: string | null; org: string; website: string | null };
const person = async (id: string) => { const p = (await (await db()).query<P>("select p.id,p.org_id,p.name,p.url,o.name org,o.website from person p join org o on o.id=p.org_id where p.id=$1", [id])).rows[0]; if (!p) throw new Refused("That contact does not exist.", 404); return p; };
const store = (p: P, x: { jpg: Buffer; page: string; image: string | null; proof: string; state: string; by: string }) => tx(async (q) => {
  await q.query("insert into photo(person_id,org_id,jpg,page_url,image_url,proof,state,by_name) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(person_id) do update set jpg=excluded.jpg,page_url=excluded.page_url,image_url=excluded.image_url,proof=excluded.proof,state=excluded.state,by_name=excluded.by_name,at=now()", [p.id, p.org_id, x.jpg.toString("base64"), x.page, x.image, x.proof, x.state, x.by]);
  await audit(q, "photo", p.org_id, `${p.org}: ${x.state === "shown" ? "added" : "suggested"} a photo of ${p.name}. ${x.proof}`, null, { page: x.page }, x.by);
});

/** Looks on the page that shows this person's role, then the organization's own site. A photo of the wrong person is worse than none. */
export async function findPhoto(id: string) {
  if (DATASET === "demo") throw new Refused("The demo never goes online, so it does not look for photos.", 403);
  const p = await person(id), had = (await (await db()).query<{ state: string; image_url: string | null }>("select state,image_url from photo where person_id=$1", [id])).rows[0];
  if (had?.state === "shown") return { summary: "They already have a photo." };
  const pages = [...new Set([p.url, p.website].filter((u): u is string => !!u))]; if (!pages.length) throw new Refused("Add the page that shows their role first.", 422);
  const notes: string[] = [];
  for (let i = 0; i < pages.length && i < 7; i++) {
    const u = pages[i];
    try {
      const { url, body } = await fetchPublic(u), where = pageNamesOrg(body, url, { name: p.org, website: p.website }), hit = where && findPortrait(body, p.name, url);
      if (!hit && where === "own" && pages.length < 6) for (const l of teamLinks(body, url)) if (!pages.includes(l)) pages.push(l);
      if (!hit) { notes.push(`${new URL(url).hostname}: ${where ? "no picture next to their name" : `the page does not mention ${p.org}`}`); continue; }
      if (had?.state === "rejected" && had.image_url === hit.src) { notes.push(`${new URL(url).hostname}: only the picture you turned down`); continue; }
      const img = await fetchPublic(hit.src, { types: /^image\/(jpeg|png|webp|avif)/i, max: 12_000_000 }), meta = await sharp(img.raw).metadata();
      if ((meta.width ?? 0) < 80 || (meta.height ?? 0) < 80 || (meta.width ?? 1) / (meta.height ?? 1) > 2.2) { notes.push(`${new URL(url).hostname}: the picture is not a portrait`); continue; }
      const sure = hit.sure && where === "own";
      await store(p, { jpg: await shrink(img.raw), page: url, image: hit.src, proof: `${hit.proof} on ${where === "own" ? `${p.org}'s own site` : `a page that names ${p.org}`}.`, state: sure ? "shown" : "suggested", by: "App" });
      return { summary: sure ? "Photo added" : "Found one. Check that it is them." };
    } catch (e) { notes.push(`${new URL(u).hostname}: ${(e as Error).message}`); }
  }
  return { summary: `No photo found. ${notes.join("; ")}` };
}
/** For a photo a person found, for example on LinkedIn, which the app does not read. They say which page shows it. */
export async function putPhoto(id: string, b: In) {
  const who = need(b.by, "Your name"), page = link(b.page, "The page the photo came from"), p = await person(id), raw = Buffer.from(String(b.data ?? "").replace(/^data:[^,]*,/, ""), "base64");
  if (b.checked !== "yes" && b.checked !== true) throw new Refused(`Confirm that the page also names ${p.org}.`);
  if (!raw.length || raw.length > 10_000_000) throw new Refused("Choose a picture up to 10 MB.");
  let jpg: Buffer; try { jpg = await shrink(raw); } catch { throw new Refused("That file is not a picture the app can open."); }
  await store(p, { jpg, page, image: null, proof: `${who} matched it on ${new URL(page).hostname.replace("www.", "")}, which also names ${p.org}.`, state: "shown", by: who });
  return { summary: "Photo added" };
}
export async function decidePhoto(id: string, b: In) {
  const who = need(b.by, "Your name"), ok = b.ok === true, p = await person(id);
  await tx(async (q) => {
    const r = await q.query(ok ? "update photo set state='shown', by_name=$2 where person_id=$1 and jpg is not null returning 1" : "update photo set state='rejected', jpg=null, by_name=$2 where person_id=$1 returning 1", [id, who]);
    if (!r.rows.length) throw new Refused("There is no photo to decide on.", 404);
    await audit(q, "photo", p.org_id, `${p.org}: ${ok ? "confirmed" : "removed"} the photo of ${p.name}`, null, null, who);
  });
  return { summary: ok ? "Confirmed" : "Removed" };
}
export const photoFile = async (id: string) => { const r = (await (await db()).query<{ jpg: string | null }>("select jpg from photo where person_id=$1", [id])).rows[0]; if (!r?.jpg) throw new Refused("Not found.", 404); return Buffer.from(r.jpg, "base64"); };
