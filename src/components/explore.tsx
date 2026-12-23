"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { PeopleLinks } from "./places";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BriefcaseBusiness, CalendarDays, Landmark, Lightbulb, List, MapPin, Share2, Sparkles, UserRound } from "lucide-react";
import type { Prospect } from "@/db/queries";
import type { Find } from "@/db/intel";
import { GiverPanel, useGivers } from "./donor";
import { Dossier } from "./dossier";
import { FindPanel, FindWait } from "./find";
import { Network } from "./network";
import { SignalIcon } from "./reasons";
import { Head, KindIcon, Lane, Rate, Warm } from "./ui";
import { sizeLabel } from "@/domain/door";
const MapView = dynamic(() => import("./map"), { ssr: false, loading: () => <p style={{ padding: 20 }}>Loading map</p> });

/** The same words as the status on each record. */
const STANDS = { go: "Good to go", dated: "Has a date", ask: "Ask them first", intro: "Invitation only", no: "Not a fit" };
const SIZES: [string, string, (n: number | null) => boolean][] = [["small", "Under $10,000", (n) => n != null && n < 10000], ["mid", "$10,000 to $50,000", (n) => n != null && n >= 10000 && n <= 50000], ["large", "Over $50,000", (n) => n != null && n > 50000], ["unknown", "Unknown", (n) => n == null]];

