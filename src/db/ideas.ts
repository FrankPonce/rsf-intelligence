import { cache } from "react";
import { db } from "./client";
import { getIntel } from "./intel";
import type { Run } from "@/intel/run";
import { about } from "@/domain/about";
import { aimed, beats, HOWS, portfolios, type Opportunity, type Portfolio } from "@/domain/opportunity";
import { ofChance, ofHelp, ofIdea, startHere, type Item, type Lane, type Opinion } from "@/domain/lanes";
import { recheck } from "@/domain/help";
import { shapeWants, type Wants } from "@/domain/wants";
import type { Found } from "@/intel/resources";
import { getAbout } from "./about"; import { getOpinions } from "./opinions";
import { advice, quality, readiness, type Ready, three, type Quality } from "@/domain/quality";
import type { EventRow, Signal } from "@/domain/signals";
import { KINDS, kindOf } from "@/domain/kinds";
import { demandOf, type Chance, type Demand } from "@/domain/nearby";
import type { Nearby } from "@/intel/nearby";

/** The rarest reasons come first. Nearly every funder gives; few have a birthday. */
const RARE: Signal["kind"][] = ["milestone", "interest", "took part", "change", "event", "gives"];
export type Src = { url: string; said: string };
export type Idea = Omit<Opportunity, "openings" | "facts"> & { openings: (Opportunity["openings"][number] & { link: string; orgId: string | null })[]; src: Record<string, Src>; beats: string; label: string; kind: string; three: ReturnType<typeof three>; quality: Quality; advice: string; ready: Ready };
/** A reason with who that person is, the idea built on it, and where to read on. */
export type Reason = Signal & { funder: string; title: string; link: string; idea: { id: string; title: string } | null };
export type Ideas = { list: Idea[]; /** They hold up, but the search liked others for the same funder more. */ also: Idea[]; doors: Portfolio[]; help: Found | null; start: Record<Lane, Item[]>; said: Opinion[]; wants: Wants; dropped: { title: string; funder: string; why: string }[]; events: EventRow[]; signals: Reason[]; day: string; nearby: (Omit<Nearby, "chances"> & { chances: (Omit<Chance, "payers"> & { payers: { name: string; why: string; link: string }[]; demand: Demand })[] }) | null };
/** The ideas from the latest round, each with the pages behind it. */
export const getIdeas = cache(async (): Promise<Ideas | null> => {
  const intel = await getIntel(); if (!intel) return null; const r = (await (await db()).query<{ data: Run }>("select data from intel where id=$1", [intel.id])).rows[0]?.data; if (!r?.opps?.length) return null; r.opps = aimed(r.opps, r.cands.map((c) => c.name));
  const cand = new Map(r.cands.map((c) => [c.id, c])), at = new Map(r.cands.map((c) => [c.id, intel.finds.find((f) => f.name === c.name.replace(/(foundation|fund|trust)\s+c\/?o\s.*$/i, "$1"))])), rsf = r.profile ? about(r.profile) : [];
  const link = (id: string) => { const f = at.get(id); return `/explore?view=list&sel=${encodeURIComponent(f?.orgId ?? "find:" + (f?.key ?? ""))}`; }, held = r.opps.filter((o) => o.verdict !== "drop"), also = r.opps.filter((o) => o.aside).sort((a, b) => b.points - a.points), said = await getOpinions(), wants = shapeWants(await getAbout()), job = (id: string, name: string | null) => (name && cand.get(id)?.facts.find((f) => f.kind === "contact" && f.data.name === name && f.data.title)?.data.title) || "";
  const first = held.map((o) => { const x = o.openings.find((y) => y.verdict !== "drop")!; return ofIdea({ id: o.id, title: o.title, how: o.how, points: o.points, hours: o.hours, funder: x.funder, program: x.program, why: o.hook || o.what, ask: o.steps[0]?.text ?? "" }); });
  const aid = r.help ? { ...r.help, list: recheck(r.help.list) } : null;
  return { said, wants, help: aid, doors: portfolios(held), start: startHere([...first, ...(r.nearby?.chances ?? []).map(ofChance), ...(aid?.list ?? []).map((h) => ofHelp(h, wants))], said), nearby: r.nearby ? { ...r.nearby, chances: r.nearby.chances.map((c) => ({ ...c, demand: demandOf(c), payers: c.payers.map((p) => ({ name: p.name, why: p.why, link: link(p.cand) })) })) } : null, day: intel.day, events: r.events ?? [], dropped: r.opps.filter((o) => o.verdict === "drop" && !o.aside).map((o) => ({ title: o.title, funder: o.openings.map((x) => x.funder).slice(0, 2).join(", "), why: o.why })), signals: Object.entries(r.signals ?? {}).flatMap(([k, v]) => v.map((s) => { const o = held.find((x) => x.signals.some((y) => y.id === s.id) && x.openings.some((y) => y.cand === k)); return { ...s, funder: (cand.get(k)?.name ?? "").replace(/,? Inc\.?$/i, ""), title: String(job(k, s.person)).replace(/^Executive Dir\.$/, "Executive Director"), link: link(k), idea: o ? { id: o.id, title: o.title } : null }; })).sort((a, b) => RARE.indexOf(a.kind) - RARE.indexOf(b.kind)),
    ...(() => { const full = ({ openings, facts, ...o }: Opportunity): Idea => {
      const src: Record<string, Src> = {}, need = new Set(openings.flatMap((x) => x.conditions.flatMap((c) => c.facts)));
      for (const f of [...facts, ...openings.flatMap((x) => cand.get(x.cand)?.facts ?? []), ...o.signals]) if (need.has(f.id)) src[f.id] = { url: f.url, said: f.quote || f.text };
      for (const id of need) if (/^r\d+$/.test(id)) src[id] = ((l) => ({ url: l?.url ?? "https://reggiestephens.org/", said: l?.said ?? "From RSF's own website and its IRS record" }))(rsf[Number(id.slice(1)) - 1]);
      return { ...o, src, three: three(o.parts), quality: quality({ ...o, openings, facts }, held), advice: advice({ ...o, openings, facts }), ready: readiness({ ...o, openings, facts }), label: HOWS[o.how], kind: KINDS[kindOf(o.how)], beats: beats({ ...o, openings, facts }, r.opps!), openings: openings.map((x) => ({ ...x, orgId: at.get(x.cand)?.orgId ?? null, link: link(x.cand) })) };
    }; return { list: held.map(full), also: also.map(full) }; })() };
});
