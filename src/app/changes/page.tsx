import { Changes } from "@/components/changes"; import { Head } from "@/components/ui"; import { getSaves, SAVES } from "@/db/client";
export default async function Page() { return <><Head title="Recent changes" sub="Everything saved on the site, newest first" search={false} /><Changes rows={await getSaves()} here={SAVES} /></>; }
