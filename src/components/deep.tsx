"use client";
import { Children, useState } from "react";
import { ChevronDown } from "lucide-react";
/** The research behind a decision. Open on a computer. On a phone it waits for one press, so the decision comes first. */
export function Deep({ label = "Why, and what to check", children }: { label?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div className="deep" data-open={open || undefined}><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show less" : label}<ChevronDown size={17} aria-hidden /></button><div className="in">{children}</div></div>;
}
/** The best few, then the rest on request. */
export function More<T>({ xs, n, what, children, keep }: { xs: T[]; n: number; what: string; children: (x: T) => React.ReactNode; /** Something linked to from elsewhere has to be on the page. */ keep?: (x: T) => boolean }) {
  const [all, setAll] = useState(false), full = all || xs.length <= n + 1 || !!(keep && xs.slice(n).some(keep));
  return <>{(full ? xs : xs.slice(0, n)).map(children)}{!full && <button type="button" className="btn morebtn" onClick={() => setAll(true)}>Show {xs.length - n} more {what}</button>}</>;
}
/** The same for a list built on the server. */
export function Few({ n, what, children }: { n: number; what: string; children: React.ReactNode }) {
  const [all, setAll] = useState(false), xs = Children.toArray(children);
  return <><ul className="list">{all || xs.length <= n + 1 ? xs : xs.slice(0, n)}</ul>{!all && xs.length > n + 1 && <button type="button" className="btn morebtn" onClick={() => setAll(true)}>Show {xs.length - n} more {what}</button>}</>;
}
