import { Start } from "@/components/start";
import { aiOn, getReady } from "@/db/letters";
export default async function Page({ searchParams }: { searchParams: Promise<{ org?: string }> }) { return <Start list={await getReady()} first={(await searchParams).org} ai={aiOn()} hosted={!!process.env.RSF_HOSTED} />; }
