import { Suspense } from "react";
import { Explore } from "@/components/explore";
import { asProspect, getIntel } from "@/db/intel";
import { getProspects } from "@/db/queries";
export default async function Page({ searchParams }: { searchParams: Promise<{ sel?: string }> }) {
  const ps = await getProspects(), finds = (await getIntel())?.finds ?? [], fresh = finds.filter((f) => !f.orgId && f.state === "new");
  const sel = (await searchParams).sel ?? ps.find((p) => p.rank === 1)?.id, first = finds.find((f) => (sel?.startsWith("find:") ? "find:" + f.key === sel : !!f.orgId && f.orgId === sel)) ?? null;
  return <Suspense><Explore all={[...ps, ...fresh.map((f, i) => ({ ...asProspect(f), decision: i < 5 ? "top" : "" }))]} finds={finds.map(({ key, orgId }) => ({ key, orgId }))} first={first} hosted={!!process.env.RSF_HOSTED} /></Suspense>;
}
