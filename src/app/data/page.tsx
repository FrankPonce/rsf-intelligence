import Link from "next/link"; import { Automatic, Backups, Files, Merges, Sources } from "@/components/data"; import { Head } from "@/components/ui";
import { listBackups } from "@/db/backup"; import { getProspects } from "@/db/queries"; import { listRecordings } from "@/db/recordings"; import { getDocs, getMerges, listSources } from "@/db/sources";
import { FIELDS, DOCS } from "@/domain/coursework"; import { entityKey } from "@/domain/research"; import { getSchedule } from "@/research/engine";
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; file?: string }> }) {
  const { tab = "files", file } = await searchParams, ps = await getProspects(), orgs = ps.filter((p) => p.cohort !== "event").map((p) => [p.id, p.rank ? `${p.rank}. ${p.name}` : p.name] as [string, string]);
  const tabs = [["files", "Bring in a file"], ["sources", "Sources"], ["merge", "Duplicates"], ["auto", "Automatic checks"], ["backup", "Backups"]];
  let body;
  if (tab === "sources") body = <Sources items={await listSources()} />;
  else if (tab === "merge") { const by = new Map<string, string[]>(); for (const p of ps) if (p.cohort !== "event") { const k = entityKey(p.name); if (k) by.set(k, [...(by.get(k) ?? []), p.id]); } body = <Merges orgs={orgs} likely={[...by.values()].filter((x) => x.length > 1)} rows={await getMerges()} />; }
  else if (tab === "auto") body = <Automatic s={await getSchedule()} />;
  else if (tab === "backup") body = <Backups rows={await listBackups()} recordings={await listRecordings()} />;
  else { const docs = await getDocs(); body = <Files docs={docs.map(({ passages, tables, ...d }) => ({ ...d, n: passages.length + tables.reduce((t, x) => t + x.rows.length, 0) }))} cur={docs.find((d) => d.id === file) ?? null} orgs={orgs} sections={DOCS.flatMap((d) => FIELDS.filter((f) => f.doc === d.id).map((f) => [f.key, `${d.title}: ${f.label}`] as [string, string])).concat([["E05/synthesis", "AI practices: What they add up to"]])} />; }
  return <><Head title="Files and backups" sub="What the app knows and where it came from" /><nav className="filters" aria-label="Files and backups">{tabs.map(([k, l]) => <Link key={k} className="chip" aria-current={tab === k ? "page" : undefined} href={`/data?tab=${k}`}>{l}</Link>)}</nav>{body}</>;
}
