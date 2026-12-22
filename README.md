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

## Not built yet

Google Docs/Sheets handoff, separate sign-ins with roles, and the timed comparison against the old workbook. [ROADMAP.md](ROADMAP.md) has the full list.

## Research sources

Nonprofit filings (ProPublica), Grants.gov, the California Grants Portal, news (GDELT) and public funder pages work without keys. Only search words and page addresses are sent. News allows one request every five seconds and often refuses; the app retries, then records the failure. For web search, set `RSF_SEARCH_KEY` (Brave Search) and `RSF_SEARCH_COST_CENTS` in `.env.local`, and give the round a spending limit when you open it. The demo reads `fixtures/demo/research.json` and never goes online.
