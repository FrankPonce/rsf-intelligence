/** What RSF thinks of a find and what came of it. The search never writes here. */
import { cache } from "react";
import { ASKED, RESULTS, type Asked, type Opinion, type Result } from "@/domain/lanes";
import { audit, db } from "./client";
import { need, Refused, tx } from "./mutations";
import { one, opt, type In } from "./records";

export const getOpinions = cache(async (): Promise<Opinion[]> => (await (await db()).query<Opinion>("select id,title,marks,result,note,by_name as by,to_char(at,'YYYY-MM-DD') as day,tags from opinion order by at desc")).rows);
export async function saveOpinion(id: string, b: In, tags: string[] = []) {
  const who = need(b.by, "Your name"), title = need(b.title, "What this is about").slice(0, 200), given = (b.marks && typeof b.marks === "object" ? b.marks : {}) as Record<string, unknown>, marks = Object.fromEntries((Object.keys(ASKED) as Asked[]).flatMap((k) => (typeof given[k] === "boolean" ? [[k, given[k]]] : []))), result = opt(b.result) ? one(b.result, Object.keys(RESULTS) as Result[], "what happened") : null, note = (opt(b.note) ?? "").slice(0, 600);
  if (!/^[\w-]{3,60}$/.test(id)) throw new Refused("Not found.", 404); if (!Object.keys(marks).length && !result && !note) throw new Refused("Answer at least one question.");
  return tx(async (q) => {
    const was = (await q.query("select marks,result,note from opinion where id=$1", [id])).rows[0] ?? null;
    await q.query("insert into opinion(id,title,marks,result,note,by_name,tags) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do update set title=excluded.title, marks=excluded.marks, result=excluded.result, note=excluded.note, by_name=excluded.by_name, tags=coalesce(nullif(excluded.tags,'[]'::jsonb),opinion.tags), at=now()", [id, title, JSON.stringify(marks), result, note, who, JSON.stringify(tags)]);
    await audit(q, "opinion", id, `${title}: ${[...(Object.keys(marks) as Asked[]).map((k) => `${ASKED[k].toLowerCase()} ${marks[k] ? "yes" : "no"}`), ...(result ? [RESULTS[result].toLowerCase()] : [])].join(", ") || "a note"}`, was, { marks, result, note }, who); return { summary: "Saved." };
  });
}
