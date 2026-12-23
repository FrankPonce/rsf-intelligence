# How a search works

![The workflow as a board of 30 connected steps](workflow.svg)

AI reads and proposes. Code checks, counts and decides. A person sends. Made from the app's own board by `npm run workflow:export`. [Walk through it live](https://rsf-intelligence-demo.vercel.app/how).

| Counted in the search of 23 December 2026 | |
|---|---|
| **18,058** | grantmakers looked at |
| **616** | give locally |
| **74** | studied one by one |
| **788** | offers of help read |
| **125 to 59** | ideas suggested, ideas that held up |
| **15** | older ideas checked again and kept |

```mermaid
flowchart LR
  subgraph g0["Find who gives"]
    s_start["Find new"]:::person
    s_irs["Tax returns"]:::web
    s_sites["Websites"]:::web
  end
  subgraph g1["Read a page without guessing"]
    s_cut["Cut into pieces"]:::code
    s_mark["Mark the values"]:::code
    s_label["Label facts"]:::ai
    s_prove["Check facts"]:::code
  end
  subgraph g2["Judge the funder"]
    s_rate["Rate the fit"]:::ai
    s_settle["Settle rules"]:::ai
    s_rank["Rank funders"]:::code
  end
  subgraph g3["Start from Santa Cruz"]
    s_news["Local papers"]:::web
    s_help["Free help"]:::web
    s_events["Local events"]:::web
    s_beyond["Beyond grants"]:::web
    s_asks["Who is asking?"]:::code
    s_vet["Try to reject it"]:::second
  end
  subgraph g4["Test every idea"]
    s_dream["Dream"]:::ai
    s_plan["Make it real"]:::ai
    s_test["Argue against it"]:::ai
    s_second["Second opinion"]:::second
    s_keep["Keep or drop"]:::code
  end
  subgraph g5["Check it all once more"]
    s_back["Recheck old finds"]:::web
    s_look["One last look"]:::code
    s_list["Start here"]:::code
  end
  subgraph g6["Write to them"]
    s_pick["Reggie picks"]:::person
    s_kit["Lay out email"]:::code
    s_write["Fill the blanks"]:::ai
    s_proof["Proofread"]:::code
    s_send["Reggie sends"]:::person
    s_learn["What happened"]:::person
  end
  s_start --> s_irs
  s_start --> s_sites
  s_irs --> s_cut
  s_sites --> s_cut
  s_cut --> s_mark
  s_mark --> s_label
  s_label --> s_prove
  s_prove --> s_rate
  s_rate --> s_settle
  s_settle --> s_rank
  s_rank --> s_dream
  s_news --> s_asks
  s_help --> s_asks
  s_events --> s_asks
  s_asks --> s_vet
  s_beyond --> s_vet
  s_vet --> s_look
  s_dream --> s_plan
  s_plan --> s_test
  s_test --> s_second
  s_second --> s_keep
  s_second -->|one more try| s_plan
  s_keep --> s_look
  s_back --> s_look
  s_look --> s_list
  s_list --> s_pick
  s_pick --> s_kit
  s_kit --> s_write
  s_write --> s_proof
  s_proof --> s_send
  s_send --> s_learn
  s_learn --> s_list
  classDef code fill:#1e1e22,stroke:#8fb7ff,color:#fafafa
  classDef ai fill:#1e1e22,stroke:#ff7a72,color:#fafafa
  classDef second fill:#1e1e22,stroke:#e3b866,color:#fafafa
  classDef web fill:#1e1e22,stroke:#73f5e8,color:#fafafa
  classDef person fill:#1e1e22,stroke:#8fe0a9,color:#fafafa
```

## Find who gives

| Step | Who | What it does | The check on it |
|---|---|---|---|
| **Find new** | Person | Someone at RSF presses one button, at most once a month. It uses what RSF says it needs, its limits and what it can offer. |  |
| **Tax returns** | Public source | Reads public IRS returns of California grantmakers and keeps those already paying for youth, school or sport work nearby. |  |
| **Websites** | Public source | Opens each group's own pages. It follows what a site allows, reads one page a second, and never gets around a block. | A site that says no is left alone. |

## Read a page without guessing

