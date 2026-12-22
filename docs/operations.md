# Running it

## The hosted viewing copy

A read-only copy for RSF, behind a passcode. Changes made here do not appear there until you publish again:

1. Stop the app, then run `npm run hosted:save`
2. Run `npx vercel deploy --prod`

It needs `RSF_HOSTED=1` and `RSF_PASSCODE` set in Vercel. The link to share ends in `/login#` and the value of `RSF_LINK`, and signs in by itself. Treat it like a key: change `RSF_LINK` and deploy to make a new one, or `RSF_PASSCODE` to sign everyone out. Deploy from this folder, not from GitHub: the private database is not in the repository.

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

- Emails on this screen send the funder's research notes, the contact's name and title, and what RSF says about itself in public. Staff notes, contact lists, unconfirmed introductions, anything confidential and anything out of date are never sent.
- Rewording in Studio sends only the draft and wording cleared for outside use. Meeting briefs are refused.
- Wording with a number or name that is not in the facts is thrown away. This cannot catch two true facts joined into a false one, so a person still has to read it.

## How the import works

`annotations.json` maps contacts, eligibility rules, amounts and dates to workbook cells. Every entry quotes its cell. If the cell no longer says that, the entry is dropped and reported. Changed facts get a new revision; staff answers, edits and rankings are kept. To bring in workbook changes, open Research log and choose "Check workbook for changes".
