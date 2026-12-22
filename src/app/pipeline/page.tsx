import { Pipeline } from "@/components/pipeline"; import { getIntel, winners } from "@/db/intel"; import { getProspects, getShortlist } from "@/db/queries";
export default async function Page() {
  const s = await getShortlist(), five = winners(await getIntel()).slice(0, 5), same = five.every((f, i) => f.orgId && s.rows[i]?.orgId === f.orgId);
  return <Pipeline key={s.revision} ps={(await getProspects()).filter((p) => p.cohort === "institution")} rows={s.rows} revision={s.revision} note={s.note} ready={same ? [] : five.map((f) => f.name)} />;
}
