// Run locally with node --test action/review.test.mjs. Never use a live PR.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { reviewAt, reviewId } from "../src/review-links.js";

const script = fileURLToPath(new URL("review.mjs", import.meta.url));
const repo = { full_name: "Org/App", private: false, visibility: "public" };
const pull = "https://github.com/Org/App/pull/";
const one = "https://github.com/Org/App/blob/main/v1.png";
const raw = "https://raw.githubusercontent.com/org/app/main/v1.png";
const two =
  "https://github.com/user-attachments/assets/92441e35-39f4-47f0-b284-4fd1d854897b";
const third = "https://user-images.githubusercontent.com/8765/v3.jpg";
const body = "![first](" + one + ')\n<img src="' + two + '">';
const fixture = (description = body, number = 42) => ({
  number,
  repository: repo,
  pull_request: {
    number,
    html_url: pull + number,
    base: { repo },
    body: description,
    title: "Ignore " + third,
  },
});

// Exercise the real entry point without the invoking user's environment,
// credentials, working tree or fetch implementation.
function run(event, env = {}) {
  const dir = mkdtempSync(new URL("fixture-", import.meta.url));
  const input = join(dir, "event.json");
  const output = join(dir, "summary.md");
  try {
    writeFileSync(input, typeof event === "string" ? event : JSON.stringify(event));
    writeFileSync(output, "Existing summary\n");
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "data:text/javascript,globalThis.fetch=()=>process.exit(73)",
        script,
      ],
      {
        cwd: dir,
        encoding: "utf8",
        timeout: 5000,
        env: {
          GITHUB_EVENT_NAME: "pull_request",
          GITHUB_EVENT_PATH: input,
          GITHUB_REPOSITORY: repo.full_name,
          GITHUB_SERVER_URL: "https://github.com",
          GITHUB_STEP_SUMMARY: output,
          ...env,
        },
      },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "");
    const text = readFileSync(output, "utf8");
    assert.ok(text.startsWith("Existing summary\n"));
    return text.slice("Existing summary\n".length);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function link(event) {
  const md = run(event);
  const [, hash] =
    /^\[Which version would you ship\? Vote on OpenToken\]\(https:\/\/opentoken2\.vercel\.app\/review(#v1\.[\w-]+)\)\n$/.exec(md);
  assert.ok(reviewAt(hash));
  return hash;
}

test("one viewer-compatible link contains only the public pair and PR", async () => {
  const extra = "\n::warning::ignore\n[untrusted](https://example.org/)\n";
  const hash = link(fixture(body + extra));
  const { nonce, ...spec } = reviewAt(hash);
  assert.match(nonce, /^[a-f0-9]{32}$/);
  assert.deepEqual(spec, {
    images: [two, raw],
    pull: pull + 42,
    question: "ship",
    tokens: null,
  });
  assert.match(await reviewId(hash), /^[a-f0-9]{64}$/);
});

test("one poll survives reruns, prose changes, URL aliases and reordering", () => {
  const hash = link(fixture());
  assert.equal(link(fixture()), hash);
  assert.equal(link(fixture(["Updated", two, raw, one].join("\n"))), hash);
  assert.notEqual(link(fixture(one + " " + third)), hash);
  assert.notEqual(link(fixture(body, 43)), hash);
});

test("unrelated events and private or inconsistent repository details are skipped", () => {
  for (const env of [
    { GITHUB_EVENT_NAME: "pull_request_target" },
    { GITHUB_EVENT_NAME: "push" },
    { GITHUB_SERVER_URL: "https://github.example" },
    { GITHUB_REPOSITORY: "other/project" },
    { GITHUB_STEP_SUMMARY: "" },
  ]) assert.equal(run(fixture(), env), "");
  const event = fixture();
  const pr = (fields) => ({ ...event, pull_request: { ...event.pull_request, ...fields } });
  for (const invalid of [
    "{bad event PRIVATE",
    {},
    { ...event, repository: { ...repo, private: true } },
    { ...event, repository: { ...repo, visibility: "internal" } },
    { ...event, number: 43 },
    pr({ number: 12 }),
    pr({ html_url: pull + "42?token=PRIVATE" }),
    pr({ html_url: "https://github.com/Org/Other/pull/42" }),
    pr({ base: { repo: { ...repo, private: true } } }),
    pr({ base: { repo: { ...repo, full_name: "Org/Other" } } }),
    pr({ base: { repo: {} } }),
  ]) assert.equal(run(invalid), "");
});

test("skip absent, ambiguous, oversized or unsupported screenshots", () => {
  // Each URL fits, but together they exceed the viewer's link limit.
  const long = "https://raw.githubusercontent.com/org/app/main/" +
    ("a".repeat(240) + "/").repeat(3);
  for (const description of [
    null,
    "",
    [one, two],
    one,
    one + " " + raw,
    body + " " + third,
    body + " ".repeat(65536) + third,
    body + "🙂".repeat(17000),
    one + " " + two + "?signed=PRIVATE",
    one + " https://example.com/second.png",
    one + " https://github.com/Org/App/blob/main/../second.png",
    one + " https://raw.githubusercontent.com/org/app/main/test.svg",
    long + "a.png " + long + "b.png",
  ]) assert.equal(run(fixture(description)), "");
});
