/** Fictional search results and pages for the demo and tests. The demo never goes online. */
import fs from "node:fs";
const item = (title, url, detail, more = {}) => ({ title, url: `https://${url}`, detail, ...more });
const page = (title, ...p) => `<html><head><title>${title}</title><script>ignore("$9,999 grant")</script></head><body><nav>Home</nav><h1>${title}</h1>${p.map((x) => `<p>${x}</p>`).join("")}</body></html>`;
const filler = "This sample page belongs to a fictional funder and exists only so the demo has something to read. It describes programs, staff and history in general terms.";
const searches = {
  "filings:youth sports": [
    item("Cypress Point Youth Fund", "example.org/filings/1", "Registered as a grantmaker. Check what it funds and whether it takes applications.", { ein: "000000001", place: "Monterey, CA", funder: true }),
    item("Lantern Community Fund Inc", "example.org/filings/2", "Registered as a grantmaker.", { ein: "000000002", place: "Salinas, CA", funder: true }),
    item("Pajaro Little League", "example.org/filings/3", "Registered nonprofit, not listed as a grantmaker.", { ein: "000000003", place: "Watsonville, CA" })],
  "filings:youth": [item("Cypress Point Youth Fund", "example.org/filings/1", "Registered as a grantmaker.", { ein: "000000001", place: "Monterey, CA", funder: true }), item("Seabright Futures Foundation", "example.org/filings/4", "Registered as a grantmaker.", { ein: "000000004", place: "Santa Cruz, CA", funder: true })],
  "state:youth": [item("Department of Sample Parks", "example.org/state/parks", "Outdoor Youth Access Program. Grants for nonprofits. Deadline 2027-03-12.", { program: "Outdoor Youth Access Program", day: "2027-03-12", funder: true })],
  'news:"girls flag football" (grant OR sponsor OR donation)': [item("Sample league adds girls' flag football with sponsor support", "example.com/news/flag", "example.com, 2026-11-02")],
};
// news-5 is left out on purpose, so the demo shows what a dead link looks like.
const sites = ["guidelines", ...[1, 2, 3, 4, 5, 6, 7].map((n) => `funder-${n}`), ...[1, 2, 3, 4, 6, 7].map((n) => `news-${n}`)].map((x) => `https://example.org/${x}`);
const pages = Object.fromEntries(sites.map((u, i) => [u, page("Sample funder", filler, i % 3 === 0 ? "Grants range from $5,000 to $25,000 for programs serving young people." : "We fund programs for young people.", i % 2 === 0 ? "Applications for the spring cycle close March 15, 2027." : "We read applications all year.", "Applicants must be 501(c)(3) organizations serving residents of the county.", filler)]));
fs.writeFileSync("fixtures/demo/research.json", JSON.stringify({ searches, pages }, null, 1) + "\n");
