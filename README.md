<div align="center">

<img src="docs/images/banner.jpg" alt="RSF Intelligence. Who to call next, and why. RSF athletes behind the Reggie Stephens Foundation logo." width="100%">

<br>

[![Live demo](https://img.shields.io/badge/live%20demo-open-ef4037?style=for-the-badge&labelColor=0b0b0c)](https://rsf-intelligence-demo.vercel.app)
[![Launch video](https://img.shields.io/badge/launch%20video-51%20seconds-ef4037?style=for-the-badge&labelColor=0b0b0c)](https://rsf-intelligence-demo.vercel.app/media/launch.mp4)
[![Slides](https://img.shields.io/badge/slides-present-ef4037?style=for-the-badge&labelColor=0b0b0c)](https://rsf-intelligence-demo.vercel.app/present)
![Status](https://img.shields.io/badge/status-in%20use-e3b866?style=for-the-badge&labelColor=0b0b0c)
<br>
![Next.js](https://img.shields.io/badge/next.js-16-fafafa?style=for-the-badge&logo=nextdotjs&logoColor=white&labelColor=0b0b0c)
![React](https://img.shields.io/badge/react-19-fafafa?style=for-the-badge&logo=react&logoColor=ef4037&labelColor=0b0b0c)
![TypeScript](https://img.shields.io/badge/typescript-strict-fafafa?style=for-the-badge&logo=typescript&logoColor=ef4037&labelColor=0b0b0c)
![Postgres](https://img.shields.io/badge/postgres-PGlite%20inside-fafafa?style=for-the-badge&logo=postgresql&logoColor=ef4037&labelColor=0b0b0c)
![AI](https://img.shields.io/badge/AI-DeepSeek%20Flash%20·%20optional-fafafa?style=for-the-badge&labelColor=0b0b0c)

[**▶ Live demo**](https://rsf-intelligence-demo.vercel.app) · [**▶ Video**](https://rsf-intelligence-demo.vercel.app/media/launch.mp4) · [**▶ Slides**](https://rsf-intelligence-demo.vercel.app/present) · [**Overview**](#-overview) · [**In numbers**](#-in-numbers) · [**What you can do**](#-what-you-can-do) · [**Data sources**](#-data-sources) · [**How it works**](#%EF%B8%8F-how-it-works) · [**Quickstart**](#-quickstart) · [**Repo map**](#%EF%B8%8F-repository-map) · [**Privacy**](#-data-and-privacy) · [**Limits**](#-known-limits)

</div>

---

## 🎯 Overview

RSF Intelligence is a private workspace for the [Reggie Stephens Foundation](https://reggiestephens.org). It answers one
question: **who should we approach next, through whom, for what, and on what evidence?**

It finds funders and individual donors by itself, reads tax returns, websites and local news, works out whether RSF
qualifies, looks for someone RSF already knows there, and opens on a finished email. It also looks past grants: city money, paid
program work, event sponsors, fundraising deals with businesses, employee giving and national programs. And it can start
from a problem instead of a funder, and compare every way to solve it.

> *Open it, and the next call is already there.*

<div align="center">

[<img src="docs/images/video.jpg" alt="Play the 51 second launch video" width="86%">](https://rsf-intelligence-demo.vercel.app/media/launch.mp4)

<sub>The launch video, 51 seconds, with sound. Made in code, from the app's own screens.</sub>

</div>

| | |
|---|---|
| **Problem** | A small foundation has no time to read hundreds of funder websites, and a spreadsheet does not say who to call on Monday. |
| **Approach** | A chain of steps where AI does the reading and code does the checking. A fact from a web page needs a quote that is really on that page. |
| **The twist** | It starts from who RSF already knows, and answers the eligibility rules it can, so few are left for a person to ask about. |
| **Live** | [rsf-intelligence-demo.vercel.app](https://rsf-intelligence-demo.vercel.app), read only and full of invented funders, donors and people. RSF has its own copy that saves |
| **Status** | In use for the RSF externship. Nothing is ever sent for you: emails open in your own mail app. |
| **Built by** | [Frank Ponce](https://github.com/FrankPonce) · [frankponce.dev](https://frankponce.dev) |
| **Stack** | Next.js 16 · React 19 · TypeScript · PGlite (Postgres in the app) · MapLibre · DeepSeek V4.1 Flash · Vitest · Vercel |

| Every prospect on real terrain | Three things to start with |
|---|---|
| ![Explore: funders on a terrain map of Monterey Bay, with one funder's file open](docs/images/explore.jpg) | ![Ideas: three recommendations from three different places, each with what to do first](docs/images/ideas.jpg) |
| **Money and help beyond grants** | **People who already give nearby** |
| ![Resources and support: ways to cover running costs side by side, then one offer in the giver's own words, with who can use it and how](docs/images/resources.jpg) | ![Individual donors on the map, with one donor's file and next step open](docs/images/donors.jpg) |
| **Reasons to call this year** | **Slides that move over the map** |
| ![Reasons to call: anniversaries, what people care about, and what is new](docs/images/reasons.jpg) | ![Presentation: the first three funders, with a route between them on the map](docs/images/deck.jpg) |
| **The next conversation** | **Emails already written** |
| ![Today: the next step, dates and open questions](docs/images/overview.jpg) | ![Studio: a finished email to the first funder, with what to know before sending](docs/images/studio.jpg) |
| **People, not just organizations** | **Who can introduce us** |
| ![Contacts: named people and how to reach them](docs/images/contacts.jpg) | ![Network: the chain of people between RSF and a funder](docs/images/network.jpg) |
| **Every rating side by side** | **What local fundraisers really keep** |
| ![List: every funder with its status, ratings and gift size](docs/images/list.jpg) | ![Fundraising events: what nearby golf days, dinners and runs kept after costs, and what sponsors pay](docs/images/events.jpg) |

<sub>Screenshots use the demo: every funder, donor and contact in them is invented, and the portraits are drawn. Every screen: [PDF](docs/contact-sheet.pdf) or [one long image](docs/contact-sheet.jpg). Terrain: Mapzen, USGS, NOAA. Map: OpenFreeMap, OpenStreetMap.</sub>

---

## 🔢 In numbers

From the research of 22 and 23 December 2026:

| | |
|---:|---|
| **18,058** | California grantmakers looked at |
| **15,435** | tax returns read, to see who already pays for work like RSF's |
| **616** | of them give in Santa Cruz or Monterey County |
| **74** | funders investigated one by one |
| **816** | AI claims thrown out by code because the page did not back them up |
| **142 of 167** | open eligibility rules settled or given a next step. 25 still need a person to ask |
| **13** | funders with a way in: 9 that know RSF, 4 one step away |
| **125 → 59** | ideas suggested, and ideas that held up |
| **788 → 61** | offers of money and help read in the giver's own words, and offers put forward. Another 160 small ones that checked out sit in a fold |
| **35** | ways to solve seven kinds of need, each searched on its own and compared by cost, hours and how long it lasts |
| **21** | golf sponsor packages priced, to compare with RSF's own |
| **11 of 33** | openings on a new, harder blind list that the app put forward the first time, up from 9. After one round of fixes, 19 are on the page. On the first, easier list it shows 13 of 16 |
| **220 → 87 → 12** | local news stories read, developments the papers really describe, and openings kept |
| **304 → 24** | public facts noted about funders, and the ones put forward as a reason to call |
| **51** | individual donors kept, out of about 520 households looked at |
| **15** | ideas from earlier searches that the latest one missed. The app opened their pages again, and they still hold |
| **335** | automated tests |

<sub>An earlier run, compared with the hand-made workbook: [docs/benchmark.md](docs/benchmark.md). Nobody at a funder has confirmed these results.</sub>

---

## 🔎 What you can do

| Where | What you get |
|---|---|
| 🏠&nbsp;**Today** | The next conversation, the best idea right now, and questions only a person can answer. Each answer says what it will change |
| 🗺️&nbsp;**Explore** | Every prospect on a terrain map, a network of introductions, or a list, with a file on each. Contacts and Relationships are here too |
| 💡&nbsp;**Ideas,&nbsp;Recommended** | Three to start with, each from a different place, then the next best of each kind, and finds that fit together |
| 🚀&nbsp;**All&nbsp;opportunities** | What RSF could do for each funder, scored from 0 to 100, with the person to contact, the first step and a first message |
| 🤲&nbsp;**Resources&nbsp;and&nbsp;support** | City money, paid program work, sponsors, business deals and free help, each in the giver's own words. Each need starts with the easiest answer and compares every way to solve it |
| 📰&nbsp;**Local&nbsp;openings** | Stories in the local papers where somebody asks for something, or where anyone can join |
| 🎉&nbsp;**Reasons&nbsp;to&nbsp;call** | Anniversaries, what a named person says they enjoy, what is new, and what they already pay for. Each links to its source |
| ⛳&nbsp;**Fundraising&nbsp;events** | What golf days, galas and runs nearby really kept over the years, who sponsors them, and what a sponsor package costs |
| 🎤&nbsp;**Studio,&nbsp;Present** | A finished email for each shortlisted funder, one-page proposals, pitch decks and briefs, plus [animated slides](https://rsf-intelligence-demo.vercel.app/present) you can present and record: the five to approach, then the three ideas to start with |
| ⭐&nbsp;**Shortlist,&nbsp;Calendar** | A ranking people control, grant windows and follow-ups. Both open from Today |
| 💛&nbsp;**Individual&nbsp;donors** | People and family foundations that already give nearby: what they gave, to whom, how to reach them, and a score that shows its reasons |
| 🧡&nbsp;**RSF&nbsp;profile&nbsp;and&nbsp;needs** | RSF's story, programs, dates, partners, what it needs most and any problem it wants solved. Every email, proposal and search reads from here |
| 🔭&nbsp;**Find&nbsp;new** | One button that runs the whole research engine again, once a month, and shows how far it is |
| ↩️&nbsp;**Recent&nbsp;changes** | Who saved what on the live site, with undo |
| 🔀&nbsp;**How&nbsp;it&nbsp;works** | The whole pipeline as a board you can click through, with code, AI and people in different colors |
| 📈&nbsp;**Insights** | What RSF thinks of the ideas, what outreach has led to, and how RSF compares with similar nonprofits |
| 🔬&nbsp;**Research** | Each step the engine took, and rounds that recheck old facts |
| 🎓&nbsp;**Coursework,&nbsp;Deliverables** | The extern's own writing, checked against what the course asks for |
| 🗄️&nbsp;**Files&nbsp;and&nbsp;backups** | Bring in files, trace sources, merge duplicates, back up and restore |

---

## 📚 Data sources

Everything is public except RSF's own workbook. Each fact keeps a link to the page or return it came from.

| Source | What it gives |
|---|---|
| **IRS lists and tax returns** (990, 990-PF) | Who gives, how much, to whom, who runs it, and whether it takes requests |
| **Schedule G** of nearby groups' returns | What their golf days, dinners and runs brought in, cost and kept |
| **Funders' own websites and PDFs** | Rules, dates, gift sizes, staff, past grants and news |
| **Sponsor and donor pages** of similar local groups | Companies and households that already support youth, school and sport work |
| **RSF's public site** | Programs, partners, sponsors and people, which is where every warm link starts |
| **Four local papers** | Named gifts, events and news about people who give |
| **Ten more newsrooms and trade papers** | News about funders and their leaders, and what is being built, opened or started nearby |
| **Event pages** of local groups | Venue, date, sponsors and how to take part |
| **Wikidata** | Founding years, for anniversaries |
| **ProPublica** | Nonprofit filings and similar groups |
| **Grants.gov, California Grants Portal** | Every open federal and state grant, sorted by code for who may apply |
| **USAspending** | Public awards still running nearby, to see who holds money for work like RSF's |
| **Keenable web search** | Pages for sponsors, employee giving and national programs. Free. It only says where to look: the page is still opened and checked |
| **SEC filings** | Which large companies employ people here |
| **GDELT** | News from the last three months |
| **Brave web search** | The wider web. Optional, needs a paid key, not tested with one yet |
| **Mapzen, USGS, NOAA, OpenFreeMap, OpenStreetMap** | Terrain and the map |
| **RSF's workbook** | The starting longlist, brought in cell by cell |

DeepSeek V4.1 Flash does the reading and the wording. It is not a source: a claim with no matching quote is thrown out.

---

## ⚙️ How it works

![The whole pipeline as a board of connected steps: find who gives, read a page without guessing, judge the funder, start from Santa Cruz, test ideas, check it all once more, write to them](docs/images/workflow.jpg)

This is a page in the app. Press **Play a run** to walk through it, or click a step to see what goes in, what comes out and the code behind it. The same board as [a picture, a PDF, data and Mermaid](docs/workflow/workflow.md). [Try it in the demo](https://rsf-intelligence-demo.vercel.app/how).

```mermaid
flowchart LR
  R["RSF's public site"] --> F["Tax returns"]
  F --> S["Sponsor pages and companies"]
  S --> W["Read each funder"]
  W --> C["Check every quote"]
  C --> E["Answer each rule"]
  E --> L["Trace warm links"]
  L --> A["Audit the leaders"]
  A --> I["Find a reason and test ideas"]
  I --> B["Look beyond grants"]
  B --> G["Find people who give"]
  N["Local news and events"] --> I
  G --> P["Plans, emails and course files"]
  P --> H{"A person decides"}
```

- **AI reads, code checks.** A quote has to be on the page word for word, and numbers, names and dates have to be inside it.
- **Rules get answers.** Each open rule becomes met, a date, a first step, by invitation, closed, or a question for a person.
- **Warm links start from RSF.** It follows RSF's own sponsors, partners and board to each funder. Every funder it reads gets an
  answer: knows RSF, a way in, or a cold start.
- **It argues with itself.** A second reading looks for rules the first one missed on the likely winners.
- **Ideas follow the funder.** The best one, and any reason to call, shows on the map panel, the list, Contacts and the emails.
- **Ideas have to survive.** It looks for public reasons to call, such as an anniversary or something a director says they enjoy,
  thinks up ideas freely, turns the best into small plans, looks up partners, and drops what the funder's own rules or the
  hours of work do not support. A different AI model then tries to prove each survivor wrong.
- **It finds people who give, too.** Only from giving they made public: family foundations, donor lists, event sponsors and named
  gifts in local news. It keeps no home address, wealth or family details, and each gift links to its page.
- **Some ideas start from the news.** It reads local stories for something that is really happening, asks what RSF could add, and only then
  looks for who might pay.
- **It starts from the problem, too.** Tell it "nobody does the books" and it looks for every way to solve that, then starts with the one
  that asks least of a tiny staff.
- **It learns a little.** When staff rate ideas, similar ones move up or down a few places, and the card says why.
- **It looks past grants.** City money, agencies that pay outside groups, event sponsors, business deals, employee giving and national programs. An offer
  needs its own words on the page, still has to be open, and has to be meant for a group like RSF.
- **Each ask is judged by its own rules.** Money, a first meeting, donated goods, joining a program and running an event need different things.
- **One idea, one version.** An email, its proposal and its brief are tied to the same version of the same idea.
- **Events are compared with real ones.** What a golf day or a dinner keeps comes from the tax returns of groups nearby.
- **A score is an order, not a chance.** Each idea shows three: what it could be worth, how ready RSF is, and how much is known.
- **People stay in charge.** Research never changes a rating, the shortlist order, or anything a person wrote.

The app also enforces a few rules of its own:

- Outside drafts only use wording that a named person cleared, for the exact revision they cleared.
- A failed eligibility rule keeps a funder off the shortlist.
- **A new search does not lose old finds.** What an earlier search found and the new one missed comes back only while its page still says it.
- **One last look at everything.** A gift size has to come from the same program, a rule about who may apply cannot be left out, and an offer is named after whoever runs the page.
- A program cap beats a headline range. Cohort totals and match limits are never an ask size.
- A logo on a flyer is an appearance, not a gift. Staff answers decide the ask.

The full method, the sources and how often they refresh: [docs/research.md](docs/research.md).

---

## 🚀 Quickstart

You need Node 22 or newer. No keys, accounts or database server.

```bash
npm install
npm run app      # builds, then opens on http://localhost:4310 (this is the fast one, for daily use)
npm run demo     # fictional data on http://localhost:4311
```

| Command | What it does |
|---|---|
| `npm run dev` | For changing the code. Slower, because pages are built as you open them |
| `npm test` | The tests |
| `npm run research` | A full research run. Needs an AI key and 20 to 45 minutes, longer the first time |
| `npm run hosted:save` | Takes in what was saved on the live site, then saves the database for the next version of it |
| `npm run hosted:demo` | Builds the open demo from invented records only |

Your data is used if `data/private` exists; otherwise the app falls back to the demo. The map background needs internet. Run one
copy of each dataset at a time. AI keys, the live site and importing the workbook: [docs/operations.md](docs/operations.md).

---

## 🗂️ Repository map

| Path | What is in it |
|---|---|
| [`src/domain`](src/domain) | Rules with no I/O: eligibility, warm links, ask size, shortlist and course checks |
| [`src/intel`](src/intel) | The research engine: tax returns, website reading, evidence checks, plans |
| [`src/research`](src/research) | Research rounds, data sources and page reading |
| [`src/db`](src/db) | Schema, queries and every write |
| [`src/import`](src/import), [`src/export`](src/export) | Workbook importer; Word, PowerPoint, PDF and Excel files |
| [`src/app`](src/app), [`src/components`](src/components) | Screens and the local API |
| [`scripts`](scripts) | Research runs, demo data, terrain images and the hosted copy |
| [`fixtures/demo`](fixtures/demo) | Invented workbook, funders, donors, ideas and event |
| [`docs`](docs) | [Research](docs/research.md) · [operations](docs/operations.md) · [benchmark](docs/benchmark.md) · [every screen](docs/ui-review.md) · [contact sheet](docs/contact-sheet.pdf) · [roadmap](ROADMAP.md) |
| `data/` | Private workbook, database and exports. Ignored by git |

---

## 🔐 Data and privacy

- The private workbook, database and exports stay out of git. The demo is fictional and runs without keys.
- RSF's own copy is a separate site that opens with a link RSF shares. What people change there is kept in private storage. The open demo never receives any of it.
- About people, it keeps only what they or their employer made public about sport, community or work. Family, faith, health,
  politics and home life are thrown out by code.
- Staff notes, contact lists and anything marked confidential are never sent to the AI service. What is sent:
  [research](docs/research.md) and [email wording](docs/operations.md).
- It follows each site's robots rules, reads one page a second per site, and never opens LinkedIn. Students' names are never collected.
- RSF's photos and logo belong to the Reggie Stephens Foundation.

---

## 🚧 Known limits

- Research starts when someone presses the button. It does not repeat by itself or flag what changed since the last run yet.
- Anyone with RSF's link can change things there. Names are typed, not checked, but every save is listed and most can be undone.
- It can read an old page as current. When two pages name different people in charge, the file says so, but check names and dates before calling.
- Its web search is good at finding pages but misses some. In the blind test above, 15 of 33 known openings are not shown, among them small city grants and some shops' donation forms.
- Federal contracts on SAM.gov need a key RSF has to request, and California's contract site turns automated visits away, so both are missing.
- "Checked" dates on facts from the workbook are the day they were imported, not the day someone last read the source.
- Briefs reuse research notes as written, so read them before sharing.
- Not built: Google Docs and Sheets handoff, separate sign-ins with roles, and the timed comparison with the old workbook.
  [ROADMAP.md](ROADMAP.md) has the full list.
