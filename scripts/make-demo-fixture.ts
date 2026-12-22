/** Writes a fictional workbook with the same two-tab shape as the real one. No RSF research goes in here. */
import ExcelJS from "exceljs";
import fs from "node:fs";
const dir = "fixtures/demo";
fs.mkdirSync(dir, { recursive: true });
const P: Record<string, [string, number, number]> = {
  watsonville: ["Watsonville, CA", 36.9102, -121.7569], salinas: ["Salinas, CA", 36.6777, -121.6555], monterey: ["Monterey, CA", 36.6002, -121.8947],
  sc: ["Santa Cruz, CA", 36.9741, -122.0308], sj: ["San Jose, CA", 37.3382, -121.8863], gilroy: ["Gilroy, CA", 37.0058, -121.5683],
};
type R = [name: string, kind: string, place: string, ratings: string, focus: string, note: string, tier?: string];
const rows: R[] = [
  ["Alder County Giving Fund", "foundation", "sc", "SSSUUUU", "College access", "Funds college advising for county residents. Warm potential: Documented 2025 cohort member.", "1"],
  ["Harbor Trades Trust", "foundation", "watsonville", "SSPPUUS", "Workforce", "Apprenticeship grants. Warm potential: Lin Okafor → Bayside Training Center → Harbor Trades Trust; middle link inferred.", "2"],
  ["Summit Field Supply", "company", "watsonville", "PSPPSPU", "Youth sports", "Local sporting goods company. Warm potential: Team parents → Store managers → Summit Field Supply; introduction inferred.", "3"],
  ["Lantern Community Fund", "foundation", "salinas", "SSPSUUU", "Youth programs", "Typical grants $5,000 to $60,000. Warm potential: Partner coaches → Lantern Community Fund; introduction inferred.", "4"],
  ["Tidewater Family Foundation", "foundation", "monterey", "SSWPUUU", "Education", "Spring cycle. Warm potential: None identified; write to the program officer.", "5"],
  ["Coastline Run Club", "event", "sc", "PSWWUUU", "Running", "Headline awards to $40,000. Running programs are capped at $2,500. Warm potential: None identified.", "Reserve"],
  ["Redwood Letters Foundation", "foundation", "monterey", "SWWPUUU", "Education", "Invitation only. Warm potential: None identified.", "Reserve"],
  ["Northgate Semiconductor", "company", "sj", "PSWUSUP", "STEM", "Employee match up to $5,000 a year. Warm potential: None identified."],
  ["Copperline Software", "company", "sj", "PSPUSUU", "Employee giving", "Matching gifts. Warm potential: Internal notes report a past gift."],
  ["Mesa Verde Growers", "company", "salinas", "PSSUSUU", "Employee giving", "Workplace campaign. Warm potential: Internal notes report an existing campaign."],
  ["Gilroy Forward Fund", "foundation", "gilroy", "SPWPUUU", "Youth programs", "Serves south county. Warm potential: None identified."],
  ["Pelican Bank", "company", "monterey", "PSWPPUU", "Community", "Branch sponsorships. Warm potential: None identified."],
  ["Girls on the Gridiron Fund", "foundation", "sj", "SPWPUSU", "Girls flag football", "National flag program. Warm potential: None identified."],
  ["Orchard Health Partners", "company", "watsonville", "PSWUPUU", "Fitness", "Community wellness. Warm potential: None identified."],
  ["Valley Scholars Trust", "foundation", "salinas", "SSWPUUU", "College access", "Scholarships only; no operating costs. Warm potential: None identified."],
];
const R4 = { S: "Strong", P: "Partial", W: "Weak", U: "Unknown" } as Record<string, string>;
const wb = new ExcelJS.Workbook();
const S = wb.addWorksheet("Scoring sheet"), L = wb.addWorksheet("Lead Sheet");
S.addRow(["Organization", "Mission Alignment", "Geography", "Warm Connection", "Partnership Size Fit", "Notes", "Corporate giving", "Women’s flag football", "Workforce / trades", "Decision"]);
for (const [name, , , r, , note, tier] of rows) {
  const v = [...r].map((x) => R4[x]);
  S.addRow([name, v[0], v[1], v[2], v[3], note, v[4], v[5], v[6], tier && tier !== "Reserve" ? "Recommended" : tier === "Reserve" ? "Conditional reserve" : "Alternative"]);
}
S.addRow([]); S.addRow([]);
S.addRow(["Process documentation", "Fictional example of a research method"]);
S.addRow(["Method", "Listed 15 invented institutions, rated seven criteria, then challenged two close calls."]);
S.addRow(["Judgment", "Coastline Run Club and Redwood Letters Foundation moved to reserve because of a program cap and an invitation rule."]);
const deep = rows.filter((r) => r[6]);
const link = (n: string) => n.split("Warm potential: ")[1];
L.addRow(["Link to process documentation note:", "Scoring sheet, bottom rows"]); L.addRow(["", ...deep.map((d) => d[0])]);
L.addRow(["Name of the organization", ...deep.map((d) => d[0])]);
L.addRow(["Website", ...deep.map((_, i) => `https://example.org/funder-${i + 1}`)]);
L.addRow(["Links to recent news articles (at least 2-3)", ...deep.map((_, i) => `Fictional announcement: https://example.org/news-${i + 1}`)]);
L.addRow(["What do they actually fund", ...deep.map((d) => `${d[4]} grants for young people. https://example.org/guidelines`)]);
L.addRow(["What is their realistic giving scale?", "Cohort total $120,000 across all partners", "Past award of $30,000", "Range unknown", "$5,000 to $60,000", "$2,000 to $20,000", "Headline awards to $40,000. Running programs are capped at $2,500.", "$1,000 to $15,000"]);
L.addRow(["Have they funded anything similar to RSF's programs before?", ...deep.map(() => "Fictional precedent for this demo.")]);
L.addRow(["Is there anything in their recent activity that creates an opening?", "Confirm county residents served", "Needs a training partner", "New store opening", "Deadline March 15", "Applications open February 1", "Running outcomes required", "Invitation only"]);
L.addRow(["Any existing link to RSF, even indirect", ...deep.map((d) => link(d[5]))]);
L.addRow(["1–3 contacts. For each person, write:", "Noor Castellan, Program Officer", "Imre Vale, Workforce Grants Lead", "Store office; named contact not verified", "Tamsin Reyes-Holt, Grants Manager", "Odell Marsh, Program Officer", "Race office", "Trustee office"]);
L.addRow(["Value prop framing", ...deep.map((d) => `Support ${d[4].toLowerCase()} for local young people`)]);
L.addRow(["Outreach Priority Tier: 1–5, where 1 = pursue first", ...deep.map((d) => d[6])]);

