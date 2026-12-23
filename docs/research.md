# How the research works

## How it finds funders by itself

```
npm run research
```

This starts from RSF's public website, not from the workbook. It needs an AI key and 20 to 45 minutes. The first run also downloads public tax returns and takes longer.

1. **Learns who RSF is** from its own pages: programs, partners, people and what they would need money for.
2. **Follows the money.** It reads the tax returns of California grantmakers and keeps those that already pay for youth, school or sport work in Santa Cruz or Monterey County.
3. **Looks for businesses** on the sponsor pages of similar local groups. The AI also suggests companies to check. A suggestion stays only if the company's own site has a page about giving.
4. **Investigates.** Each funder has open questions: who can apply, how much, who to ask, when. The app works on the answer most likely to change the order, chooses the next page, and stops when the leaders settle or a limit is reached.
5. **Checks every fact.** A quote has to be on the page word for word, and every number, name and date has to be inside that quote. Anything else is refused and counted.
6. **Finishes the longlist.** Only now does it look at who is already listed. They get the same reading, along with the rules people left open.
7. **Traces warm links from RSF's side.** It reads RSF's own site for every sponsor, partner, co-host, venue, board member and person RSF thanks, and adds the ties in RSF's records. Then it follows each one to the funders: their staff and boards, who they paid, who names them. Media coverage, old schools and shared town names do not count. Every funder it reads gets an answer: knows RSF, a way in, or a cold start. Students' names are never collected.
8. **Answers eligibility.** Every open rule becomes one of these: met, met by asking for the right thing, a date, a first step, by invitation, closed, or a question only RSF or the funder can answer. An answer needs a citation. Dates are worked out in code from the funder's own words, and a second reading can throw an answer out. A "no" about where they give or what they fund can only be disproved with a fact about RSF.
9. **Finds a reason and tests ideas.** It looks for anniversaries, things a named person says they enjoy, a funder's own events and what is new, on the funder's site, in fourteen local newsrooms and trade papers that allow reading, and in Wikidata for founding years. Then thinking up ideas and checking them are separate jobs. First the AI dreams up six ideas per funder from six starting points, without worrying about cost. A second step turns the best into plans a tiny staff could do. Each plan is tested against the funder's rules, partners are looked up, and good ideas that failed go back once to be reshaped. Last, a different and stronger model tries to prove each surviving plan wrong, and its doubts go back once for a better version. At most three ideas per funder stay. A partner is marked as already working with RSF, shown by its own site to run this, or only working in the field by its tax return. Filming a game or paying for a banner is not enough. Real event results come from Schedule G of nearby groups' tax returns. Budgets are added up in code from [published local prices](../src/domain/budget.ts): city field, school gym, coaches' pay and insurance. Anything without a published price, such as a bus, is listed as still to be priced. Every idea gets three scores, opportunity, readiness and evidence, and seven quality marks where the lower of code and the second model counts ([quality.ts](../src/domain/quality.ts)). The overall score is an order to look at things in, not a chance of getting money. Hours are the app's own estimate.
10. **Looks for help that already exists.** For each thing RSF may need (money for running costs, people, rides, places, equipment, introductions, good things for the young people), it lists organizations likely to give it, opens their own sites and follows two steps of links. An offer is kept only when the page says in its own words what is given and who can use it or how. A different model then marks it. RSF sets how much it needs each one in RSF profile and needs. Until then a need is treated as an open question and never written as a fact.

    **Then it looks beyond grants.** Code reads the whole California Grants Portal and Grants.gov and keeps only what is open, meant for nonprofits and about young people. It adds up federal awards that are still running nearby, then looks for the agencies that pay outside groups. A web search (Keenable, free, no key needed) finds pages for event sponsors, employee giving and national programs. A search result is only a place to look: the page is opened, quoted and checked like any other. Offers that have closed, are only for employees with no way in for RSF, or are only for public agencies are dropped. It also collects what golf days nearby charge sponsors. The search words name public places and programs, never the private shortlist. `from=channels` runs this part alone. A full pass costs about $3.30.