/** Whoever RSF can approach today comes first. */
const LINE = { eligible: 0, provisional: 1, blocked: 2 };
const order = (p: Prospect) => (p.cohort === "institution" ? 0 : p.cohort === "found" ? 1 : 2);
/** A find's full file is big, so the page carries only which ones exist and the one on show. The rest load quietly once the page is up. */
export type FindRef = Pick<Find, "key" | "orgId"> & { idea: { id: string; title: string; points: number } | null; sign: Pick<Find["reasons"][number], "kind" | "text"> | null };
const read = (key = "") => fetch(`/api/finds${key && `/${encodeURIComponent(key)}`}`).then((x) => (x.ok ? (x.json() as Promise<Find[]>) : []), () => []);
function useFile(finds: FindRef[], first: Find | null, key?: string) {
  const [files, setFiles] = useState<Record<string, Find>>({}), file = key ? files[key] ?? (first?.key === key ? first : undefined) : undefined, missing = file ? undefined : key;
  const keep = (r: Find[]) => setFiles((o) => ({ ...o, ...Object.fromEntries(r.map((f) => [f.key, f])) }));
  // The list is new after a save, so this runs again then.
  useEffect(() => { if (!finds.length) return; let on = true; const t = setTimeout(() => read().then((r) => on && keep(r)), 1200); return () => { on = false; clearTimeout(t); }; }, [finds]);
  useEffect(() => { if (!missing) return; let on = true; read(missing).then((r) => on && keep(r)); return () => { on = false; }; }, [missing]);
  return file;
}
export function Explore({ all, finds, first, hosted }: { all: Prospect[]; finds: FindRef[]; first: Find | null; hosted: boolean }) {
  const sp = useSearchParams(), path = usePathname(), opener = useRef<HTMLElement | null>(null);
  // Everything here is already in the browser, so only the address changes. Asking the server again made every click wait.
  const go = (url: string, push = false) => window.history[push ? "pushState" : "replaceState"](null, "", url);
  const get = (k: string) => sp.get(k) ?? "", view = get("view") || "map", raw = sp.get("sel");
  const set = (kv: Record<string, string>, push = false) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(kv)) if (v) n.set(k, v); else n.delete(k); go(`${path}?${n}`, push); };
  const focuses = useMemo(() => [...new Set(all.flatMap((p) => p.focus))].sort(), [all]), places = useMemo(() => [...new Set(all.map((p) => p.place).filter(Boolean) as string[])].sort(), [all]);
  const items = useMemo(() => {
    const q = get("q").toLowerCase(), type = get("type"), size = SIZES.find((s) => s[0] === get("size"));
    // Dozens of people would bury the funders, so they show when somebody asks for people or searches.
    const listed = (p: Prospect) => p.cohort === "institution" || p.cohort === "found";
    return all.filter((p) => (!p.id.startsWith("donor:") || type === "individual" || !!q) && (!type || (type === "found" ? p.cohort === "found" : type === "event" ? p.kind === "event" || p.cohort === "sponsor" : type === "individual" ? p.cohort === "individual" : p.kind === type && listed(p))) && (!get("focus") || p.focus.includes(get("focus"))) && (!get("place") || p.place === get("place")) && (!get("lane") || (p.stand.key === get("lane") && listed(p))) && (!size || (listed(p) && size[2](p.size.max)))
      && (get("stage") !== "deep" || p.claims.some((c) => c.field === "funds")) && (!q || [p.name, p.need, ...p.focus, ...p.people.flatMap((x) => [x.name, x.title])].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => a.id.startsWith("donor:") && b.id.startsWith("donor:") ? 0 : (a.rank ?? 90) - (b.rank ?? 90) || order(a) - order(b) || (a.cohort === "found" && b.cohort === "found" ? LINE[a.lane] - LINE[b.lane] : a.name.localeCompare(b.name)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, sp]);
  const find = (id?: string) => finds.find((f) => (id?.startsWith("find:") ? "find:" + f.key === id : !!f.orgId && f.orgId === id));
  // Like the mockup, the map opens with the top pick showing. Closing it leaves the map full width.
  const auto = raw === null && view === "map", sel = auto ? items[0]?.id ?? "" : raw === "none" ? "" : raw ?? "";
  const chosen = all.find((p) => p.id === sel) ?? null, giver = !!chosen?.id.startsWith("donor:"), givers = useGivers(giver || get("type") === "individual"), ref = find(chosen?.id), file = useFile(finds, first, ref?.key);
  const pick = (id: string) => { opener.current = document.activeElement as HTMLElement; set({ sel: id }, true); };
  const close = () => { set({ sel: "none" }); requestAnimationFrame(() => opener.current?.focus()); };
  useEffect(() => { if (sel && opener.current) document.getElementById("dossier-title")?.focus({ preventScroll: true }); }, [sel]);
  const filtered = ["type", "focus", "place", "size", "lane", "q", "stage"].some((k) => get(k));
  return <>
    <Head title="Explore" sub={`${items.length} Central Coast opportunities${get("q") ? ` for “${get("q")}”` : ""}`}><div className="seg slide" role="group" aria-label="View">{([["map", "Map", MapPin], ["network", "Network", Share2], ["list", "List", List]] as const).map(([k, l, I]) => <button key={k} aria-pressed={view === k} onClick={() => set({ view: k })}><I size={18} aria-hidden />{l}</button>)}<PeopleLinks /></div></Head>
    <div className="filters">
      {([["", "All", null], ...(finds.length ? [["found", "New finds", Sparkles] as const] : []), ["foundation", "Foundations", Landmark], ["company", "Companies", BriefcaseBusiness], ["event", "Events", CalendarDays], ["individual", "Individuals", UserRound]] as const).map(([k, l, I]) => <button key={k} className="chip" aria-pressed={get("type") === k} onClick={() => set({ type: k })}>{I && <I size={17} aria-hidden />}{l}</button>)}
      <select className="chip" aria-label="Focus area" value={get("focus")} onChange={(e) => set({ focus: e.target.value })}><option value="">Focus area</option>{focuses.map((f) => <option key={f}>{f}</option>)}</select>
      <select className="chip" aria-label="Location" value={get("place")} onChange={(e) => set({ place: e.target.value })}><option value="">Location</option>{places.map((f) => <option key={f}>{f}</option>)}</select>
      <select className="chip" aria-label="Gift size" value={get("size")} onChange={(e) => set({ size: e.target.value })}><option value="">Gift size</option>{SIZES.map((s) => <option key={s[0]} value={s[0]}>{s[1]}</option>)}</select>
      <select className="chip" aria-label="Status" value={get("lane")} onChange={(e) => set({ lane: e.target.value })}><option value="">Status</option>{Object.entries(STANDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      {filtered && <button className="chip" onClick={() => go(`${path}?view=${view}${sel ? `&sel=${sel}` : ""}`)}>Clear filters</button>}
      <span className="sr" aria-live="polite">{items.length} shown</span>
    </div>
    <div className={`explore ${chosen ? "open" : ""} ${auto ? "auto" : ""} ${!chosen && view === "map" ? "solo" : ""}`}>
      <div className={`stage ${view === "map" ? "" : "scroll"}`}>
        {view === "map" ? <MapView items={items} selected={sel} onPick={pick} onMore={(place) => set({ view: "list", place }, true)} /> : view === "network" ? <Network items={items} selected={sel} onPick={pick} /> :
          items.length ? <table><thead><tr><th>Organization</th><th>Status</th><th>Mission</th><th>Geography</th><th>Warm link</th><th>Gift size</th></tr></thead><tbody>{items.map((p) => <tr key={p.id} className={sel === p.id ? "sel" : ""}>
            <td><button className="link row" style={{ flexWrap: "nowrap" }} aria-pressed={sel === p.id} onClick={() => pick(p.id)}><KindIcon kind={p.kind} />{p.rank ? `${p.rank}. ` : ""}{p.name}{find(p.id)?.sign && <span className="hot sig" title={find(p.id)!.sign!.text}><SignalIcon kind={find(p.id)!.sign!.kind} size={17} /></span>}</button>{p.cohort === "found" && get("type") !== "found" && <span className="small mute">New find</span>}{find(p.id)?.idea && <Link className="small mute sig inlist" href={`/ideas?i=${find(p.id)!.idea!.id}`} title={`Best idea, ${find(p.id)!.idea!.points} of 100`}><Lightbulb size={15} aria-hidden />{find(p.id)!.idea!.title}</Link>}</td>
            {p.cohort === "institution" || p.cohort === "found" ? <><td><Lane s={p.stand} /></td><td><Rate v={p.ratings.mission} /></td><td><Rate v={p.ratings.geography} /></td><td><Warm v={p.ratings.warm} /></td><td>{p.size.text}{sizeLabel(p.size.basis) === "Past awards" && <span className="small mute"> past awards</span>}</td></> : <td colSpan={5} className="mute">{p.cohort === "sponsor" ? "Logo on the 2026 golf flyer. Participation not confirmed." : p.cohort === "individual" ? [p.id.startsWith("donor:") ? "Donor found by research" : "Individual donor", p.place].filter(Boolean).join(", ") : p.place}</td>}
          </tr>)}</tbody></table> : <div style={{ padding: 24 }}><p>Nothing matches these filters. Clear one to see more.</p></div>}
      </div>
      {chosen ? giver ? <GiverPanel key={chosen.id} d={givers?.find((d) => "donor:" + d.id === chosen.id)} name={chosen.name} onClose={close} hosted={hosted} /> : (chosen.cohort === "found" && ref ? file ? <FindPanel key={chosen.id} f={file} onClose={close} hosted={hosted} /> : <FindWait p={chosen} onClose={close} /> : <Dossier p={chosen} f={file} onClose={close} />) : view !== "map" && <aside className="panel stack"><h2>Pick an organization</h2><p className="mute">Its next step, eligibility rules, contacts and sources open here.</p></aside>}
    </div>
  </>;
}