| Step | Who | What it does | The check on it |
|---|---|---|---|
| **Cut into pieces** | Code | Drops menus and cookie notes, keeps headings and table cells, and cuts the page into short numbered pieces. |  |
| **Mark the values** | Code | Finds every amount, date and email address before any AI reads the page. |  |
| **Label facts** | AI | DeepSeek points at a piece and says what it means. It never types an amount or copies a quote. |  |
| **Check facts** | Code | Puts the real quote and values back in, then refuses any fact whose number, name or date is not in its quote. | On the same 80 pages, refused facts fell from 15.5% to 1.4% when code took over the parsing. |

## Judge the funder

| Step | Who | What it does | The check on it |
|---|---|---|---|
| **Rate the fit** | AI | Rates mission, place, gift size and warm connections. Each rating has to point at facts on file. | A rating with no fact behind it becomes Unknown. |
| **Settle rules** | AI | Suggests how each open rule could be met, by a date, a first step or a question for a person. One failed rule blocks a funder. | Code accepts an answer only with the right kind of proof, and works out the dates itself. |
| **Rank funders** | Code | Orders funders by fit, open rules, contacts and dates, with fixed weights anyone can read. |  |

## Start from Santa Cruz

| Step | Who | What it does | The check on it |
|---|---|---|---|
| **Local papers** | Public source | Reads ten months of stories from local newsrooms that allow it, and searches the web for more, looking for new places, programs and calls for partners. |  |
| **Free help** | Public source | Starts from what RSF needs, or a problem it typed in. Every way to solve it gets its own search, then the finds are set side by side and the easiest comes first. |  |
| **Local events** | Public source | Finds fundraisers on tax returns, then reads each event's own page for sponsors, dates and ways to join. |  |
| **Beyond grants** | Public source | Looks for more kinds of money: city and county grants, state and federal grants, paid program work, sponsors, fundraising deals with businesses, employee giving and national programs. A web search finds the page, then the owner's own page is read. | A search result is only a place to look. Nothing is kept from it. |
| **Who is asking?** | Code | DeepSeek pulls out what each page says, code checks the words are there and sorts each find by real demand: they are asking, anyone can join, it may open, or only a guess. | A new building alone is always a guess. |
| **Try to reject it** | Second AI | Kimi, a different and stronger model, marks each find from 0 to 2 on five questions and says what could sink it. |  |

## Test every idea

| Step | Who | What it does | The check on it |
|---|---|---|---|
| **Dream** | AI | Six raw ideas for each funder from six starting points, with no worry yet about cost or staff. |  |
| **Make it real** | AI | Turns the best raw ideas into plans a tiny staff could carry. |  |
| **Argue against it** | AI | Goes through every rule and condition and says met, unknown or no, pointing at facts. | Code turns “met” with no fact behind it into unknown. |
| **Second opinion** | Second AI | Kimi wrote none of it and tries to prove it wrong. Its advice goes back once for a better version. |  |
| **Keep or drop** | Code | Adds up hours and budgets from published prices, then scores what is left. The lower of the two marks counts. |  |

## Check it all once more

| Step | Who | What it does | The check on it |
|---|---|---|---|
| **Recheck old finds** | Public source | Takes what earlier searches found and this one missed, and opens each page again. A find comes back only if its page still says the same thing. | No AI here, so nothing new can be made up. |
| **One last look** | Code | Goes over everything once more. A gift size has to come from the same program, no rule about who can apply is left out, a closed offer is dropped, and an offer is named after whoever runs the page. | Finds from earlier searches go through it too. |
| **Start here** | Code | The best three in each lane: ask for money, get to know someone, get help, for the young people. Ordinary ideas stay out, and RSF's earlier ratings move the order a little. |  |

## Write to them

| Step | Who | What it does | The check on it |
|---|---|---|---|
| **Reggie picks** | Person | A person chooses. Nothing moves on without that. |  |
| **Lay out email** | Code | Gathers what is true about the reader and lays out the email. Who Reggie is and what RSF runs are already written. |  |
| **Fill the blanks** | AI | Writes only the opening, the idea and the question. Each blank sees only its own facts. |  |
| **Proofread** | Code | Rejects any name, number, date or money amount it was not given. A second reading looks for anything unsupported. |  |
| **Reggie sends** | Person | The app never sends anything. A person reads it, changes it and sends it. |  |
| **What happened** | Person | Staff log replies, meetings and results, and say which ideas were useful. |  |
