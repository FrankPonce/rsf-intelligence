"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, ChevronDown, Database, FileText, HeartHandshake, History, Home, Layers, Lightbulb, MapPin, PenLine, Search, Share2, Star, Undo2, Users, Wallet, Workflow } from "lucide-react";
type Counts = { longlist: number; shortlist: number; deep: number; passed: number; course: number; research: number; needs: number };
export function Sidebar({ counts: c, demo, hosted, look }: { counts: Counts; demo: boolean; hosted: boolean; look: boolean }) {
  const at = usePathname();
  // The map code is large. Fetching it while nothing else is going on means Explore opens with it ready.
  useEffect(() => { const t = setTimeout(() => void import("./map").catch(() => {}), 2500); return () => clearTimeout(t); }, []);
  // Three things to do: see what is next, look around, write. Everything that supports them sits one press away.
  const nav = [["/", "Today", Home, ["/", "/overview"]], ["/explore", "Explore", MapPin, ["/explore"]], ["/ideas", "Ideas", Lightbulb, ["/ideas"]], ["/start", "Studio", Layers, ["/start", "/studio"]]] as const;
  // The site is for RSF leadership, so course paperwork and file tools stay off its menu. The open demo has nothing to change.
  const more = ([["/about", "About RSF", HeartHandshake, ""], ["/find", "Find new", Search, ""], ["/changes", "Recent changes", Undo2, ""], ["/pipeline", "Shortlist", Star, c.shortlist], ["/contacts", "Contacts", Users, ""], ["/relationships", "Relationships", Share2, ""], ["/calendar", "Calendar", CalendarDays, ""], ["/insights", "Insights", BarChart3, ""], ["/how", "How it works", Workflow, ""], ["/needs", "Needs", Wallet, c.needs], ["/research", "Research", Search, c.research], ["/coursework", "Coursework", PenLine, ""], ["/deliverables", "Deliverables", FileText, `${c.passed}/${c.course}`], ["/log", "Research log", History, ""], ["/data", "Files and backups", Database, ""]] as const).filter(([h]) => !hosted || ["/pipeline", "/contacts", "/relationships", "/insights", "/how", "/about", ...(look ? [] : ["/find", "/changes", "/calendar", "/needs"])].includes(h));
  const inside = more.some(([h]) => h === at), [open, setOpen] = useState(inside); useEffect(() => { if (inside) setOpen(true); }, [inside]);
  return (
    <aside className="side">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <Link href="/"><img className="logo" src="/brand/logo.png" alt="RSF Intelligence, Reggie Stephens Foundation" width={206} height={134} /></Link>
      <nav aria-label="Main">{nav.map(([h, l, I, on]) => <Link key={h} href={h} prefetch aria-current={(on as readonly string[]).includes(at) ? "page" : undefined}><I size={21} aria-hidden />{l}</Link>)}</nav>
      <button className="more" aria-expanded={open} aria-controls="workspace" onClick={() => setOpen(!open)}>Workspace<ChevronDown size={17} aria-hidden /></button>
      <nav className="pipe" id="workspace" aria-label="Workspace" hidden={!open}>{more.map(([h, l, I, n]) => <Link key={h} href={h} prefetch aria-current={at === h ? "page" : undefined}><I size={19} aria-hidden />{l}{n !== "" && <span className="n">{n}</span>}</Link>)}</nav>
      <div className="dusk"><div>{demo ? "Demo. Every record is fictional." : hosted ? "Reggie Stephens Foundation" : "RSF Externship"}</div></div>
    </aside>
  );
}
