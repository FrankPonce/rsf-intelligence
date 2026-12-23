import { Refused } from "@/db/mutations";
import { SAVES } from "@/db/client";
export const HOSTED = !!process.env.RSF_HOSTED;
/**
 * On this computer there is no sign-in, so the app only answers this machine, and only its own pages may write.
 * The live site sits behind a passcode (see src/proxy.ts). People there can do the everyday work. Jobs that need this computer's disk or run for a long time stay here.
 * The open demo is for looking: it can make files but not change records.
 */
const EVERYDAY = new Set(["about", "actions", "undo", "notes", "questions", "shortlist", "finds", "donors", "letters", "drafts", "interactions", "needs", "concepts", "people", "individuals", "ratings", "clearance", "photos", "awards", "facts", "research", "opinions"]);
export function guard(req: Request, write: boolean, makesFile = false, type = "application/json") {
  const host = req.headers.get("host") ?? "", origin = req.headers.get("origin");
  if (!HOSTED && !["localhost", "127.0.0.1", "[::1]"].includes(host.replace(/:\d+$/, ""))) throw new Refused("This app only runs locally.", 403);
  if (write && (!req.headers.get("content-type")?.startsWith(type) || (origin && new URL(origin).host !== host))) throw new Refused("Request refused.", 403);
  if (write && HOSTED && !makesFile && !(SAVES && EVERYDAY.has(new URL(req.url).pathname.split("/")[2]))) throw new Refused(SAVES ? "That one only works on the computer the app was set up on." : "This is the demo, so changes are switched off here.", 403);
}