const col = (name: string) => "BCDEFGH"[deep.findIndex((d) => d[0] === name)];
const c = (name: string, row: number) => `Lead Sheet!${col(name)}${row}`;
const extra: Record<string, object> = {
  "Alder County Giving Fund": { action: { text: "Ask Noor Castellan about county eligibility", ask: "A short eligibility call about college advising." }, gates: [{ rule: "Serves county residents", state: "unresolved", question: "How many county residents would the project serve?", cell: c("Alder County Giving Fund", 9), quote: "Confirm county residents served" }], amounts: [{ kind: "cohort_total", label: "All partners, one cycle", max: 120000, cell: c("Alder County Giving Fund", 7), quote: "Cohort total $120,000" }], people: [{ name: "Noor Castellan", title: "Program Officer", channel: "noor@example.org", why: "Reviews college access requests.", url: "https://example.org/staff", cell: c("Alder County Giving Fund", 11), quote: "Noor Castellan, Program Officer" }] },
  "Harbor Trades Trust": { action: { text: "Confirm mentor time with the training partner", ask: "A call about a career mentorship pilot." }, gates: [{ rule: "A training partner is committed", state: "unresolved", cell: c("Harbor Trades Trust", 9), quote: "Needs a training partner" }], amounts: [{ kind: "award", label: "Past training award", max: 30000, cell: c("Harbor Trades Trust", 7), quote: "Past award of $30,000" }], people: [{ name: "Imre Vale", title: "Workforce Grants Lead", why: "Owns apprenticeship grants.", cell: c("Harbor Trades Trust", 11), quote: "Imre Vale, Workforce Grants Lead" }] },
  "Summit Field Supply": { action: { text: "Find out who runs local partnerships", ask: "An introduction to the local partnerships manager." } },
  "Lantern Community Fund": { action: { text: "Ask Tamsin Reyes-Holt about project fit", ask: "Feedback before the March 15 deadline." }, amounts: [{ kind: "range", label: "Typical range", min: 5000, max: 60000, cell: c("Lantern Community Fund", 7), quote: "$5,000 to $60,000" }], people: [{ name: "Tamsin Reyes-Holt", title: "Grants Manager", why: "Runs the youth cycle.", cell: c("Lantern Community Fund", 11), quote: "Tamsin Reyes-Holt, Grants Manager" }], dates: [{ label: "Lantern deadline", day: "2027-03-15", kind: "closes", cell: c("Lantern Community Fund", 9), quote: "Deadline March 15" }] },
  "Tidewater Family Foundation": { action: { text: "Write to Odell Marsh before applications open", ask: "A question about program fit." }, amounts: [{ kind: "range", label: "Typical range", min: 2000, max: 20000, cell: c("Tidewater Family Foundation", 7), quote: "$2,000 to $20,000" }], people: [{ name: "Odell Marsh", title: "Program Officer", why: "Listed program contact.", cell: c("Tidewater Family Foundation", 11), quote: "Odell Marsh, Program Officer" }], dates: [{ label: "Tidewater applications open", day: "2027-02-01", kind: "opens", cell: c("Tidewater Family Foundation", 9), quote: "Applications open February 1" }] },
  "Coastline Run Club": { gates: [{ rule: "RSF runs a youth running program", state: "unresolved", cell: c("Coastline Run Club", 9), quote: "Running outcomes required" }], amounts: [{ kind: "range", label: "Headline range", max: 40000, cell: c("Coastline Run Club", 7), quote: "Headline awards to $40,000" }, { kind: "program_cap", label: "Cap on running programs", max: 2500, cell: c("Coastline Run Club", 7), quote: "Running programs are capped at $2,500" }] },
  "Redwood Letters Foundation": { gates: [{ rule: "RSF has been invited to apply", state: "fail", cell: c("Redwood Letters Foundation", 9), quote: "Invitation only" }], amounts: [{ kind: "range", label: "Typical range", min: 1000, max: 15000, cell: c("Redwood Letters Foundation", 7), quote: "$1,000 to $15,000" }] },
};
const orgs = Object.fromEntries(rows.map(([name, kind, place, , focus]) => [name, { kind, place: P[place][0], lat: P[place][1], lng: P[place][2], focus: [focus], need: focus, ...extra[name] }]));

