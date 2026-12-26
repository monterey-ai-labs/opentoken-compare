# Let reviewers pick between two screenshots

Add [review.yml](review.yml) to `.github/workflows/review.yml` in a public GitHub repository. Include two different public GitHub screenshots in a pull request description. Open the **Compare screenshots** workflow run and follow the link in its summary. [Try a live example](https://opentoken2.vercel.app/review#clock) without installing the Action.

```yaml
name: Compare screenshots
on:
  pull_request:
    types: [opened, edited, reopened, synchronize]
permissions: {}
jobs:
  review:
    if: github.event.repository.private == false
    runs-on: ubuntu-latest
    steps:
      - uses: monterey-ai-labs/opentoken-compare@e25af14bca4362a372f98c1d7b17ecb684c5140b
```

Each reviewer sees the images in random order. After choosing a favorite or skipping the vote, they can check the totals and return to the pull request. Share the same link with anyone else who should weigh in.

- Use public GitHub image attachments or absolute GitHub URLs for PNG, JPG or WebP files. Pin repository images to a commit so they stay the same throughout the vote.
- Reruns, text edits and swapping the order keep the poll. Use a new image URL for a new poll. Totals reset every Monday at 00:00 UTC.
- The Action skips private repositories and descriptions with fewer or more than two distinct supported image URLs. It also skips missing event details, descriptions over 64 KiB and pairs too long for the viewer. The reviewer’s browser checks whether the images load.
- The link contains the public pull request and image URLs. Anyone with the link can vote. Use [the offline tool](https://opentoken2.vercel.app/pair) for private material.

[The Action](review.mjs) reads the event file and writes one link to the [job summary](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#adding-a-job-summary). It makes no network calls, checks out no code and posts no comments. The [sample workflow](review.yml) requests no repository permissions. The viewer loads images from GitHub when someone opens the link.

Run `node --test action/review.test.mjs` from the repository root to exercise the entry point with local event files.
