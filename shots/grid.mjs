import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const hashes = {
  gull: '047d58fd3bc7218530e9d8961a316ec621097962f2677a32af21304911e53103',
  bay: '43cf2eda7b076d1624f234b9e6bf4f1ce76c58ef8229c6858b5758e1f2a910b0',
}

export function originals() {
  const files = {}
  for (const [game, expected] of Object.entries(hashes)) {
    const bytes = readFileSync(new URL('../runs/' + game + '.html', import.meta.url))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, game + ' HTML changed')
    files[game] = bytes.toString('utf8')
  }
  return files
}

const outcomes = {
  W: 'in the cup',
  P: 'hit the pier',
  H: 'too high',
  L: 'too low',
  B: 'second bounce',
  S: 'stopped short',
  F: 'too fast',
  O: 'off target',
}

export function csv(grid) {
  const lines = ['game,angle_degrees,power_percent,outcome']
  for (const game of ['gull', 'bay']) {
    const gull = game === 'gull'
    assert.equal(grid[game].length, gull ? 1 : 81)
    for (const [y, row] of grid[game].entries()) {
      assert.equal(row.length, gull ? 611 : 103)
      assert.match(row, gull ? /^[WPHL]+$/ : /^[WPBSFO]+$/)
      for (let x = 0; x < row.length; x++) {
        const angle = gull ? ((x + 120) / 10).toFixed(1) : x - 12
        lines.push([game, angle, gull ? '' : y + 20, outcomes[row[x]]].join(','))
      }
    }
  }
  return lines.join('\n') + '\n'
}
