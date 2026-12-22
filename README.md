# RSF Intelligence

A private workspace that answers one question for the Reggie Stephens Foundation: who should we approach next, through whom, for what, and on what evidence?

![The opening screen: a finished email for each shortlisted funder](docs/sheet-1-start.jpg)

Every screen on eight pages: [PDF](docs/contact-sheet.pdf) or [one long image](docs/contact-sheet.jpg). The screenshots use the fictional demo data.

## What it does

| Part | What you get |
|---|---|
| Ready to go | A finished email, the reason and a meeting brief for each shortlisted funder |
| Overview, Calendar | The next conversation, open questions, grant windows and follow-ups |
| Explore | Every prospect on a terrain map, a network of introductions, or a list, with a file on each one |
| Contacts, Relationships | Named people, how to reach them, and which introductions are confirmed |
| Needs, Shortlist | What RSF has to pay for, who could pay for it, and a ranking people control |
| New finds | Funders the app found, read up on and ranked by itself, with the evidence. You add or pass on each one |
| Research | Rounds that look for new funders and recheck old facts. A person accepts or refuses each finding |
| Studio, Present | Emails, one-page proposals, pitch decks and briefs, plus a presentation you can record |
| Coursework, Deliverables | The extern's own writing, checked against what the course asks for |
| Files and backups | Bring in files, trace sources, merge duplicates, back up and restore |

![Overview, map, network, longlist, contacts and relationships](docs/sheet-2-people.jpg)

## Run it

```
npm install
npm run dev      # your data, http://localhost:4310 (falls back to the demo if data/private is missing)
npm run demo     # fictional data, http://localhost:4311
npm test
```

No API keys, database server or accounts are needed. Postgres runs inside the app (PGlite) and stores its files in `data/db`. The map background comes from OpenFreeMap, so it needs an internet connection; everything else works offline. Run one copy of each dataset at a time.

## Where things are

| Path | What it holds |
|---|---|
| `src/domain` | Rules with no I/O: eligibility, ask size, shortlist checks, sponsor asks, draft building, course checks |
| `src/import` | Workbook reader and importer |
| `src/db` | Schema, queries, and every write |
| `src/intel` | Finds funders from scratch: tax returns, website reading, evidence checks, planning, dossiers |
| `src/research` | Research rounds, data sources and page reading |
| `src/export` | Word, PowerPoint, PDF and Excel files |
| `src/app`, `src/components` | Screens and the local API |
| `scripts` | Demo data, an import check, terrain images and the hosted copy |
| `docs` | Contact sheet |
| `fixtures/demo` | Fictional workbook, mapping and event (`npm run fixtures` rebuilds it) |
| `data/` | Private workbook, database and exports. Ignored by git. |

## How the import works

`annotations.json` maps contacts, eligibility rules, amounts and dates to workbook cells. Every entry quotes its cell. If the cell no longer says that, the entry is dropped and reported. Changed facts get a new revision; staff answers, edits and rankings are kept. To bring in workbook changes, open Research log and choose "Check workbook for changes".

## Rules the app enforces

- Outside drafts only use wording that a named person cleared, for the exact revision they cleared.
- A failed eligibility rule keeps a funder off the shortlist.
- A program cap beats a headline range. Cohort totals and match limits are never an ask size.
- A logo on a flyer is an appearance, not a gift. Staff answers decide the ask.
- Nothing is ever sent. Exports are files on this computer.

## Ready to go, and AI wording

**Ready to go** holds a finished email, a meeting brief and the reasons for each person on the shortlist. "Write them all" makes them. Nothing is ever sent: the email opens in your own mail app.

AI is optional. Point `.env.local` at any service with an OpenAI-style chat address:

```
RSF_AI_KEY_FILE=C:/path/to/key.txt
# or RSF_AI_KEY=...   optional: RSF_AI_URL, RSF_AI_MODEL (Verda and DeepSeek V4.1 Flash by default)
```

- Emails on this screen send the funder's research notes, the contact's name and title, and what RSF says about itself in public. Staff notes, contact lists, unconfirmed introductions, anything confidential and anything out of date are never sent.
- Rewording in Studio sends only the draft and wording cleared for outside use. Meeting briefs are refused.
- Wording with a number or name that is not in the facts is thrown away. This cannot catch two true facts joined into a false one, so a person still has to read it.

## The hosted viewing copy

A read-only copy for RSF, behind a passcode. Changes made here do not appear there until you publish again:

1. Stop the app, then run `npm run hosted:save`
2. Run `npx vercel deploy --prod`

It needs `RSF_HOSTED=1` and `RSF_PASSCODE` set in Vercel. A link ending in `/login#passcode` signs in by itself, so treat that link like a key. To shut everyone out, change `RSF_PASSCODE` and deploy again. Deploy from this folder, not from GitHub: the private database is not in the repository.

## How it finds funders by itself

```
npm run research
```

This starts from RSF's public website, not from the workbook. It needs an AI key and about ten minutes. The first run also downloads public tax returns and takes longer.

1. **Learns who RSF is** from its own pages: programs, partners, people and what they would need money for.
2. **Follows the money.** It reads the tax returns of California grantmakers and keeps those that already pay for youth, school or sport work in Santa Cruz or Monterey County.
3. **Looks for businesses** on the sponsor pages of similar local groups. The AI also suggests companies to check. A suggestion stays only if the company's own site has a page about giving.
4. **Investigates.** Each funder has open questions: who can apply, how much, who to ask, when. The app works on the answer most likely to change the order, chooses the next page, and stops when the leaders settle or a limit is reached.
5. **Checks every fact.** A quote has to be on the page word for word, and every number, name and date has to be inside that quote. Anything else is refused and counted.
6. **Writes a file** on each of the leaders: why them, who to call, what to ask for, ways in, ideas, doubts.

Finished runs appear in Explore under New finds and on Overview. Nothing joins the longlist until someone adds it. `npm run research:compare -- data/intel/<run>.json` measures a run against the workbook. [docs/benchmark.md](docs/benchmark.md) has the latest result.

It follows each site's robots rules, reads one page a second per site, and never opens LinkedIn. Only public pages and RSF's public information go to the AI service. A shared name between two boards is shown as something to check, never as a confirmed introduction.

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

It runs only while the app is open, and catches up once if a date passed. The hosted copy never refreshes by itself.

## Known limits

- Recommendation decks list the next step, the ask and what to confirm, but not yet the reason for each funder.
- "Checked" dates on facts from the workbook are the day they were imported, not the day someone last read the source.
- Briefs reuse research notes as written, so read them before sharing.
- `npm run research` is started by hand. It does not repeat by itself or flag what changed since the last run yet.
- It can read an old page as current. When two pages name different people in charge, the file says so, but check names and dates before calling.
- There is no free way to search the whole web, so large companies are the weakest part of what it finds.
- Not built: Google Docs and Sheets handoff, separate sign-ins with roles, and the timed comparison with the old workbook. [ROADMAP.md](ROADMAP.md) has the full list.
