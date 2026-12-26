import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, breakdown } from './score.mjs'
import { winter, summer, reference } from './reference.mjs'
test('A summer evening in London and a winter rollover in Tokyo', () => {
  assert.deepEqual(reference(1, summer, 17), { time: '18:00', weekday: 'Wed', date: '15', month: 'Jul' })
  assert.deepEqual(reference(2, winter, 17), { time: '02:00', weekday: 'Tue', date: '29', month: 'Dec' })
  for (const clock of ['Tue, Dec 29', 'Tuesday 29 December', 'Tue', 'Dec 29', '29 Dec'])
    assert.equal(evaluate('Tokyo 02:00 ' + clock, 2, winter, 17).pass, true)
  for (const clock of ['02:00 Mon', '02:00 Dec 28', '02:00 Tue 28 Dec', '2:00 AM Tue', '03:00 Tue 29 Dec'])
    assert.equal(evaluate(clock, 2, winter, 17).pass, false)
  assert.equal(evaluate('02:00', 2, winter, 17).pass, null)
  assert.equal(evaluate('Dec 29', 2, winter, 17).pass, null)
})
test('The same local hour repeats in fall and skips ahead in spring', () => {
  assert.deepEqual(
    [0, 1, 2].map((h) => reference(1, '2026-10-25', h).time),
    ['01:00', '01:00', '02:00'],
  )
  assert.deepEqual(
    [9, 10, 11].map((h) => reference(0, '2026-03-08', h).time),
    ['01:00', '03:00', '04:00'],
  )
})
test('A missing test never passes, and one error fails a whole set', () => {
  const ok = { pass: true, group: 'summer' }
  const partial = Array(23).fill(ok)
  assert.equal(breakdown(partial).summer.pass, null)
  for (const pass of [true, false, null])
    assert.equal(breakdown([...partial, { ...ok, pass }]).summer.pass, pass)
})
