"use client";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { BriefcaseBusiness, CalendarDays, Landmark, List, MapPin, Share2, UserRound } from "lucide-react";
import type { Prospect } from "@/db/queries";
import { Dossier } from "./dossier";
import { Network } from "./network";
import { Head, KindIcon, Lane, Rate } from "./ui";
const MapView = dynamic(() => import("./map"), { ssr: false, loading: () => <p style={{ padding: 20 }}>Loading map</p> });

const SIZES: [string, string, (n: number | null) => boolean][] = [["small", "Under $10,000", (n) => n != null && n < 10000], ["mid", "$10,000 to $50,000", (n) => n != null && n >= 10000 && n <= 50000], ["large", "Over $50,000", (n) => n != null && n > 50000], ["unknown", "Unknown", (n) => n == null]];

export function Explore({ all }: { all: Prospect[] }) {
  const sp = useSearchParams(), router = useRouter(), path = usePathname(), opener = useRef<HTMLElement | null>(null);
  const get = (k: string) => sp.get(k) ?? "", view = get("view") || "map", raw = sp.get("sel");
  const set = (kv: Record<string, string>, push = false) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(kv)) if (v) n.set(k, v); else n.delete(k); router[push ? "push" : "replace"](`${path}?${n}`, { scroll: false }); };
  const focuses = useMemo(() => [...new Set(all.flatMap((p) => p.focus))].sort(), [all]), places = useMemo(() => [...new Set(all.map((p) => p.place).filter(Boolean) as string[])].sort(), [all]);
  const items = useMemo(() => {
    const q = get("q").toLowerCase(), type = get("type"), size = SIZES.find((s) => s[0] === get("size"));
    return all.filter((p) => (!type || (type === "event" ? p.kind === "event" || p.cohort === "sponsor" : type === "individual" ? p.cohort === "individual" : p.kind === type && p.cohort === "institution")) && (!get("focus") || p.focus.includes(get("focus"))) && (!get("place") || p.place === get("place")) && (!get("lane") || (p.lane === get("lane") && p.cohort === "institution")) && (!size || (p.cohort === "institution" && size[2](p.size.max)))
      && (get("stage") !== "deep" || p.claims.some((c) => c.field === "funds")) && (!q || [p.name, p.need, ...p.focus, ...p.people.flatMap((x) => [x.name, x.title])].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => (a.rank ?? 90) - (b.rank ?? 90) || (a.cohort === "institution" ? 0 : 1) - (b.cohort === "institution" ? 0 : 1) || a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, sp]);
  // Like the mockup, the map opens with the top pick showing. Closing it leaves the map full width.
  const auto = raw === null && view === "map", sel = auto ? items[0]?.id ?? "" : raw === "none" ? "" : raw ?? "";
  const chosen = all.find((p) => p.id === sel) ?? null;
  const pick = (id: string) => { opener.current = document.activeElement as HTMLElement; set({ sel: id }, true); };
  const close = () => { set({ sel: "none" }); requestAnimationFrame(() => opener.current?.focus()); };
  useEffect(() => { if (sel && opener.current) document.getElementById("dossier-title")?.focus({ preventScroll: true }); }, [sel]);
  const filtered = ["type", "focus", "place", "size", "lane", "q", "stage"].some((k) => get(k));
  return <>
    <Head title="Explore" sub={`${items.length} Central Coast opportunities${get("q") ? ` for “${get("q")}”` : ""}`}><div className="seg" role="group" aria-label="View">{([["map", "Map", MapPin], ["network", "Network", Share2], ["list", "List", List]] as const).map(([k, l, I]) => <button key={k} aria-pressed={view === k} onClick={() => set({ view: k })}><I size={18} aria-hidden />{l}</button>)}</div></Head>
    <div className="filters">
      {([["", "All opportunities", null], ["foundation", "Foundations", Landmark], ["company", "Companies", BriefcaseBusiness], ["event", "Events", CalendarDays], ["individual", "Individuals", UserRound]] as const).map(([k, l, I]) => <button key={k} className="chip" aria-pressed={get("type") === k} onClick={() => set({ type: k })}>{I && <I size={17} aria-hidden />}{l}</button>)}
      <select className="chip" aria-label="Focus area" value={get("focus")} onChange={(e) => set({ focus: e.target.value })}><option value="">Focus area</option>{focuses.map((f) => <option key={f}>{f}</option>)}</select>
      <select className="chip" aria-label="Location" value={get("place")} onChange={(e) => set({ place: e.target.value })}><option value="">Location</option>{places.map((f) => <option key={f}>{f}</option>)}</select>
      <select className="chip" aria-label="Ask size" value={get("size")} onChange={(e) => set({ size: e.target.value })}><option value="">Ask size</option>{SIZES.map((s) => <option key={s[0]} value={s[0]}>{s[1]}</option>)}</select>
      <select className="chip" aria-label="Eligibility" value={get("lane")} onChange={(e) => set({ lane: e.target.value })}><option value="">Eligibility</option><option value="eligible">Eligible</option><option value="provisional">To confirm</option><option value="blocked">Blocked</option></select>
      {filtered && <button className="chip" onClick={() => router.replace(`${path}?view=${view}${sel ? `&sel=${sel}` : ""}`)}>Clear filters</button>}
      <span className="sr" aria-live="polite">{items.length} shown</span>
    </div>
    <div className={`explore ${chosen ? "open" : ""} ${auto ? "auto" : ""} ${!chosen && view === "map" ? "solo" : ""}`}>
      <div className={`stage ${view === "map" ? "" : "scroll"}`}>
        {view === "map" ? <MapView items={items} selected={sel} onPick={pick} onMore={(place) => set({ view: "list", place }, true)} /> : view === "network" ? <Network items={items} selected={sel} onPick={pick} /> :
          items.length ? <table><thead><tr><th>Organization</th><th>Eligibility</th><th>Mission</th><th>Geography</th><th>Warm link</th><th>Ask size</th></tr></thead><tbody>{items.map((p) => <tr key={p.id} className={sel === p.id ? "sel" : ""}>
            <td><button className="link row" style={{ flexWrap: "nowrap" }} aria-pressed={sel === p.id} onClick={() => pick(p.id)}><KindIcon kind={p.kind} />{p.rank ? `${p.rank}. ` : ""}{p.name}</button></td>
            {p.cohort === "institution" ? <><td><Lane lane={p.lane} /></td><td><Rate v={p.ratings.mission} /></td><td><Rate v={p.ratings.geography} /></td><td><Rate v={p.ratings.warm} /></td><td>{p.size.text}</td></> : <td colSpan={5} className="mute">{p.cohort === "sponsor" ? "Logo on the 2026 golf flyer. Participation not confirmed." : p.cohort === "individual" ? ["Individual donor", p.place].filter(Boolean).join(", ") : p.place}</td>}
          </tr>)}</tbody></table> : <div style={{ padding: 24 }}><p>Nothing matches these filters. Clear one to see more.</p></div>}
      </div>
      {chosen ? <Dossier p={chosen} onClose={close} /> : view !== "map" && <aside className="panel stack"><h2>Pick an organization</h2><p className="mute">Its next step, eligibility rules, contacts and sources open here.</p></aside>}
    </div>
  </>;
}
