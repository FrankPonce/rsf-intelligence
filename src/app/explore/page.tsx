import { Suspense } from "react";
import { Explore } from "@/components/explore";
import { asProspect, getIntel } from "@/db/intel";
import { getProspects } from "@/db/queries";
export default async function Page() {
  const ps = await getProspects(), finds = (await getIntel())?.finds ?? [], fresh = finds.filter((f) => !f.orgId && f.state === "new");
  return <Suspense><Explore all={[...ps, ...fresh.map((f, i) => ({ ...asProspect(f), decision: i < 5 ? "top" : "" }))]} finds={finds} hosted={!!process.env.RSF_HOSTED} /></Suspense>;
}
