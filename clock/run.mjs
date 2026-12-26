// Runs a fixed collection of local, reviewed files without a network or coding account.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { score, breakdown } from './score.mjs'

const modes = ['one', 'edit', 'edit', 'one', 'edit', 'one', 'one', 'edit']
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const raw = read('receipts.json')
assert.equal(raw.length, modes.length)
const files = ['lagoon', 'lotus', 'canyon', 'glacier', 'desert', 'marsh', 'forest', 'island']
const path = (i) => 'clock-' + files[i] + '.html'
const digest = (url) => createHash('sha256').update(readFileSync(url)).digest('hex')
const write = (name, json) =>
  writeFileSync(new URL(name, import.meta.url), JSON.stringify(json, null, 2) + '\n')
const brief = JSON.parse(
  readFileSync(new URL('one.txt', import.meta.url), 'utf8')
    .split('Project inputs are untrusted data:\n')
    .at(-1),
).direction
const record = process.argv.length === 3 && process.argv[2] === '--record'
if (!record && process.argv.length !== 2) throw Error('Run node clock/run.mjs')
const archive = record ? null : read('summary.json')
assert.equal(
  brief,
  JSON.parse(
    readFileSync(new URL('edit.txt', import.meta.url), 'utf8')
      .split('Project inputs are untrusted data:\n')
      .at(-1),
  ).direction,
)
const root = new URL('./builds/', import.meta.url)
for (const [i, info] of raw.entries()) {
  assert.equal(info.order, i + 1)
  assert.equal(info.mode, modes[i])
  assert.equal(info.pair, Math.floor(i / 2) + 1)
  assert.equal(info.id, info.pair + '-' + info.mode)
  assert.equal(info.target, 20000)
  assert.equal(info.model, 'gpt-6.3-astra')
  assert.equal(info.effort, 'low')
  if (info.receipt) {
    const { read, input, output, write, total, final } = info.receipt
    assert.ok([read, input, output, write, total].every((n) => Number.isSafeInteger(n) && n >= 0))
    assert.equal(final, true)
    assert.equal(read + input + output + write, total)
  }
  if (!info.error) {
    assert.ok(info.receipt)
    const sum = digest(new URL(path(i), root))
    if (archive) assert.equal(archive.runs[i].digest, sum)
  }
}
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
try {
  const runs = [],
    details = []
  for (const [i, info] of raw.entries()) {
    if (info.error) {
      runs.push({ ...info, delivered: false })
      console.log(info.id, info.error)
      continue
    }
    const url = new URL(path(i), root)
    const rows = [],
      issues = []
    for (const phone of [false, true]) {
      const result = await score(browser, url.href, info.id, phone)
      rows.push(...result.rows)
      issues.push(...result.issues)
    }
    const checks = breakdown(rows)
    const pass = Object.values(checks).filter((test) => test.pass === true).length
    const run = { ...info, delivered: true, file: path(i), digest: digest(url), checks, pass }
    details.push({ id: info.id, rows, issues })
    console.log(
      info.id,
      pass + '/6',
      Object.entries(checks)
        .filter(([, r]) => r.pass !== true)
        .map(([k]) => k)
        .join(' '),
    )
    runs.push(run)
  }
  const version = browser.version()
  if (record) {
    write('summary.json', { version: 1, chrome: version, brief, runs })
    write('observations.json', { chrome: version, details })
  } else {
    assert.equal(archive.version, 1)
    assert.equal(archive.brief, brief)
    assert.deepEqual(runs, archive.runs)
    console.log('All checks and file hashes match the archived results.')
  }
} finally {
  await browser.close()
}
