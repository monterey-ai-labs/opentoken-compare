# Which clock had tools?

[Play four rounds](https://opentoken2.vercel.app/compare/spot) or open any of the local HTML files below. The challenge shows two real outputs at a time in random order. Your guesses stay on the page. Sharing your score adds only the number you got right to the link.

We gave Codex the same clock request eight times. Both setups used low effort and requested gpt-6.3-astra. One returned HTML in an answer. The other could write, inspect and change a temporary file. Its checks covered syntax and page structure. Neither setup got a browser.

We published [the request, order and checks](https://github.com/monterey-ai-labs/opentoken-compare/blob/68cccb0/clock/PROTOCOL.md) before the first attempt. The [earlier two clocks](../bench/) are separate. This set uses the same effort setting for both setups.

| Setup | Passed all six | Tokens in four runs | Excluding cached input | Median time |
| --- | ---: | ---: | ---: | ---: |
| One answer | 4 of 4 | 74,483 | 47,347 | 185.8 s |
| Tools available | 4 of 4 | 301,199 | 49,733 | 118.4 s |

The 20,000-token target is checked when usage arrives. The CLI can finish a turn before reporting usage, so the target can be exceeded. Elapsed time includes waiting for the command. A receipt counts cached input alongside new input and output. It cannot tell you a price or how much of a subscription the run used.

| Order | Pair | File | Total | Cache reads | Without reads | Elapsed | Checks |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | [One answer](builds/clock-lagoon.html) | 18,590 | 6,784 | 11,806 | 187.6 s | 6/6 |
| 2 | 1 | [Tools available](builds/clock-lotus.html) | 69,199 | 55,839 | 13,360 | 135.7 s | 6/6 |
| 3 | 2 | [Tools available](builds/clock-canyon.html) | 77,316 | 64,712 | 12,604 | 118.8 s | 6/6 |
| 4 | 2 | [One answer](builds/clock-glacier.html) | 18,325 | 6,784 | 11,541 | 184.0 s | 6/6 |
| 5 | 3 | [Tools available](builds/clock-desert.html) | 88,434 | 76,577 | 11,857 | 111.8 s | 6/6 |
| 6 | 3 | [One answer](builds/clock-marsh.html) | 19,916 | 6,784 | 13,132 | 212.8 s | 6/6 |
| 7 | 4 | [One answer](builds/clock-forest.html) | 17,652 | 6,784 | 10,868 | 166.9 s | 6/6 |
| 8 | 4 | [Tools available](builds/clock-island.html) | 66,250 | 54,338 | 11,912 | 118.0 s | 6/6 |

The table shows every attempt. This is one small task with two different ways to return a file. Work on other tasks, server load and earlier cache activity can affect timing. This does not show how much adding a tool alone changes quality, speed or usage.

## Check the original files

Use Node 22 or later and desktop Chrome. From a clean checkout, run

```sh
npm install --prefix "$PWD" --no-save --package-lock=false --ignore-scripts playwright-core@1.66.1
node --test clock/score.test.mjs
node clock/run.mjs
```

The checker verifies the file hashes before opening the clocks in offline browser contexts. It operates each file’s own controls and compares the visible local times and days to Node’s time zone data. It never starts a coding app. Set `CHROME_PATH` if your Chrome executable is in a different location.

The [checks](score.mjs) use different selectors where files have different layouts. They cover initial readings, Tokyo crossing midnight, 24 summer hours, the four US and UK time changes, reset and touch at 320 pixels. A missing reading cannot pass. These checks say little about visual quality or accessibility.

Inspect [raw counts from the CLI](receipts.json), [individual observations](observations.json), [file hashes and scores](summary.json), [one-answer instructions](one.txt) or [editable-file instructions](edit.txt). The files are exactly the pages that passed through the same OpenToken HTML checks used for the first six builds. No repairs were made to run these tests.
