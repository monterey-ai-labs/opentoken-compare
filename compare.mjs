// No dependencies, network, logins, account files or model calls.
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const text = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const groups = [
  ["Tiny Golf", "Bounce off one wall to sink a putt.", "gull", "bay"],
  [
    "World clock",
    "Set 17:00 UTC. What day is it in Tokyo?",
    "time-one",
    "time-edit",
  ],
  [
    "Sorting race",
    "Race the two sorts. Try stepping through one move.",
    "sort-one",
    "sort-edit",
  ],
];
function run(name, label) {
  const {
    brief,
    input,
    model,
    budget,
    receipt: r,
    duration,
  } = JSON.parse(text("runs/" + name + ".json"));
  assert.ok(
    r.final && r.write === 0 && r.total === r.input + r.read + r.output,
  );
  for (const n of [r.input, r.read, r.output, duration, budget])
    assert.ok(Number.isSafeInteger(n) && n > 0);
  const html = text("runs/" + name + ".html");
  const prompt = text("runs/" + name + ".txt");
  assert.equal(input.direction, brief);
  assert.ok(prompt.endsWith(JSON.stringify(input)));
  assert.ok(/^<!doctype html>/i.test(html));
  return { label, html, model, brief, budget, r, duration };
}
export function examples() {
  return groups.map(([name, task, first, second]) => {
    const one = run(first, "One answer");
    const edit = run(second, "With edits");
    for (const attr of ["brief", "budget", "model"])
      assert.equal(one[attr], edit[attr]);
    return { name, task, versions: [one, edit] };
  });
}
export function stats() {
  return examples().map(({ name, versions: [a, b] }) => {
    const gap = b.r.total - a.r.total;
    const cached = b.r.read - a.r.read;
    return {
      name,
      one: a.r.total,
      edits: b.r.total,
      ratio: +(b.r.total / a.r.total).toFixed(2),
      gap,
      cached,
      percentCached: +((100 * cached) / gap).toFixed(1),
      oneExcludingCached: a.r.input + a.r.output,
      editsExcludingCached: b.r.input + b.r.output,
    };
  });
}

function file(path) {
  if (!/\.html?$/i.test(path)) throw Error("Use two .html files.");
  const info = statSync(path);
  if (!info.isFile() || info.size > 512 * 1024)
    throw Error("Use a regular HTML file up to 512 KiB.");
  const html = readFileSync(path, "utf8");
  if (!/^\s*<!doctype html\s*>/i.test(html) || !/<\/html\s*>\s*$/i.test(html))
    throw Error(
      "Provide a complete document from <!doctype html> through </html>.",
    );
  return html;
}

const guide = `node compare.mjs before.html after.html [options]
  --names "Original" "Update"     Labels to reveal after choosing
  --tokens 21500 38700           Optional totals supplied by you
  --task "Try the reset button"  Task to show before choosing
  --out test.html                Output path (default comparison.html)
node compare.mjs --demo [--out demo.html]   Bundle all six archived runs
node compare.mjs --stats                     Print the numbers from the receipts

Use trusted, self-contained HTML. The output includes both complete sources.
No upload, voting service or coding subscription is involved.`;

export function parse(args) {
  const a = [...args];
  const demo = a[0] === "--demo";
  const names = ["First file", "Second file"];
  const totals = [];
  let task = "Try both versions, then reveal their names.",
    out = "comparison.html";
  const paths = a.splice(0, demo ? 1 : 2);
  if (!demo && (paths.length !== 2 || paths.some((p) => p.startsWith("--"))))
    throw Error(guide);
  const used = new Set();
  const take = (limit = 120) => {
    const v = a.shift();
    if (!v?.trim() || v.startsWith("--") || v.length > limit)
      throw Error("Missing or invalid option value.");
    return v;
  };
  while (a.length) {
    const opt = a.shift();
    if (used.has(opt)) throw Error("Duplicate option.");
    used.add(opt);
    if (opt === "--out") out = take(1024);
    else if (!demo && opt === "--names") {
      names[0] = take(48);
      names[1] = take(48);
    } else if (!demo && opt === "--task") task = take(160);
    else if (!demo && opt === "--tokens") {
      for (let i = 0; i < 2; i++) {
        const raw = take(15);
        if (!/^[1-9]\d*$/.test(raw))
          throw Error("Use two positive integer token counts.");
        totals.push(Number(raw));
      }
    } else throw Error(guide);
  }
  if (!/\.html$/i.test(out)) throw Error("Output must end in .html.");
  const data = demo
    ? examples()
    : [
        {
          name: "Your comparison",
          task,
          versions: paths.map((p, i) => ({
            label: names[i],
            total: totals[i],
            html: file(p),
          })),
        },
      ];
  return { data, out };
}
export function bundle(data) {
  // Treat even closing script tags and template markers in user files as data.
  const items = {
    STYLE: text("viewer/design.css"),
    SCRIPT: text("viewer/page.js"),
    DATA: JSON.stringify(data).replaceAll("<", "\\u003c"),
  };
  return text("viewer/shell.html").replace(
    /@@(STYLE|SCRIPT|DATA)@@/g,
    (_, key) => items[key],
  );
}
function main(args) {
  if (!args.length || args[0] === "--help") return console.log(guide);
  if (args.length === 1 && args[0] === "--stats")
    return console.log(JSON.stringify(stats(), null, 2));
  const { data, out } = parse(args);
  writeFileSync(out, bundle(data), { flag: "wx", mode: 0o600 });
  console.log(
    "Created " +
      out +
      ". Open it in your browser. It includes the full HTML of both versions.",
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(
      e.code === "EEXIST"
        ? "That output exists. Pick another path with --out."
        : e.message,
    );
    process.exitCode = 1;
  }
}
