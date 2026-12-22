import { Studio } from "@/components/studio";
import { getDraft } from "@/db/mutations";
import { getProspects } from "@/db/queries";
import { FORMATS, type Format } from "@/domain/compose";
export default async function Page({ searchParams }: { searchParams: Promise<{ org?: string; format?: string }> }) {
  const sp = await searchParams, ps = (await getProspects()).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)), p = ps.find((x) => x.id === sp.org && x.cohort !== "event") ?? null, format = (FORMATS.find((f) => f.key === sp.format)?.key ?? "brief") as Format;
  return <Studio ps={ps} p={p} format={format} draft={p ? await getDraft(p.id, format) : null} />;
}
