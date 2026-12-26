// Run only the six local sample files. No provider, account, or remote URL.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { checkTime } from './time.mjs'
import { checkGolf } from './golf.mjs'
import { checkSort } from './sort.mjs'
import { validate, sampleFiles } from './validate.mjs'

const checks = { golf: checkGolf, time: checkTime, sort: checkSort }
const flags = process.argv.slice(2)
if (
  flags.length > 1 ||
  flags.some((x) => !['--record', '--json', '--verify', ...Object.keys(checks)].includes(x))
) {
  console.error('Run node bench/run.mjs [golf|time|sort|--json|--verify|--record]')
  process.exit(2)
}
const root = existsSync(new URL('../runs/gull.html', import.meta.url))
  ? new URL('../runs/', import.meta.url)
  : new URL('../public/example/', import.meta.url)
const target = new URL('observed.json', import.meta.url)
function checksum(name) {
  return createHash('sha256')
    .update(readFileSync(new URL(name + '.html', root)))
    .digest('hex')
}
// Refuse a different sample before opening any of the six files in Chrome.
const reference = flags.includes('--record') ? null : JSON.parse(readFileSync(target, 'utf8'))
if (reference) validate(reference, checksum)
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
try {
  const results = {
    version: 1,
    day: new Date().toISOString().slice(0, 10),
    browser: 'Chrome ' + browser.version(),
    projects: {},
  }
  for (const [name, check] of Object.entries(checks)) {
    if (Object.hasOwn(checks, flags[0]) && name !== flags[0]) continue
    const [one, edit] = sampleFiles[name]
    const urls = { one: new URL(one + '.html', root).href, edit: new URL(edit + '.html', root).href }
    const rows = await check(browser, urls)
    const hashes = { one: checksum(one), edit: checksum(edit) }
    results.projects[name] = { hashes, rows }
    if (!flags.includes('--json')) {
      console.log('\n' + name + ' · ' + one + ' / ' + edit)
      const mark = (value) => (value === null ? 'observation' : value ? 'passed' : 'missed')
      for (const row of rows) {
        console.log('  ' + row.title)
        for (const mode of ['one', 'edit'])
          console.log('    ' + mode + ' (' + mark(row[mode].pass) + ') ' + row[mode].observed)
      }
    }
  }
  if (!Object.hasOwn(checks, flags[0])) {
    validate(results, checksum)
    if (flags.includes('--record')) writeFileSync(target, JSON.stringify(results, null, 2) + '\n')
    if (flags.includes('--json')) console.log(JSON.stringify(results, null, 2))
    if (flags.includes('--verify')) {
      for (const [name, run] of Object.entries(results.projects)) {
        const outcomes = (rows) => rows.map((r) => [r.id, r.one.pass, r.edit.pass])
        if (JSON.stringify(outcomes(run.rows)) !== JSON.stringify(outcomes(reference.projects[name].rows)))
          throw Error('Outcomes differ for ' + name + '. Inspect both runs before updating the archive.')
      }
      console.log('\nAll outcomes match. View the browser and test date in bench/observed.json.')
    }
  }
} finally {
  await browser.close()
}
