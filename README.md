# OpenToken Compare

Which game would you keep? We gave Codex the same request twice. One build used **21,650 tokens** and the other used **98,155**. [Take a shot in each game](https://opentoken2.vercel.app/compare) and pick one to see which used more. No sign-in.

<a href="https://opentoken2.vercel.app/compare">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="screens/tiny-golf.jpg">
    <img src="screens/tiny-golf.gif" alt="Play the two versions of Tiny Golf. A recorded shot bounces off the wall and goes in on each course." width="920">
  </picture>
</a>

The totals include cached input. Excluding those reads, the difference between the games falls from 4.5× to 1.08×. [Inspect the runs](https://opentoken2.vercel.app/compare/checks) or [try to beat one with fewer tokens](https://opentoken2.vercel.app/compare/enter).

## Review your work

[Pick the code you’d rather maintain](https://opentoken2.vercel.app/code) or [ask your team about two versions of a function](https://opentoken2.vercel.app/code#new).

[Share a voting link for two public GitHub screenshots](https://opentoken2.vercel.app/review) or [try both world clocks](https://opentoken2.vercel.app/review#clock). GitHub hosts the images. OpenToken counts the votes.

For private files, put two screenshots or two HTML prototypes in one file. Each reviewer sees the versions in random order and can send back a pick and a short note. It works offline. No packages, accounts or model calls.

[Make a comparison in your browser](https://opentoken2.vercel.app/pair) · [Play the public comparisons](https://opentoken2.vercel.app/compare) · [Download five offline tools](https://raw.githubusercontent.com/monterey-ai-labs/opentoken-compare/main/offline/opentoken-offline.zip) · [Check the files](offline) · [Inspect the six runs](runs)

## What changed across six runs?

Across Tiny Golf, the world clock and the sorting race, cached input accounted for **95.8% of the extra tokens** in the runs with edits. The ratio fell from 5.66× to 1.31× when we excluded cache reads. Both sets of builds passed the same 20 checks, written after the runs. This small sample used different tools and settings and tells us little about prices or other projects.

[See each check and the token receipts](https://opentoken2.vercel.app/compare/checks) · [Run the checks locally](bench)

[Explore all 8,954 Tiny Golf shots](https://opentoken2.vercel.app/compare/shots) · [Repeat the sweep in Chrome or download the data](shots/)

## Can you spot which clock had tools?

[Play four blind rounds](https://opentoken2.vercel.app/compare/spot). We repeated the clock request eight times with the same model and effort setting. Each pair has one single answer and one run with access to an editable file. Guess which is which, challenge a friend with your score or [inspect all eight runs](clock/) and repeat the browser checks.

## Try a pair

Unzip the download and open **OpenToken Compare.html**. In a source checkout, open **demo.html**. Take a shot, convert 17:00 UTC to Tokyo time, or compare two sorting algorithms. You can reveal the answers without choosing. A reload starts over. The offline viewer keeps choices in the tab. The public version lets you vote and [change a game](https://opentoken2.vercel.app/room/tiny-golf/build/starter-bank-gull?edit=1).

[Start a group test](https://opentoken2.vercel.app/compare#group) to compare picks with friends. Each person chooses whether to include their votes. [See this week’s results](https://opentoken2.vercel.app/compare#results) for public totals, first-shot outcomes and CSV downloads.

[Build a Tiny Golf change from your terminal](https://github.com/monterey-ai-labs/opentoken-run). You approve one public run on your own Codex or Claude plan and get a link to compare the result against its starter.

## Compare two code snippets

[Compare all six picks](https://opentoken2.vercel.app/code#picks). Try three apps, then choose between two versions of the code behind each one. Your browser shows how often you picked the same version both ways. Choose **Show public votes** to download weekly vote totals and token counts as a CSV. Each poll can have different voters.

[Try the sorting race](https://opentoken2.vercel.app/compare/sort) and [review the selection sort code](https://opentoken2.vercel.app/code#sort). The pages shuffle the choices independently. If you pick a winner in both, this browser tells you whether your choices match. [Golf](https://opentoken2.vercel.app/code#golf) and [world clock](https://opentoken2.vercel.app/code#time) use the same six public files and receipts as the playable demos. Counts cover each complete run, including cache reads.

[Compare a pull request](https://opentoken2.vercel.app/code#pr) or [try the Tiny Golf change](https://opentoken2.vercel.app/code#pr=monterey-ai-labs/tiny-golf/3). Select **Find changes**, then **Choose a change** to pick a section of code with both additions and removals. **Make voting link** pins the original and proposed versions so later edits won’t change the review. You decide where to share the link. The picker shows up to 30 replacements from the first 30 files, with up to 80 lines per side including context.

**Make a review** in [your browser](https://opentoken2.vercel.app/code#new). Select up to 80 lines from each of two public GitHub files. The page pins main and master to their current commits. For other branches, [press Y on the GitHub file page](https://docs.github.com/en/repositories/working-with-files/using-files/getting-permanent-links-to-files) before copying the URL. Your browser reads each file directly from GitHub and displays it as text. Files must be valid UTF-8 and at most 512 KiB.

**From the terminal**, use Node 20 or newer. The following command prints a new Markdown voting link for the two original sorting excerpts. It works offline and never reads either file.

```sh
runs=https://github.com/monterey-ai-labs/opentoken-compare/blob/6d4b7df66819dcade4677854b4633b7283105a4b/runs
node code.mjs "$runs/sort-one.html#L223-L246" "$runs/sort-edit.html#L105-L123" --question clear --tokens 15212 109636
```

Use `--question ship`, `clear` or `test` and add `--url` for a plain link. Token counts are optional. Include them in file order only if both totals can be shared. Anyone with the link can inspect the URLs and counts. Give everyone the same link to collect votes together. Rerunning the command starts a separate review. Votes reset each Monday at 00:00 UTC.

**In a public pull request**, copy [the optional workflow](action/code.yml) to `.github/workflows/code.yml` and put exactly two public, commit-pinned GitHub file links in the description. The [Action](action/code/run.mjs) writes one link to the workflow summary. Reordering the same links keeps the poll. The Action reads the event locally, requests no repository permissions and never checks out, runs or posts the pull request code.

## Share a blind screenshot review

[Use the OpenToken skill](https://github.com/monterey-ai-labs/opentoken-skill#ask-for-feedback-from-your-editor) to make a review in Codex or Claude Code. Give it two public GitHub image URLs and ask “Which design is clearer? Give me an OpenToken review link.” Reuse that link to keep the votes together.

[Use the GitHub Action](action/) to add a voting link to your workflow summary when a public pull request includes two screenshots. Reruns keep the same poll. The Action never posts a comment or checks out code.

Use Node 20 or later. With two public GitHub image URLs, the command works offline. This example prints one Markdown link for the two clock designs in this repository.

```sh
screens=https://raw.githubusercontent.com/monterey-ai-labs/opentoken-compare/86a3e7c36e6fa14115ec59037602c58dbc963963/screens
node review.mjs "$screens/time-one.png" "$screens/time-edit.png" --question read --tokens 18554 105743
```

To use a public pull request, replace the example URL below. The command reads its description directly from GitHub without signing in. It needs exactly two distinct public screenshot URLs in the description. To choose from more, [select a pair in your browser](https://opentoken2.vercel.app/review).

```sh
node review.mjs https://github.com/OWNER/REPO/pull/123 --url
```

- `--url` prints just the address. The command never posts or votes.
- `--question` accepts `ship` (default), `clear` or `read` for what to ship, which is clearer or which is easier to read.
- `--tokens` takes two counts in image order. Only include them if you know both totals. Reviewers see them as unverified.

Anyone with the link can read the image URLs, pull request URL and any counts. The review loads the images from GitHub. Each command makes a new poll, so share the same link with all reviewers. Vote totals reset Mondays at 00:00 UTC.

Use the browser to [select two GitHub screenshots](https://opentoken2.vercel.app/review) without installing anything. [Try a live review](https://opentoken2.vercel.app/review#clock) of the two clocks first. To run the offline command tests, use `node --test review.test.mjs`.

## Make a private test without installing anything

Open **pair.html** from the download. You can disconnect before choosing any files. To try it with a real project, select **Use Tiny Golf example** and then **Preview**.

1. Choose two PNG, JPG or WebP screenshots, up to 6 MiB and 9 million pixels each, or two self-contained HTML prototypes up to 512 KiB each.
2. Give each version a label. Add a task such as “Find the return policy.” Token counts are optional.
3. Download the test and open it yourself before sending it to a reviewer. It contains both versions, labels and any supplied counts. The labels are hidden in the interface until reveal, but anyone with the file can inspect them.
4. Ask reviewers to pick a version, call a tie, choose neither, or skip. They can copy their answer and a short note to send back. No server collects their responses.

The tool re-encodes screenshots as PNGs without the originals’ file metadata. The result can be larger. Remove personal details visible in either image. Only run HTML from people you trust. A test made from HTML includes all of the code.

To rebuild the browser tool from this checkout, run `node pair/build.mjs`. Test the file reader with `node --test pair/files.test.mjs`.

## Make an HTML test from a terminal

Use Node 20 or later with two trusted, self-contained HTML files, each up to 512 KiB.

```sh
node compare.mjs before.html after.html --task "Try undo and reset" --names "Original" "Update"
```

Open **comparison.html** and pass that file to a reviewer. Use `--out another.html` to choose a different destination. Add `--tokens 12000 16000` only if you know the counts for the first and second files. The viewer labels those numbers as supplied by you.

The output includes **all the code in both files**. Check both for personal information before sharing. Use inline styles, scripts and graphics. The viewer runs the pages in separate browser sandboxes, but you should still only open files you trust. A curious reader can inspect the source to see the labels.

## Where did the extra tokens go?

Each task used the same request, Codex model and 20,000-token target twice. One run returned a single answer at low effort. The second could read, check and edit a temporary file. The tool settings and output instructions differed. There is just one run per setup for each task.

| Task | One answer | With edits | Extra tokens | Extra cached input | Share of gap |
|---|---:|---:|---:|---:|---:|
| [Tiny Golf](https://opentoken2.vercel.app/compare#golf) | 21,650 | 98,155 | 76,505 | 75,340 | 98.5% |
| [World clock](https://opentoken2.vercel.app/compare/clock) | 18,554 | 105,743 | 87,189 | 83,879 | 96.2% |
| [Sorting race](https://opentoken2.vercel.app/compare/sort) | 15,212 | 109,636 | 94,424 | 88,036 | 93.2% |

For golf, excluding cached input brings the two totals to **14,866 and 16,031**. The gap in total tokens alone tells you little about price. This small sample also cannot tell you which approach usually wins.

Each [run](runs) has the saved HTML, a JSON record with the workspace-reported usage, and a text file showing the request assembled by the runner. The text is reconstructed from the same input and prompt template. The records contain no provider logs or account credentials.

- `receipt.total` adds new input, cached input (`read`) and output. The table divides the difference in cached input by the difference in total tokens.
- The runner asks to stop at a usage update. A final count can arrive after the target has been exceeded.
- The golf runs used an earlier runner. Its `once` field meant a single job in both cases. The `bay` file used edits and `gull` used a single answer. See [both requests](runs).
- The code below reproduces the table calculations and view from the saved files. It does not spend anyone’s tokens or generate new model outputs.

```sh
node compare.mjs --stats
node --test test.mjs
node compare.mjs --demo --out my-demo.html
```

## Contribute

[Judge a new game blind](https://opentoken2.vercel.app/compare/open), [see what players asked for](https://opentoken2.vercel.app/compare#requests) or [try the original request yourself](https://opentoken2.vercel.app/compare/enter). You can submit an offline HTML file or [build one in a terminal](https://github.com/monterey-ai-labs/opentoken-run) using your own coding plan.

Pick a concrete behavior you can check in both versions, like a missed shot that survives a retry or a clock that handles a daylight-saving change. Include the steps and what you saw in a bug report. For viewer fixes, run the tests and try both a narrow and wide screen. Keep the original files in `runs/` unchanged. Regenerate `demo.html` from reviewed source when editing the viewer.

[Use your coding plan to work on a project](https://opentoken2.vercel.app/start) · [MIT license](LICENSE)
