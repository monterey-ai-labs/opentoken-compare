import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { originals, csv } from './grid.mjs'

// This runs in the open game. Only the animation clock changes. Every
// shot goes through the game's controls, and we read its visible result.
function play(game) {
  const get = (id) => document.getElementById(id)
  const angle = () => parseFloat(get('angle').textContent)
  const click = (id) => get(id).click()
  const frames = new Map()
  let id = 0
  window.requestAnimationFrame = (fn) => {
    frames.set(++id, fn)
    return id
  }
  window.cancelAnimationFrame = (key) => frames.delete(key)
  function shoot(button) {
    click(button)
    if (!frames.size) throw Error('Shot did not launch')
    const start = performance.now()
    for (let frame = 1; frames.size; frame++) {
      if (frame > 360) throw Error('Shot did not finish')
      for (const [key, callback] of [...frames]) {
        if (frames.delete(key)) callback(start + (frame * 1000) / 60)
      }
    }
  }
  function result(labels, text) {
    if (!Object.hasOwn(labels, text)) throw Error('Unexpected result ' + text)
    return labels[text]
  }
  if (game === 'gull') {
    const labels = {
      'Perfect bank! One bounce, one cup.': 'W',
      'Hit the pier. Aim farther right.': 'P',
      'Too high. Aim a bit farther right.': 'H',
      'So close! Nudge right.': 'H',
      'Too low. Aim a bit farther left.': 'L',
      'So close! Nudge left.': 'L',
    }
    if (angle() !== 41) throw Error('Unexpected Gull Point default')
    for (let i = 0; i < 59; i++) click('left')
    const step = () =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }))
    let row = ''
    for (let tenths = 120; tenths <= 730; tenths++) {
      if (angle() !== tenths / 10) throw Error('Gull Point angle mismatch')
      shoot('shoot')
      row += result(labels, get('status').textContent)
      click('shoot') // Retry or play again
      step()
    }
    if (angle() !== 73) throw Error('Unexpected Gull Point limit')
    return [row]
  }
  const labels = {
    'In the cup!': 'W',
    'Hit the pier': 'P',
    'Second bounce': 'B',
    'Stopped short': 'S',
    'Too fast': 'F',
    'Off target': 'O',
  }
  const power = get('range')
  if (angle() !== 46 || power.value !== '72' || power.min !== '20' || power.max !== '100')
    throw Error('Unexpected Breakwater Bay settings')
  for (let i = 0; i < 59; i++) click('right')
  if (angle() !== -12) throw Error('Unexpected Bay minimum angle')
  const rows = Array(81).fill('')
  for (let aim = -12; aim <= 90; aim++) {
    for (let p = 20; p <= 100; p++) {
      // A win resets aim and power. Read the controls again before each putt.
      const delta = aim - angle()
      for (let i = 0; i < Math.abs(delta); i++) click(delta > 0 ? 'left' : 'right')
      power.value = p
      power.dispatchEvent(new Event('input'))
      if (angle() !== aim || get('power').textContent !== p + '%') throw Error('Bay settings mismatch')
      shoot('go')
      if (get('toast').hidden) throw Error('Missing shot result')
      rows[p - 20] += result(labels, get('toast').firstChild.textContent)
      click('go')
    }
  }
  click('left')
  if (angle() !== 90) throw Error('Unexpected Bay maximum angle')
  return rows
}

const args = process.argv.slice(2)
if (args.length && (args.length !== 1 || args[0] !== '--record'))
  throw Error('Run npm run shots or npm run shots -- --record')
const files = originals()
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
const grid = {}
try {
  console.log('Chrome', browser.version())
  for (const [game, html] of Object.entries(files)) {
    const page = await browser.newPage({
      reducedMotion: 'reduce',
      offline: true,
      serviceWorkers: 'block',
    })
    await page.route('**/*', (route) => route.abort())
    await page.setContent(html)
    grid[game] = await page.evaluate(play, game)
    const shots = grid[game].join('')
    console.log(game, (shots.match(/W/g) || []).length, 'wins in', shots.length, 'shots')
    await page.close()
  }
} finally {
  await browser.close()
}

for (const [name, actual] of [
  ['grid.json', JSON.stringify(grid, null, 2) + '\n'],
  ['grid.csv', csv(grid)],
]) {
  const path = new URL(name, import.meta.url)
  if (args.includes('--record')) writeFileSync(path, actual)
  else assert(readFileSync(path, 'utf8') === actual, name + ' differs from the archive')
}
console.log(args.length ? 'Recorded both files.' : 'All 8,954 outcomes match both files.')
