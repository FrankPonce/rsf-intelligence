/** RSF's own story, kept with every earlier version. */
import { cache } from "react";
import { OURS, shape, wrong, type About } from "@/domain/rsf";
import { audit, db } from "./client";
import { need, Refused, tx } from "./mutations";
const KEY = "about-rsf", read = (body: string): About => { try { return shape(JSON.parse(body)); } catch { return OURS; } };
export type Story = { about: About; revision: number; by: string; day: string };
export const getStory = cache(async (): Promise<Story> => { const r = (await (await db()).query<{ body: string; revision: number; author: string; day: string }>("select body,revision,author,to_char(at,'YYYY-MM-DD') as day from writing where key=$1", [KEY])).rows[0]; return r ? { about: read(r.body), revision: r.revision, by: r.author, day: r.day } : { about: OURS, revision: 0, by: "", day: "" }; });
export const getAbout = async () => (await getStory()).about;
export async function saveAbout(b: Record<string, unknown>) {
  const by = need(b.by, "Your name"), about = shape(b.about), bad = wrong(about), expected = Number(b.revision ?? 0); if (bad) throw new Refused(bad);
  return tx(async (q) => {
    const p = (await q.query<{ revision: number }>("select revision from writing where key=$1 for update", [KEY])).rows[0]; if ((p?.revision ?? 0) !== expected) throw new Refused("Someone else changed this page. Reload to see it, then make your change.", 409);
    const rev = expected + 1, body = JSON.stringify(about);
    await q.query("insert into writing(key,body,author,revision) values($1,$2,$3,$4) on conflict(key) do update set body=excluded.body, author=excluded.author, revision=excluded.revision, at=now()", [KEY, body, by, rev]);
    await q.query("insert into writing_revision(key,revision,body,author) values($1,$2,$3,$4)", [KEY, rev, body, by]);
    await audit(q, "about", KEY, "Changed what RSF says about itself", null, null, by); return { revision: rev };
  });
}