11. **Starts from local news, not from a funder.** It reads this year's stories in the local newsrooms that allow it and keeps only things that are happening here and still ahead: a field or gym being built, a company growing, a school reaching out, new public money, a group looking for partners. Each one needs its exact passage, and crime, accidents and family matters are thrown out. Then it asks what RSF could honestly add, who would benefit and what small question to ask first, and only after that which funder's own facts fit. A different model tries to talk RSF out of each one. A group that asks for something comes first, then something anyone can join, then doors that may open. A new building with no request behind it is only a maybe, and at most three of those are kept.
12. **Gets to know events that already run here.** Results come from every tax return on file, so one event shows several years. It reads up to 180 of them, starting with the ones that come back every year, make money and belong to a small group. The event's own pages give the organizer, venue, date, sponsors, packages, who benefits and ways to take part, and each of those has to be printed there. Companies thanked by more than one group are listed with any tie RSF has to them.
13. **Finds individual donors.** It uses only giving people made public: family foundations' tax returns (only people who carry the foundation's name, not staff or lawyers), donor lists and yearly reports of nearby groups, event sponsors, and named gifts in the four local papers. Every name needs its exact passage or a tax return. It leaves out memorials, estates, legacy pages, schools' donor pages, political and church giving, people who received money, and RSF's own people. The way to reach someone is their foundation, their work or an introduction, never a home address. Donors never go on the course shortlist. One household is matched by surname and first name, and very common names are kept apart.
14. **Writes a file** on each of the leaders: why them, who to call, what to ask for, ways in, ideas, doubts.
15. **Drafts the course files that rest on research:** fundraising overview, comparable nonprofits, AI practices, gap slide, criteria, search log and two close calls. Whatever fails its checks is left blank. The context memo and the process note are yours to write.

The app makes a backup, then takes the results in. Winners lead Today, and one press on Shortlist makes them the five. Research fills gaps and replaces its own earlier drafts. It never changes a rating, the order of the shortlist, or anything a person answered or wrote. New finds join the longlist only when someone adds them. `npm run research -- blind` does everything except step 6, for a fair comparison with the workbook. `npm run research:compare -- data/intel/<run>.json` measures a run against the workbook. [benchmark.md](benchmark.md) has the latest result.

It follows each site's robots rules, reads one page a second per site, and never opens LinkedIn. Public pages and RSF's public information go to the AI service. So do the names of longlisted funders, the wording of rules left open, the peer research in the workbook, and which funders and golf sponsors RSF has a tie to. Who reported a tie, notes and contacts already on file stay here. A shared name between two boards counts only at a group RSF knows, and is drawn as likely, never as confirmed.

`npm run research -- resume data/intel/<run>.json from=donors` looks only for donors, `from=signals` only for new reasons to call, `from=notes` writes the first messages again, `from=channels` looks only beyond grants, `from=nearby` reads only the outside help, local news and events, and `from=strategy only` redoes the ideas. Signals take about four minutes and donors about ten, because each kept name is also checked against the local papers in case the person has died. Everything else stays as it was.

With the app stopped, `npm run research:export` puts the ideas, contacts, budgets, emails and proposals in one Markdown file, `data/exports/rsf-research-for-review.md`, for somebody who cannot open the app. It holds real names, so it stays out of Git. Staff notes, meeting briefs and students' names are left out.

The end of a full run says how many pages could not be read and why. When a site refuses an automated visit, the app does not try to get around it: open the page yourself and add what you see.

## Where the older research rounds look, and how often

It does not search the whole internet. A round reads:

| Source | What it gives |
|---|---|
| ProPublica | Nonprofit filings in California |
| Grants.gov | Federal grants |
| California Grants Portal | State grants |
| GDELT | News from the last three months. It often refuses requests; the app retries, then records the failure |
| Public pages already cited for a funder | Changes to amounts, rules and deadlines |
| Brave web search | The wider web. Off until you add a paid key, and not yet tested with a real one |

These rounds do not read LinkedIn, paid grant directories, or PDFs they meet online. Search words and page addresses go to the sources. With an AI key, web and news results go to the AI service to pick out who is giving the money. To turn on web search, set `RSF_SEARCH_KEY` and `RSF_SEARCH_COST_CENTS` in `.env.local` and give the round a spending limit. The demo reads `fixtures/demo/research.json` and never searches online.

**Nothing refreshes until you turn it on** in Files and backups, Automatic checks. The starting settings are:

- Pages behind deadlines and the shortlist: every 7 days (you can pick 1 to 90)
- A full round: every 90 days (you can pick 7 to 366), up to 80 requests or 30 minutes, free sources only

It runs only while the app is open, and catches up once if a date passed. The live site never refreshes by itself: someone presses "Find new opportunities".
