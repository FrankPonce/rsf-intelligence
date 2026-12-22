import { Start } from "@/components/start";
import { getMarks } from "@/db/intel";
import { aiOn, getReady } from "@/db/letters";
export default async function Page({ searchParams }: { searchParams: Promise<{ org?: string }> }) { return <Start marks={await getMarks()} list={await getReady()} first={(await searchParams).org} ai={aiOn()} hosted={!!process.env.RSF_HOSTED} />; }
