# Every shot in Tiny Golf

[Explore the shot maps](https://opentoken2.vercel.app/compare/shots) or download the [CSV](grid.csv). We played each selectable setting once in the two original games. Both starting shots missed.

| Game | Winning settings | Winning range | Starting shot |
| --- | ---: | --- | --- |
| [Gull Point](../runs/gull.html) | 27 of 611 (4.42%) | 42.2°–44.8° | 41.0° went high |
| [Breakwater Bay](../runs/bay.html) | 66 of 8,343 (0.79%) | 41°–43° at 57%–78% power | 46° at 72% bounced twice |

Each setting has equal weight here. Players see an aiming guide and can favor some settings over others. The games use different layouts and controls. These percentages describe the available settings. They can’t tell us which game people prefer, how often people score or what difference extra tokens made.

## Repeat the sweep

With Node 22 or newer and desktop Chrome, run these commands at the repository root. If you already installed Playwright Core for the other checks, skip the first command.

```sh
npm install --prefix "$PWD" --no-save --package-lock=false --ignore-scripts playwright-core@1.66.1
npm run shots
```

If needed, set `CHROME_PATH` to your Chrome executable. The [runner](run.mjs) checks both HTML files against their saved SHA-256 hashes before opening them. Use a trusted checkout. The games run in Chrome with the pages offline and requests blocked. There are no account, model or voting calls.

The runner uses the original buttons, Shift+arrow key events and power slider. It supplies animation timestamps at 60 frames per second without waiting in real time, then reads the message each game displays. We recorded these results with Chrome 159.0.8154.113. Other browsers or frame rates could differ.

By default the command compares every outcome with both files and fails on any difference. `npm test` checks the archived data without launching Chrome. To deliberately replace the two files after review, run `npm run shots -- --record`.

## Read the data

- [grid.csv](grid.csv) lists one row per shot. Power is blank for Gull Point because it has no power slider.
- [grid.json](grid.json) stores a letter for each outcome. Gull Point has one row from 12° to 73° in 0.1° steps. Breakwater Bay has one row per integer power from 20% to 100%, lowest first. Each row runs from −12° to 90° in 1° steps.
- W means in the cup, P hit the pier, H too high, L too low, B second bounce, S stopped short, F too fast and O off target. H and L include near misses where the game suggests nudging right or left respectively.
