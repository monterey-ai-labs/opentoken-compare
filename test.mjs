import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { stats, bundle, parse, examples } from "./compare.mjs";
import { fileURLToPath } from "node:url";
const run = (...args) =>
  spawnSync(
    process.execPath,
    [fileURLToPath(new URL("compare.mjs", import.meta.url)), ...args],
    { encoding: "utf8" },
  );
test("The offline demo and all totals are reproducible from the six archived files", () => {
  const rows = stats();
  assert.deepEqual(
    rows.map((r) => [r.one, r.edits, r.gap, r.cached, r.percentCached]),
    [
      [21650, 98155, 76505, 75340, 98.5],
      [18554, 105743, 87189, 83879, 96.2],
      [15212, 109636, 94424, 88036, 93.2],
    ],
  );
  for (const row of rows)
    assert.equal(
      row.oneExcludingCached + row.gap - row.cached,
      row.editsExcludingCached,
    );
  assert.deepEqual(JSON.parse(run("--stats").stdout), rows);
  assert.equal(
    bundle(examples()),
    readFileSync(new URL("demo.html", import.meta.url), "utf8"),
  );
});
test("Two files build one page with no filename, absolute paths or made-up counts", () => {
  const folder = mkdtempSync(join(tmpdir(), "pair-"));
  try {
    const a = join(folder, "first-private.html"),
      b = join(folder, "second-private.html"),
      out = join(folder, "review.html");
    const marker = '</script> @@DATA@@ <img title="one"> & \u2601';
    const one = "<!doctype html><html><p>one</p></html>";
    const two = "<!doctype html><html><script>window.x=1</script></html>";
    writeFileSync(a, one);
    writeFileSync(b, two);
    const args = [
      a,
      b,
      "--out",
      out,
      "--task",
      marker,
      "--names",
      "Short",
      "Updated",
    ];
    assert.equal(run(...args).status, 0);
    const html = readFileSync(out, "utf8");
    for (const word of [
      marker,
      folder,
      "first-private.html",
      "second-private.html",
      "<script>window.x",
    ])
      assert.ok(!html.includes(word));
    assert.equal((html.match(/<\/script>/g) || []).length, 2);
    const [task] = JSON.parse(
      html.match(/id="payload">([\s\S]*?)<\/script>/)[1],
    );
    assert.equal(task.task, marker);
    assert.deepEqual(task.versions, [
      { label: "Short", html: one },
      { label: "Updated", html: two },
    ]);
    assert.equal(run(...args).status, 1);
    assert.equal(readFileSync(out, "utf8"), html);
    assert.equal(run(a, b, "--out", a).status, 1);
    assert.equal(readFileSync(a, "utf8"), one);
    assert.deepEqual(
      parse([...args, "--tokens", "110", "140"]).data[0].versions.map(
        (v) => v.total,
      ),
      [110, 140],
    );
    for (const more of [
      ["--tokens", "10.5", "123"],
      ["--tokens", "2"],
      ["--names", "A"],
      ["--task", "a", "--task", "b"],
      ["--out", "file.txt"],
      ["--unknown"],
    ])
      assert.throws(() => parse([a, b, ...more]));
    writeFileSync(a, "<h1>Fragment</h1>");
    assert.throws(() => parse([a, b]));
    writeFileSync(a, "x".repeat(512 * 1024 + 1));
    assert.throws(() => parse([a, b]));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
