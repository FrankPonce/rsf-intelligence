import { audit, DATASET } from "@/db/client";
import { Refused, tx } from "@/db/mutations";
import { fetchPublic } from "./fetch";

/** Opens a submitted link the way a stranger would, with no sign-in, and records whether it loads. */
export async function checkDocLink(requirement: string) {
  if (DATASET === "demo") throw new Refused("The demo never goes online, so links are not checked here.", 403);
  const url = await tx(async (q) => (await q.query<{ link: string | null }>("select link from attestation where requirement=$1", [requirement])).rows[0]?.link);
  if (!url) throw new Refused("Record a link first.", 404);
  let state: "open" | "closed" = "closed", note = "";
  try { const r = await fetchPublic(url); if (/(^|\.)accounts\.google\.com$/.test(new URL(r.url).hostname) || /ServiceLogin/.test(r.url)) note = "It asks for a sign-in."; else state = "open"; } catch (e) { note = (e as Error).message; }
  await tx(async (q) => {
    await q.query("update attestation set link_state=$2, link_checked=now() where requirement=$1", [requirement, state]);
    await audit(q, "link", requirement, state === "open" ? `${requirement} link opens without a sign-in` : `${requirement} link does not open for others. ${note}`);
  });
  return { summary: state === "open" ? "Anyone with the link can open it." : `Reviewers cannot open it. ${note}` };
}
