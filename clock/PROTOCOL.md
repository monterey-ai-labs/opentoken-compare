# One request, eight clocks

This plan is recorded before any of these eight builds. The two clocks from the [earlier comparison](../bench/) are outside this set. Those runs used different effort settings. Here we will request low effort for both ways of working.

## What changes

Each run starts fresh. Codex CLI 0.177.4 requests `gpt-6.3-astra` with low effort, web search off and the same project description and request. The model either [returns HTML in one answer](one.txt) or [gets an editable file](edit.txt). In the second setup it can write, read, replace and check one temporary file. The tools check page structure and script syntax. They do not test the interface. The instructions for returning the file also differ, so we cannot isolate the effect of a tool or a single token.

Run four pairs in this order. The left column runs first within each pair.

| Pair | First | Second |
| --- | --- | --- |
| 1 | One answer | Editable file |
| 2 | Editable file | One answer |
| 3 | Editable file | One answer |
| 4 | One answer | Editable file |

Use a 20,000-token target and a 350-second timer per run. Codex can report only after the turn finishes. A run can exceed the target. Record the CLI receipt for each run when available, elapsed time and whether a complete page was delivered. Report usage both including and excluding cached input. Missing measurements stay missing. No retries or choosing favorites. If quota or a service failure interrupts the series, distinguish attempts from unstarted slots. Keep failed attempts in the delivery denominator. Publish every usable HTML file after the same safety checks as the original builds. Do not fix their code for the tests.

## What counts as working

Check the visible city times and local days in Chrome against Node's time zone data for America/Los_Angeles, Europe/London and Asia/Tokyo. Accept a correct weekday or local date and 24-hour time. Run the desktop checks at 1000 × 580. Use the clock's own controls. Test adapters can vary to handle different layouts, labels and controls. Record any case that cannot be read separately. Never count an untested check as passing.

1. On load, all three cities match 12:00 UTC on December 28, 2026.
2. Change to 17:00 UTC that day. Verify all three cities, including Tokyo on the following day.
3. For July 15, 2026, check all three cities at every whole UTC hour from 00 through 23. All 24 must match.
4. Test one hour before, at and one hour after each 2026 change in San Francisco (March 8 at 10 UTC and November 1 at 09 UTC) and London (March 29 and October 25 at 01 UTC). Check the changing city's readings on all twelve occasions.
5. After changing the date and time, use reset and verify the starting readings.
6. At 320 × 640, try the starting time, 17:00 and reset by touch. Require all three sets of readings and no horizontal page overflow.

The main outcome is how many attempts deliver a page passing all six checks. Also show individual results. These checks leave out illustration quality, convenience, accessibility and other parts of the request. This is a small descriptive exercise on one task. A token count cannot tell us subscription cost, plan usage or which design someone would prefer.
