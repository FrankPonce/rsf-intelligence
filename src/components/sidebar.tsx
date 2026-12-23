"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, ChevronDown, Database, FileText, HeartHandshake, History, Home, Layers, Lightbulb, MapPin, PenLine, Search, Undo2, Workflow } from "lucide-react";
type Counts = { longlist: number; shortlist: number; deep: number; passed: number; course: number; research: number; needs: number };
export function Sidebar({ counts: c, demo, hosted, look }: { counts: Counts; demo: boolean; hosted: boolean; look: boolean }) {
  const at = usePathname();
  // The map code is large. Fetching it while nothing else is going on means Explore opens with it ready.
  useEffect(() => { const t = setTimeout(() => void import("./map").catch(() => {}), 2500); return () => clearTimeout(t); }, []);
  // Four things to do: see what is next, look around, choose, write. The lists behind Today and Explore open from there and light up the same button.
  const nav = [["/", "Today", Home, ["/", "/overview", "/pipeline", "/calendar"]], ["/explore", "Explore", MapPin, ["/explore", "/contacts", "/relationships"]], ["/ideas", "Ideas", Lightbulb, ["/ideas"]], ["/start", "Studio", Layers, ["/start", "/studio"]]] as const;
  // Setup and records. Course paperwork and file tools only show on the computer the work is done on.
  const more = ([["/about", "RSF profile and needs", HeartHandshake, ""], ["/find", "Find new", Search, ""], ["/changes", "Recent changes", Undo2, ""], ["/insights", "Insights", BarChart3, ""], ["/how", "How it works", Workflow, ""], ["/research", "Research", Search, c.research], ["/coursework", "Coursework", PenLine, ""], ["/deliverables", "Deliverables", FileText, `${c.passed}/${c.course}`], ["/log", "Research log", History, ""], ["/data", "Files and backups", Database, ""]] as const).filter(([h]) => !hosted || ["/about", "/insights", "/how", ...(look ? [] : ["/find", "/changes"])].includes(h));
  // Null means nobody pressed it: open on a computer when the page is in there, and always closed on a phone.
  const inside = more.some(([h]) => h === at) || at === "/needs", [open, setOpen] = useState<boolean | null>(null), shown = open ?? inside, press = () => setOpen(matchMedia("(max-width:1020px)").matches ? open !== true : !shown);
  return (
    <aside className="side">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <Link href="/"><img className="logo" src="/brand/logo.png" alt="RSF Intelligence, Reggie Stephens Foundation" width={206} height={134} /></Link>
      <nav className="tabs" aria-label="Main">{nav.map(([h, l, I, on]) => <Link key={h} href={h} prefetch onClick={() => setOpen(null)} aria-current={(on as readonly string[]).includes(at) ? "page" : undefined}><I size={21} aria-hidden />{l}</Link>)}</nav>
      <button className="more" aria-expanded={shown} aria-controls="workspace" onClick={press}>Workspace<ChevronDown size={17} aria-hidden /></button>
      <nav className={open === null ? "pipe auto" : "pipe"} id="workspace" aria-label="Workspace" hidden={!shown}>{more.map(([h, l, I, n]) => <Link key={h} href={h} prefetch onClick={() => { if (open && matchMedia("(max-width:1020px)").matches) setOpen(null); }} aria-current={at === h || (h === "/about" && at === "/needs") ? "page" : undefined}><I size={19} aria-hidden />{l}{n !== "" && <span className="n">{n}</span>}</Link>)}</nav>
      <div className="dusk"><div>{demo ? "Demo. Every record is fictional." : hosted ? "Reggie Stephens Foundation" : "RSF Externship"}</div></div>
    </aside>
  );
}
