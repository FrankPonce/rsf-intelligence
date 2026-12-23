# Roadmap

The app answers one question: who should RSF approach next, through whom, for what, and on what evidence? This file tracks the build pack's requirements. Course requirement IDs (E00 to E12) are in `contracts/course.json`; the app's Deliverables page checks them against real records.

Status: ✅ built and tested, 🔨 in progress, ⬜ not started, 🔒 waiting on a person or an account

## 1. Import and one full path
- ✅ Import both workbook layouts with cell addresses, stable IDs and kept revisions
- ✅ Past sponsor offer → logo seen → staff question → answer → ask → filtered export
- ✅ Eligibility rules, program caps over headline ranges, invitation-only and cohort-total cases
- ✅ Audit log, repeat-safe exports, conflict checks

## 2. Research engine and course floor
- ✅ Research cycles with scope, budget, passes and stop reasons
- ✅ Job queue that survives a restart, can be cancelled, and never repeats finished work
- ✅ Data sources: funder web pages, nonprofit filings, federal grants, California state grants, news, and web search once a key is added
- ✅ Five search strategies, your own angles, and a log that keeps failed searches
- ✅ Candidate review with duplicate checks
- ✅ Course documents written by the extern, with field prompts and word counts
- 🔒 Google Docs and Sheets handoff: needs a Google sign-in RSF or the extern approves

## 3. Cultivation and presentation
- ✅ Map, network and list with one shared selection
- ✅ Studio: email, one-pager, deck, brief, with section locks
- ✅ Presentation mode and an editable recommendation deck
- ✅ Funding needs matched to funders
- ✅ Opportunity composer with event and pilot costs
- ✅ Relationship history
- ✅ Contact history, ratings and people added by hand, with outcomes on Insights
- ✅ Record narration inside presentation mode (voice, or slides and voice)
- ✅ Ready to go: a finished email and brief for each shortlisted person, with optional AI writing
- ✅ Contact photos from official pages, with a check that the page ties the picture to the name
- ✅ Individual donors, and the grant trail from a similar nonprofit to its funder
- ✅ Research finds individual donors from public giving, and reads local news for reasons to call

## 4. Repeat use and release
- ✅ Snapshots and quarter-over-quarter comparison
- ✅ Live site that opens with one shared link, saves, and can undo
- ✅ About RSF page that every email, proposal and search reads from
- ✅ One button that runs the research engine again, once a month
- 🔒 Separate sign-ins and roles, with editing online: RSF has to choose an owner
- ✅ Public demo with invented funders, donors and contacts. RSF still has to sign off on its logo and photos there
- ✅ Automatic rounds and deadline checks while the app is running
- ✅ Merge duplicates, with undo
- ✅ Import any file, reopen facts when a source changes, delete a source and what came from it
- ✅ PDF copies of exports
- ✅ Backup and restore, with a check that the backup opens
- 🔨 Paid web search: built, never tested with a real key
- ⬜ Time the app against the old workbook with real users

## 5. Finding funders by itself
- ✅ Discovery from tax returns, local sponsor pages and company giving pages, without the workbook
- ✅ Facts with exact quotes, refused when the quote does not hold them
- ✅ Research planner that follows open questions, doubts and contradictions
- ✅ Ratings, eligibility, order and full files for the leaders
- ✅ Warm links traced from the people and groups RSF really knows
- ✅ Benchmark against the workbook ([result](docs/benchmark.md))
- ✅ Peer comparison and other course files written from research, kept apart from the extern's own reflections
- ✅ Open eligibility rules settled from evidence, for new finds and the longlist
- ⬜ Repeat by itself and report only what changed
- ⬜ Fewer screens: Briefing, Atlas, Network, Studio

## Decisions only RSF can make
Current funding need and staff hours, who owns each relationship, what counts as an acceptable introduction, the next tournament's date and packages, which outcomes and photos can be shared, and who maintains this.
