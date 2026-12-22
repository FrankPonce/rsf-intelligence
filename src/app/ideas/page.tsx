import { Ideas } from "@/components/ideas";
import { getIdeas } from "@/db/ideas";
export default async function Page({ searchParams }: { searchParams: Promise<{ i?: string }> }) { return <Ideas d={await getIdeas()} first={(await searchParams).i} />; }
