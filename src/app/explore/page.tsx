import { LOOK } from "@/db/client";
import { Suspense } from "react";
import { Explore } from "@/components/explore";
import { asProspect, getIntel } from "@/db/intel";
import { getGivers, giverRow } from "@/db/donors";
import { getProspects } from "@/db/queries";
export default async function Page({ searchParams }: { searchParams: Promise<{ sel?: string }> }) {
  const people = (await getGivers()).filter((d) => d.state === "new").map(giverRow), ps = await getProspects(), finds = (await getIntel())?.finds ?? [], fresh = finds.filter((f) => !f.orgId && f.state === "new");
  const sel = (await searchParams).sel ?? ps.find((p) => p.rank === 1)?.id, first = finds.find((f) => (sel?.startsWith("find:") ? "find:" + f.key === sel : !!f.orgId && f.orgId === sel)) ?? null;
  return <Suspense><Explore all={[...ps, ...fresh.map((f, i) => ({ ...asProspect(f), decision: i < 5 ? "top" : "" })), ...people]} finds={finds.map(({ key, orgId, offers: [o], reasons: [r] }) => ({ key, orgId, idea: o ? { id: o.id, title: o.title, points: o.points } : null, sign: r ? { kind: r.kind, text: r.text } : null }))} first={first} hosted={LOOK} /></Suspense>;
}
