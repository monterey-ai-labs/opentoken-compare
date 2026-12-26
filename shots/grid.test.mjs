import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { csv, originals } from './grid.mjs'

const grid = JSON.parse(readFileSync(new URL('grid.json', import.meta.url), 'utf8'))

test('Both archived HTML files match their hashes and all 8,954 outcomes match the CSV', () => {
  originals()
  assert.deepEqual(Object.keys(grid), ['gull', 'bay'])
  const report = csv(grid)
  assert.equal(report.trimEnd().split('\n').length, 8955)
  assert.equal(report, readFileSync(new URL('grid.csv', import.meta.url), 'utf8'))
})

test('Gull Point has exactly 27 winning angles and the initial aim misses high', () => {
  const [row] = grid.gull
  for (let a = 120; a <= 730; a++) {
    assert.equal(row[a - 120] === 'W', a >= 422 && a <= 448)
  }
  assert.equal(row[410 - 120], 'H')
})

test('Breakwater Bay has 3 winning angles at each of 22 powers and the initial shot bounces twice', () => {
  for (let power = 20; power <= 100; power++) {
    for (let angle = -12; angle <= 90; angle++) {
      const win = angle >= 41 && angle <= 43 && power >= 57 && power <= 78
      assert.equal(grid.bay[power - 20][angle + 12] === 'W', win)
    }
  }
  assert.equal(grid.bay[72 - 20][46 + 12], 'B')
})
