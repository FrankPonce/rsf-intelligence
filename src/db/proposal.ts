/** The body of a one-page proposal, put together by code from public research. Nothing here comes from staff notes, and no AI words it. */
import type { Prospect } from "./queries";
import { getIntel } from "./intel";
import { db } from "./client";
import type { Run } from "@/intel/run";
import { giftsOf } from "@/intel/writer";
import { money } from "@/domain/budget";
import { ABOUT, aboutFor, purposeOf } from "@/domain/letter";
import { INTERNAL } from "@/domain/pin";
import { pinFor } from "./pins";

export type Offer = { who: string; plan: string; past: string[]; cost: string; when: string };
const we = (t: string) => t.replace(/\bRSF['’]s\b/g, "our").replace(/\bRSF would\b/g, "We would").replace(/\bThe nonprofit would\b/g, "We would").replace(/([a-z,] )We would/g, "$1we would");
/** A sentence about asking or applying is a note to ourselves. The reader needs to hear what would happen. */
const PAPERWORK = /\b(ask|apply|request|submit|send|write) (?!.*\bcover\b)|\bletter\b|Letter of Inquiry|nominate|the funder|\breturn lists\b/i;
/** What a person wrote down as the need, said to the reader. */
const needOf = (n: string | null | undefined) => { const t = (n ?? "").replace(/\.$/, "").trim(); return !t ? "" : /general oper/i.test(t) ? `General support for all of our programs. ${ABOUT.facts[1].replace(/^The foundation works/, "We work")}` : /\b(pilot|program|project|series|league|clinic)$/i.test(t) ? `We would like to start a ${t[0].toLowerCase()}${t.slice(1)} with you.` : `We are looking for support for our work in ${t[0].toLowerCase()}${t.slice(1)}.`; };
export async function offerFor(p: Prospect): Promise<Offer> {
  const today = new Date().toLocaleDateString("en-CA"), base: Offer = { who: "", plan: "", past: [], cost: "", when: "" }, intel = await getIntel(), run = intel && (await (await db()).query<{ data: Run }>("select data from intel where id=$1", [intel.id])).rows[0]?.data; if (!intel || !run?.profile) return base;
  const f = intel.finds.find((x) => x.orgId === p.id), c = f && run.cands.find((x) => x.judged && (x.org === p.id || x.name === f.name)), o = await pinFor(p), name = p.name.replace(/,? Inc\.?$/i, "");
  const said = o ? (o.what.match(/[^.]+\.(?=\s|$)/g) ?? [o.what]).map((t) => t.trim()).filter((t) => !PAPERWORK.test(t) && !INTERNAL.test(t)).map(we).join(" ") : "", topic = o ? o.title : `${p.need ?? ""} ${p.action?.ask ?? ""}`, about = aboutFor(topic, today), shut = new Set(c?.shut ?? []);
  const b = o?.budget, gifts = giftsOf((c?.facts ?? []).filter((x) => !shut.has(x.id)), topic).slice(0, 3);
  return { who: `The Reggie Stephens Foundation (RSF) is a youth nonprofit in Santa Cruz, started by Reggie Stephens after playing in the NFL. ${about}`, plan: said || needOf(p.need),
    past: gifts.map((g) => `${name} funded ${g.to}${g.year ? ` in ${g.year}` : ""}${g.purpose ? `, ${purposeOf(g.purpose)}` : ""}.`),
    cost: b ? [`${b.plan}: about ${money(b.total)}, or ${b.each}.`, ...b.lines.map((l) => `• ${l.what}: ${money(l.amount)} (${l.sum})`), ...(b.missing.length ? [`Still to be priced: ${b.missing.map((x) => x[0].toLowerCase() + x.slice(1)).join(", ")}.`] : []), "Rates are published local prices. The counts are our plan and can change with you."].join("\n") : "", when: "" };
}
