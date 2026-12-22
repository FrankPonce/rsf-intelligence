import { Suspense } from "react";
import { Explore } from "@/components/explore";
import { getProspects } from "@/db/queries";
export default async function Page() { return <Suspense><Explore all={await getProspects()} /></Suspense>; }
