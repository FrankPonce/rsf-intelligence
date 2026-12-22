import { Refused } from "@/db/mutations";
export const HOSTED = !!process.env.RSF_HOSTED;
/**
 * On this computer there is no sign-in, so the app only answers this machine, and only its own pages may write.
 * The hosted copy sits behind a passcode (see src/proxy.ts) and is for viewing: it can make files but not change records.
 */
export function guard(req: Request, write: boolean, makesFile = false, type = "application/json") {
  const host = req.headers.get("host") ?? "", origin = req.headers.get("origin");
  if (!HOSTED && !["localhost", "127.0.0.1", "[::1]"].includes(host.replace(/:\d+$/, ""))) throw new Refused("This app only runs locally.", 403);
  if (write && (!req.headers.get("content-type")?.startsWith(type) || (origin && new URL(origin).host !== host))) throw new Refused("Request refused.", 403);
  if (write && HOSTED && !makesFile) throw new Refused("This is a viewing copy, so changes are switched off here.", 403);
}
