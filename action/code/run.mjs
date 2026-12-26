import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { codeAt, makeCodeReview } from "../../src/code-links.js";
import { pullAt } from "../../src/review-links.js";

const {
  GITHUB_EVENT_NAME,
  GITHUB_EVENT_PATH,
  GITHUB_REPOSITORY,
  GITHUB_SERVER_URL,
  GITHUB_STEP_SUMMARY,
} = process.env;

function publicRepo(repo) {
  return (
    repo?.private === false &&
    (repo.visibility === undefined || repo.visibility === "public") &&
    repo.full_name === GITHUB_REPOSITORY
  );
}

// Accept bare links, Markdown destinations, and angle-bracket links. Skip
// the pair if another GitHub file URL is ambiguous or the file is unpinned.
function excerpts(body) {
  const urls = new Set();
  for (const [url] of body.matchAll(/https:\/\/[^\s<>()"`']+/g)) {
    if (
      !/^https:\/\/(?:raw\.githubusercontent\.com\/|github\.com\/[^/]+\/[^/]+\/blob\/)/.test(
        url,
      )
    )
      continue;
    const link = codeAt(url);
    if (!link) return null;
    urls.add(link.url);
    if (urls.size > 2) return null;
  }
  return urls.size === 2 ? [...urls].sort() : null;
}

function summary() {
  if (
    GITHUB_EVENT_NAME !== "pull_request" ||
    GITHUB_SERVER_URL !== "https://github.com" ||
    !GITHUB_EVENT_PATH ||
    !GITHUB_STEP_SUMMARY
  )
    return;

  let event;
  try {
    event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));
  } catch {
    // JSON parse errors may include the event body. Keep it out of logs.
    return;
  }
  const pr = event?.pull_request;
  const pull = pullAt(pr?.html_url);
  if (
    !pull ||
    pull.repo !== GITHUB_REPOSITORY ||
    pull.number !== event.number ||
    pull.number !== pr.number ||
    !publicRepo(event.repository) ||
    !publicRepo(pr.base?.repo) ||
    typeof pr.body !== "string" ||
    Buffer.byteLength(pr.body) > 65536
  )
    return;

  const files = excerpts(pr.body);
  if (!files) return;
  // A retry, prose edit, raw URL alias or reversed pair keeps one poll.
  // A different commit, line range or PR gets a separate one.
  const nonce = createHash("sha256")
    .update(JSON.stringify(["opentoken-code-action-v1", pull.url, files]))
    .digest("hex")
    .slice(0, 32);
  const hash = makeCodeReview({ files, question: "ship", tokens: null, nonce });
  if (!hash) return;
  appendFileSync(
    GITHUB_STEP_SUMMARY,
    "[Compare both code excerpts on OpenToken](https://opentoken2.vercel.app/code" +
      hash +
      ")\n",
  );
}

summary();
