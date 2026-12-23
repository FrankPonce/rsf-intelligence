import { AboutForm } from "@/components/about"; import { Head } from "@/components/ui"; import { getStory } from "@/db/about";
export default async function Page() { const s = await getStory(); return <><Head title="About RSF" sub="What emails, proposals and research say about you" search={false} /><AboutForm key={s.revision} story={s} /></>; }
