# Benchmark: finding funders without the workbook

Run on 22 December 2026 with `npm run research`, starting only from RSF's public website. The workbook was opened after the run ended, to compare. The name-by-name comparison is private and is not in this repository.

| | Result |
|---|---|
| Looked at | 18,058 California grantmakers, 15,444 tax returns, 459 web pages |
| Gives in Santa Cruz or Monterey County | 616 |
| Investigated and judged | 66 |
| Workbook names it also found | 9 of 17 (7 of 8 foundations, 2 of 8 companies, 0 of 1 events) |
| Workbook top five | 4 of 5 found, 2 of them in its own top five |
| Not in the workbook | 14 of its top 20 |
| Time | 550 seconds, with tax returns already downloaded |
| AI use | 713 calls, 1.31 million tokens in, 0.37 million out (DeepSeek V4.1 Flash) |
| Human help during the run | None |
| Why it stopped | It reached its AI limit |

## Accuracy

- The AI proposed 2,547 facts from web pages. 2,064 were kept. The rest failed the evidence rules or were duplicates.
- 32 kept facts were picked at random and read by Claude against their quotes. 28 were fully backed. Three added a detail from elsewhere on the page. One was true on its page but out of date: a former chief executive.
- A second AI reading flagged 49 sentences in draft files as not matching their evidence. They were cut or rewritten.
- Nobody at RSF or at a funder has confirmed any of this.

## Read this result with care

- This was the third full run. The first two, and a partial trial, showed faults that were fixed with general rules. Some of those faults were noticed because of what the workbook had and the run did not, so this is not a blind test.
- The ask size rule was corrected once more after this run.
- Large companies are the weak spot. No free source lists them, so the app depends on the AI suggesting where to look, and that varies from run to run.
- A foundation that puts its grant list in an attachment ranks too low, because the attachment cannot be read.
