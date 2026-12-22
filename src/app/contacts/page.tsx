import { Contacts } from "@/components/contacts"; import { DATASET } from "@/db/client"; import { getProspects } from "@/db/queries";
export default async function Page() { return <Contacts ps={await getProspects()} online={DATASET !== "demo" && !process.env.RSF_HOSTED} />; }
