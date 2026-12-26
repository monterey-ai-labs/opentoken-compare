import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { imagesFrom, makeReview, pullAt } from "../src/review-links.js";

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

function summary() {
  if (
    GITHUB_EVENT_NAME !== "pull_request" ||
    GITHUB_SERVER_URL !== "https://github.com" ||
    !GITHUB_EVENT_PATH ||
    !GITHUB_STEP_SUMMARY
  ) {
    return;
  }

  let event;
  try {
    event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));
  } catch {
    // A JSON parse error can expose part of the event in the workflow log.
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
  ) {
    return;
  }

  const images = imagesFrom(pr.body);
  if (images.length !== 2) return;

  // Keep one poll across prose edits, reruns and reordering. The public
  // URLs identify the poll. Use a new screenshot URL when replacing pixels.
  images.sort();
  const nonce = createHash("sha256")
    .update(JSON.stringify(["opentoken-action-v1", pull.url, images]))
    .digest("hex")
    .slice(0, 32);
  const hash = makeReview({
    images,
    pull: pull.url,
    question: "ship",
    tokens: null,
    nonce,
  });
  if (!hash) return;
  appendFileSync(
    GITHUB_STEP_SUMMARY,
    "[Which version would you ship? Vote on OpenToken](https://opentoken2.vercel.app/review" +
      hash + ")\n",
  );
}

summary();