const peers = new ExcelJS.Workbook(), ps = peers.addWorksheet("Sheet1");
([["Category", "Ridge Youth League", "Second Half Mentors", "Campus Bound"], ["Why compare", "Local competitor", "Similar size", "Aspirational model"], ["Revenue (most recent 990)", "Exact revenue unavailable", "FY2024 $88,000", "FY2024 $410,000"], ["Funding sources", "Golf event and donations", "Grants and program fees", "Contributions"], ["What RSF could learn", "Publish eligibility rules", "Tie an appeal to one outcome", "Build corporate workshops"]]).forEach((r) => ps.addRow(r));

(async () => {
  await wb.xlsx.writeFile(`${dir}/workbook.xlsx`); await peers.xlsx.writeFile(`${dir}/peers.xlsx`);
  fs.writeFileSync(`${dir}/annotations.json`, JSON.stringify({ workbook: "workbook.xlsx", peers: "peers.xlsx", orgs, metrics: [{ org: "Demo foundation", year: 2024, label: "Total revenue", value: 75000, source: "Fictional" }, { org: "Second Half Mentors", year: 2024, label: "Total revenue", value: 88000, source: "Fictional" }], dates: [{ label: "Demo project due", day: "2027-01-11", kind: "course", cell: "Demo" }] }, null, 1));
  fs.writeFileSync(`${dir}/event.json`, JSON.stringify({ id: "demo-golf-2026", name: "2026 Demo Golf Day", day: "2026-07-31", place: "Fictional course near Watsonville", lat: 36.945, lng: -121.72, source: "Fictional 2026 golf flyer", audience: "public", handling: "Fictional flyer for a past event. Prices belong to 2026 only.", offers: [{ label: "Player entry", kind: "entry", price: 200, includes: "One round and lunch" }, { label: "Silver package", kind: "sponsorship", price: 200, includes: "Tee sign" }, { label: "Gold package", kind: "sponsorship", price: 400, includes: "Tee sign and booth" }], sponsors: [{ name: "Quarry Street Dental" }, { name: "Blue Heron Realty" }, { name: "Paloma Print Shop" }] }, null, 1));
})();
