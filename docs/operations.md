# Running it

## The live site

RSF's own copy. Anyone with the link can use it and change things: there are no accounts, so people type their name once and it is kept with what they save.

**What can be changed there:** RSF profile, notes, answers, follow-ups, the shortlist, contacts, emails and everything else used day to day. Importing the workbook, restoring backups and merging duplicates only work on your own computer.

**Where changes are kept:** in private Vercel Blob storage. Each save is one small numbered file with the rows before and after. Every running copy reads the files it has not seen before it shows a page. If two people change the same thing at once, the second one is told and nothing is overwritten. **Recent changes** lists the saves, and most can be undone.

**To publish a new version:**

1. Stop the app, then run `npm run hosted:save`. It takes in everything saved on the live site first, and stops if it cannot
2. Run `npx vercel deploy --prod`

| Set in Vercel | What for |
|---|---|
| `RSF_HOSTED=1` | Opens the saved database |
| `RSF_PASSCODE`, `RSF_LINK` | Signing in. The link to share ends in `/login#` and the value of `RSF_LINK`. Treat it like a key: change `RSF_LINK` and deploy to make a new one. Everyone who came in with the old link is signed out. Set `RSF_LINK_UNTIL` to a day such as `2027-06-30` and it stops by itself after that. A signed-in browser stays in for 30 days at most. |
| `BLOB_READ_WRITE_TOKEN` | Saving. Vercel adds it when a private Blob store is connected. Put the same value in `.env.local`. Without it the site is read only |
| `RSF_AI_KEY` | Searches and email rewording. Without it both are switched off |

Deploy from this folder, not from GitHub: the private database is not in the repository.

## Find new opportunities

The button runs the whole research engine, the same code as `npm run research`. It takes an hour or two, and the page can be closed.

- It runs on a small private machine (Vercel Sandbox) in turns of under 45 minutes. Each turn starts where the last one stopped, and nothing already read or asked is paid for twice.
- The machine gets the code from this repository, so push before you publish.
- It is sent the names on the list, what the RSF profile says and which rules are open. Notes, answers and contact lists stay on the site.
- Results are added next to what is there. Notes, answers, choices and the shortlist order stay as they are.
- One search every 28 days. One that failed can be tried again right away.

## The open demo

[rsf-intelligence-demo.vercel.app](https://rsf-intelligence-demo.vercel.app) needs no passcode because it holds only invented funders, donors, contacts, emails and needs, with drawn portraits. It is a separate Vercel project with `RSF_HOSTED=1` and `RSF_PUBLIC=1`. In that mode the app opens `hosted/demo.tar.gz` and nothing else.

1. Run `npm run hosted:demo`
2. Copy the project to a clean folder without `data/` and without `hosted/db.tar.gz`
3. Deploy from that folder

Pushing to GitHub does not deploy. Those builds would have no database, so `vercel.json` turns them off.

## Ready to go, and AI wording

**Ready to go** holds a finished email, a meeting brief and the reasons for each person on the shortlist. "Write them all" makes them. Nothing is ever sent: the email opens in your own mail app.

AI is optional. Point `.env.local` at any service with an OpenAI-style chat address:

```
RSF_AI_KEY_FILE=C:/path/to/key.txt
# or RSF_AI_KEY=...   optional: RSF_AI_URL, RSF_AI_MODEL (Verda and DeepSeek V4.1 Flash by default)
```

- Code lays the email out first: the order, who Reggie is, what RSF runs and the sign-off are already written. The AI fills two or three small blanks, and each blank gets only its own facts. Code then checks names, numbers, dates and stock phrases, a second AI pass checks the facts, and a last pass smooths the wording without being allowed to add anything.
- What is sent: the funder's research notes, its past gifts, the idea that fits it, what RSF and the reader have done together in public, the contact's name and title, and what RSF says about itself in public. Staff notes, contact lists, unconfirmed introductions, anything confidential and anything out of date are never sent.
- One-page proposals are put together by code: who RSF is, the idea, the funder's own past gifts, and a budget. No AI words them until someone presses a rewording button.
- Rewording in Studio sends only the draft and wording cleared for outside use. Meeting briefs are refused.
- Wording with a number or name that is not in the facts is thrown away. This cannot catch two true facts joined into a false one, so a person still has to read it.

## How the import works

`annotations.json` maps contacts, eligibility rules, amounts and dates to workbook cells. Every entry quotes its cell. If the cell no longer says that, the entry is dropped and reported. Changed facts get a new revision; staff answers, edits and rankings are kept. To bring in workbook changes, open Research log and choose "Check workbook for changes".
