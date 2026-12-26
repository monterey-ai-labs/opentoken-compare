# OpenToken Offline

[Download five browser tools in one ZIP](https://raw.githubusercontent.com/monterey-ai-labs/opentoken-compare/main/offline/opentoken-offline.zip). Unzip it and open **OpenToken Compare.html** to play both Tiny Golf builds. Each file works on its own. You can disconnect before opening any files or choosing local data.

| OpenToken file | What you can do |
| --- | --- |
| [Compare](../demo.html) | Try three pairs of working apps. Reveal their token counts and compare your picks privately. |
| [Pair](../pair.html) | Put two screenshots or HTML prototypes in one test to send to a reviewer. The test includes both files. Only use HTML you trust. |
| [Usage](https://github.com/monterey-ai-labs/opentoken-usage/blob/e5e573105eb9d223e2bb6bfa6c8c0a1dc6e714e6/public/check.html) | Inspect a local Codex or Claude Code session or compare the two Tiny Golf runs. |
| [Year](https://github.com/monterey-ai-labs/opentoken-usage/blob/e5e573105eb9d223e2bb6bfa6c8c0a1dc6e714e6/public/year.html) | Turn a year of session logs into a skyline and save a picture. |
| [Dependencies](https://github.com/monterey-ai-labs/opentoken-stack/blob/f326dcfcc748cf4626a9b39f841249db6282cd17/public/stack.html) | Match a package list to a snapshot of public issues. Check the issue on GitHub before starting work. |

Offline choices stay out of the public vote. Opening an external link or sending someone a comparison is your choice. Review what you share, especially when packing private files. You can [play and vote online](https://opentoken2.vercel.app/compare) without signing in.

## Check the download

The SHA-256 of this ZIP is `b7107179ed71c79c9d9a1730c4d4f63a9e6d626edf1d4b4958156ae19da5cfca`.

To compare all five files with their original Git commits, clone this repository, [opentoken-usage](https://github.com/monterey-ai-labs/opentoken-usage) and [opentoken-stack](https://github.com/monterey-ai-labs/opentoken-stack) side by side with full history. From this repository, run `python3 offline/package.py`. It checks the contents and shared MIT license without opening the HTML in a browser. Add `--build` to rebuild the ZIP from those same commits. Compression can vary across systems.
