import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { codeReviewAt, codeReviewId } from "../../src/code-links.js";

const script = fileURLToPath(new URL("run.mjs", import.meta.url));
const repo = { full_name: "Org/App", private: false, visibility: "public" };
const pull = "https://github.com/Org/App/pull/";
const commit = "38921aab".repeat(5);
const blob = "https://github.com/org/app/blob/" + commit + "/sort.js";
const one = blob + "#L10-L28";
const raw =
  "https://raw.githubusercontent.com/Org/App/" + commit + "/sort.js#L10-L28";
const two = blob + "#L42-L58";
const third = blob + "#L60";
const body = "[Before](" + one + ")\n<" + two + ">";
const fixture = (description = body, number = 47) => ({
  number,
  repository: repo,
  pull_request: {
    number,
    html_url: pull + number,
    base: { repo },
    body: description,
    title: "PRIVATE " + third,
  },
});

function run(event, env = {}) {
  const dir = mkdtempSync(new URL("fixture-", import.meta.url));
  const input = join(dir, "event.json");
  const output = join(dir, "summary.md");
  try {
    writeFileSync(
      input,
      typeof event === "string" ? event : JSON.stringify(event),
    );
    writeFileSync(output, "Prior summary\n");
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
    assert.ok(text.startsWith("Prior summary\n"));
    return text.slice("Prior summary\n".length);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function link(event) {
  const md = run(event);
  const [, hash] =
    /^\[Compare both code excerpts on OpenToken\]\(https:\/\/opentoken2\.vercel\.app\/code(#v1\.[\w-]+)\)\n$/.exec(
      md,
    );
  assert.ok(codeReviewAt(hash));
  return hash;
}

test("Append one anonymous code poll, excluding the PR text and any unrelated links", async () => {
  const hash = link(
    fixture(body + "\nPRIVATE\n::warning::ignore\nhttps://example.com/\n"),
  );
  const { nonce, ...spec } = codeReviewAt(hash);
  assert.match(nonce, /^[a-f0-9]{32}$/);
  assert.deepEqual(spec, { files: [one, two], question: "ship", tokens: null });
  assert.match(await codeReviewId(hash), /^[a-f0-9]{64}$/);
});

test("Reruns and reordering keep a poll, while changes to the code or PR create a new one", () => {
  const hash = link(fixture());
  assert.equal(link(fixture()), hash);
  assert.equal(link(fixture(["Updated", two, raw, one].join("\n"))), hash);
  assert.notEqual(link(fixture(one + " " + third)), hash);
  assert.notEqual(link(fixture(body.replaceAll(commit, "a".repeat(40)))), hash);
  assert.notEqual(link(fixture(body, 48)), hash);
});

test("Skip private and inconsistent metadata, pull_request_target and unreadable events", () => {
  for (const env of [
    { GITHUB_EVENT_NAME: "pull_request_target" },
    { GITHUB_EVENT_NAME: "push" },
    { GITHUB_SERVER_URL: "https://github.example" },
    { GITHUB_REPOSITORY: "other/project" },
    { GITHUB_STEP_SUMMARY: "" },
    { GITHUB_EVENT_PATH: "" },
  ])
    assert.equal(run(fixture(), env), "");
  const event = fixture();
  const pr = (fields) => ({
    ...event,
    pull_request: { ...event.pull_request, ...fields },
  });
  for (const invalid of [
    "{invalid PRIVATE",
    {},
    null,
    { ...event, repository: { ...repo, private: true } },
    { ...event, repository: { ...repo, visibility: "internal" } },
    { ...event, number: 48 },
    pr({ number: 48 }),
    pr({ html_url: pull + "47?token=PRIVATE" }),
    pr({ html_url: "https://github.com/Org/Other/pull/47" }),
    pr({ base: { repo: { ...repo, private: true } } }),
    pr({ base: null }),
    pr({ body: null }),
  ])
    assert.equal(run(invalid), "");
});

test("Skip malformed, ambiguous, unpinned, private or oversized URL sets", () => {
  const long =
    "https://github.com/org/app/blob/" +
    commit +
    "/" +
    ("x".repeat(185) + "/").repeat(4);
  for (const description of [
    "",
    one,
    one + " " + raw,
    body + " " + third,
    body + " " + third + "?key=PRIVATE",
    body.replace(commit, "main"),
    body.replace("#L10-L28", "#L1-L81"),
    body.replace("https://", "https://PRIVATE@"),
    body + "\n" + "😄".repeat(16384),
    long + "a.js " + long + "b.js",
  ])
    assert.equal(run(fixture(description)), "");
});
