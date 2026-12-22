import { Pipeline } from "@/components/pipeline"; import { getProspects, getShortlist } from "@/db/queries";
export default async function Page() { const s = await getShortlist(); return <Pipeline key={s.revision} ps={(await getProspects()).filter((p) => p.cohort === "institution")} rows={s.rows} revision={s.revision} note={s.note} />; }
