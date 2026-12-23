import { LOOK } from "@/db/client";
import { redirect } from "next/navigation";
import { Studio } from "@/components/studio";
import { aiOn } from "@/db/letters";
import { getDraft } from "@/db/mutations";
import { getProspects } from "@/db/queries";
import { FORMATS, type Format } from "@/domain/compose";
export default async function Page({ searchParams }: { searchParams: Promise<{ org?: string; format?: string }> }) {
  const sp = await searchParams; if (LOOK) redirect(`/start${sp.org ? `?org=${encodeURIComponent(sp.org)}` : ""}`);
  const ps = (await getProspects()).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)), p = ps.find((x) => x.id === sp.org && x.cohort !== "event") ?? null, format = (FORMATS.find((f) => f.key === sp.format)?.key ?? "brief") as Format;
  return <Studio ai={aiOn()} ps={ps} p={p} format={format} draft={p ? await getDraft(p.id, format) : null} />;
}
