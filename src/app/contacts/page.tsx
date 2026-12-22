import { Contacts } from "@/components/contacts"; import { getProspects } from "@/db/queries";
export default async function Page() { return <Contacts ps={await getProspects()} />; }
