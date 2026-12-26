# Did the six builds work?

Each setup passed 20 checks across three projects in Chrome on December 26, 2026. [Compare the results and token counts](https://opentoken2.vercel.app/compare#checks). The [recorded observations](observed.json) include the exact steps, file hashes, browser version and both outcomes.

## Repeat the checks

From the root of a clean checkout with Node 20.10 or newer and desktop Chrome installed, run

```sh
npm install --prefix "$PWD" --no-save --package-lock=false --ignore-scripts playwright-core@1.66.1
node bench/run.mjs --verify
```

Set `CHROME_PATH` to your Chrome executable if needed. The runner checks the HTML files against the saved SHA-256 hashes before opening them. Use a trusted checkout. Chrome executes the code in the files. No account, server or model call is required.

- Use `node bench/run.mjs time` for one project. The other names are `golf` and `sort`.
- Use `node bench/run.mjs --json` for a fresh record on stdout.
- Verification compares the IDs and the pass, miss or unscored status of each check. It allows differences in the exact text of the observations, date and Chrome version.
- The maintainer option `--record` skips the initial hash check and replaces the archive. Only use it to deliberately record a new set of results after inspecting all six files.

## What we checked

- [Tiny Golf](golf.mjs) has seven checks including a blocked shot, keyboard and touch controls, recovery and a successful bank.
- [World clock](time.mjs) has seven checks including all 24 hours of a summer day and four daylight saving changes using the browser's time zone data. A separate observation covers Next at 23:00. The request left midnight navigation open, so we scored neither behavior.
- [Sorting race](sort.mjs) has six checks including the comparison counts for reverse and shuffled inputs, pause, step, reset and touch controls.

We wrote the checks after seeing the builds. These are spot checks for specific behaviors. They do not measure overall quality, speed, user preference or the value of a token. One run per configuration and task cannot isolate the effect of tools or extra tokens. Repeating a check on the same HTML tests repeatability without collecting a new model sample.
