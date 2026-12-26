// Shared by the browser evidence archive and the local check command.
// An untested behavior must never be counted as a pass or failure.
import assert from 'node:assert/strict'
export const sampleFiles = {
  golf: ['gull', 'bay'],
  time: ['time-one', 'time-edit'],
  sort: ['sort-one', 'sort-edit'],
}
export function validate(results, checksum) {
  const sentence = (text, max = 600) => {
    assert.equal(typeof text, 'string')
    assert.ok(
      text.trim().length > 0 && text.length <= max && !/[\r\n]/.test(text),
      'Use a short, single-line observation',
    )
  }
  assert.equal(results.version, 1)
  assert.match(results.day, /^\d{4}-\d\d-\d\d$/)
  assert.match(results.browser, /^Chrome [\d.]+$/)
  assert.deepEqual(Object.keys(results.projects).sort(), Object.keys(sampleFiles).sort())
  for (const [project, files] of Object.entries(sampleFiles)) {
    const { hashes, rows } = results.projects[project]
    assert.deepEqual(hashes, { one: checksum(files[0]), edit: checksum(files[1]) })
    assert.ok(rows.length && rows.length <= 30)
    assert.equal(new Set(rows.map((row) => row.id)).size, rows.length)
    for (const row of rows) {
      assert.match(row.id, /^[a-z0-9_-]{1,60}$/i)
      sentence(row.title, 140)
      sentence(row.method)
      for (const option of [row.one, row.edit]) {
        assert.ok([true, false, null].includes(option.pass))
        sentence(option.observed)
      }
    }
  }
  return true
}
