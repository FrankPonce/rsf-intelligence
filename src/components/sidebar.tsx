"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { BarChart3, Database, FileText, Folder, Home, Layers, Send, MapPin, PenLine, Search, Share2, SquareCheck, Star, Users, Wallet } from "lucide-react";
type Counts = { longlist: number; shortlist: number; deep: number; passed: number; course: number; research: number; needs: number };
export function Sidebar({ counts: c, demo, hosted }: { counts: Counts; demo: boolean; hosted: boolean }) {
  const at = usePathname();
  // The map code is large. Fetching it while nothing else is going on means Explore opens with it ready.
  useEffect(() => { const t = setTimeout(() => void import("./map").catch(() => {}), 2500); return () => clearTimeout(t); }, []);
  const nav = ([["/start", "Ready to go", Send], [hosted ? "/overview" : "/", "Overview", Home], ["/explore", "Explore", MapPin], ["/contacts", "Contacts", Users], ["/relationships", "Relationships", Share2], ["/studio", "Studio", Layers], ["/insights", "Insights", BarChart3]] as const).filter(([h]) => !hosted || h !== "/studio");
  // The viewing copy is for RSF leadership, so work screens, course paperwork and file tools stay off its menu.
  const pipe = ([["/needs", "Needs", Wallet, c.needs], ["/research", "Research", Search, c.research], ["/explore?view=list", "Longlist", Folder, c.longlist], ["/pipeline", "Shortlist", Star, c.shortlist], ["/explore?view=list&stage=deep", "Deep dives", SquareCheck, c.deep], ["/coursework", "Coursework", PenLine, ""], ["/deliverables", "Deliverables", FileText, `${c.passed}/${c.course}`], ["/data", "Files and backups", Database, ""]] as const).filter(([h]) => !hosted || !["/needs", "/research", "/coursework", "/deliverables", "/data"].includes(h));
  return (
    <aside className="side">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <Link href={hosted ? "/start" : "/"}><img className="logo" src="/brand/logo.png" alt="RSF Intelligence, Reggie Stephens Foundation" width={206} height={134} /></Link>
      <nav aria-label="Main">{nav.map(([h, l, I]) => <Link key={h} href={h} prefetch aria-current={at === h ? "page" : undefined}><I size={21} aria-hidden />{l}</Link>)}</nav>
      <hr /><h2>Pipeline</h2>
      <nav className="pipe" aria-label="Pipeline">{pipe.map(([h, l, I, n]) => <Link key={h} href={h} prefetch aria-current={at === h ? "page" : undefined}><I size={19} aria-hidden />{l}{n !== "" && <span className="n">{n}</span>}</Link>)}</nav>
      <div className="dusk"><div>{demo ? "Demo. Every record is fictional." : hosted ? "Viewing copy" : "RSF Externship"}</div></div>
    </aside>
  );
}
