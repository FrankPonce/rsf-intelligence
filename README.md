# RSF Intelligence

A private workspace that answers one question for the Reggie Stephens Foundation: who should we approach next, through whom, for what, and on what evidence?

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
| `src/export` | Word, PowerPoint and Excel files |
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

## Not built yet

Google Docs/Sheets handoff, sign-in and hosting, automatic quarterly runs, PDF exports and recording inside Presentation Mode. [ROADMAP.md](ROADMAP.md) has the full list. The app has no sign-in, so it only accepts requests from this computer.

## Research sources

Nonprofit filings (ProPublica), Grants.gov, the California Grants Portal, news (GDELT) and public funder pages work without keys. Only search words and page addresses are sent. News allows one request every five seconds and often refuses; the app retries, then records the failure. For web search, set `RSF_SEARCH_KEY` (Brave Search) and `RSF_SEARCH_COST_CENTS` in `.env.local`, and give the round a spending limit when you open it. The demo reads `fixtures/demo/research.json` and never goes online.
