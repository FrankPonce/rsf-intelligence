/** Which idea an organization's email and drafts are about. The email's copy is the only one anything else may read. */
import { aimed } from "@/domain/opportunity";
import { choose, type Pin } from "@/domain/pin";
import { latestRun } from "./runs";
import { db } from "./client";
import { getIntel } from "./intel";
import type { Prospect } from "./queries";

/** Chosen from the latest research, for a new email. */
export async function freshPin(p: Prospect): Promise<Pin | null> {
  const intel = await getIntel(), run = (await latestRun())?.data; if (!run) return null;
  const f = intel!.finds.find((x) => x.orgId === p.id), c = f && run.cands.find((x) => x.judged && (x.org === p.id || x.name === f.name)); return c ? choose(aimed(run.opps ?? [], run.cands.map((x) => x.name)), c.id, p.action?.ask ?? "", run.id) : null;
}
/** The email's own idea when there is an email, even after newer research. Without one, whatever the next email would use. */
export async function pinFor(p: Prospect): Promise<Pin | null> {
  const row = (await (await db()).query<{ pin: Pin | null }>("select pin from letter where org_id=$1", [p.id])).rows[0]; return row ? row.pin : freshPin(p);
}
