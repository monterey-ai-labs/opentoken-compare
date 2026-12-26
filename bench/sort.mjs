const reverse = '87654321'
const sorted = '12345678'
const rows = [
  ['start', 'Paused on opening', 'Read both rows and counters at launch and again after half a second.'],
  [
    'steps',
    'One comparison per step',
    'Press Step 28 times. Check each row, counter and highlighted pair against the two algorithms. The last step shows the result.',
  ],
  [
    'reverse',
    'Reverse order race',
    'Run from 8 down to 1. Each sort needs 1 + 2 + … + 7 comparisons. Check the bars and the announced result.',
  ],
  [
    'pause',
    'Pause, step and reset',
    'Pause a running race for 0.7 seconds. Check both rows and counts, advance once and reset.',
  ],
  [
    'shuffle',
    'A different starting order',
    'Shuffle once. Compute both counts from those eight values, run the race and reset to the same shuffle.',
  ],
  [
    'touch',
    'Controls at 320 pixels',
    'Tap Shuffle, Reverse, Run, Pause, Step and Reset at 320 × 568. Allow vertical scrolling.',
  ],
]
const result = (pass, yes, no) => ({ pass, observed: pass ? yes : no })

// Both versions move the bars without reordering their DOM nodes.
// Read their screen positions and colors once movement has settled.
async function read(page) {
  return page.evaluate(async () => {
    const articles = [...document.querySelectorAll('article')]
    const tracks = ['Insertion', 'Selection'].map((name) => {
      const article = articles.find((a) => a.querySelector('h2')?.innerText.includes(name))
      const count = article?.querySelector('b,strong')
      const bars = [...(article?.querySelector('[role=img]')?.children || [])]
      if (!count || !bars.length) throw Error('Could not locate the ' + name + ' counter or bars.')
      return { count, bars }
    })
    // Wait for any bar movement (including the final flourish) to settle.
    await Promise.all(
      tracks.flatMap((t) =>
        t.bars.flatMap((bar) =>
          bar.getAnimations({ subtree: true }).map((animation) => animation.finished),
        ),
      ),
    )
    return tracks.map(({ count, bars }) => {
      bars.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
      const value = (bar) => bar.innerText.trim()
      const color = (bar) => getComputedStyle(bar.firstElementChild || bar).backgroundColor
      // In both versions the two highlighted bars are brought to the front
      // and share an accent color distinct from the rest of the row.
      const top = bars.filter((bar) => Number(getComputedStyle(bar).zIndex) > 0)
      const marked =
        top.length === 2 &&
        color(top[0]) === color(top[1]) &&
        bars.filter((bar) => color(bar) === color(top[0])).length === 2
      return {
        order: bars.map(value).join(''),
        count: Number(count.innerText),
        pair: marked ? top.map(value).sort().join('') : '',
      }
    })
  })
}

function matches(lanes, order, insertion, selection = insertion) {
  return lanes.every((lane, i) => lane.order === order && lane.count === (i ? selection : insertion))
}

// Independent reference for the descending input. Insertion bubbles every
// new minimum to the front. Selection swaps only at the end of each scan.
function expectedSteps() {
  const a = [...reverse],
    b = [...reverse]
  const insertion = [],
    selection = []
  for (let i = 1; i < a.length; i++) {
    for (let j = i; j > 0; j--) {
      const pair = [a[j - 1], a[j]].sort().join('')
      ;[a[j - 1], a[j]] = [a[j], a[j - 1]]
      insertion.push({ order: a.join(''), pair })
    }
  }
  for (let i = 0; i < b.length - 1; i++) {
    let min = i
    for (let j = i + 1; j < b.length; j++) {
      const pair = [b[min], b[j]].sort().join('')
      if (b[j] < b[min]) min = j
      if (j === b.length - 1) [b[i], b[min]] = [b[min], b[i]]
      selection.push({ order: b.join(''), pair })
    }
  }
  return [insertion, selection]
}

async function steps(page, press) {
  const expected = expectedSteps()
  for (let round = 1; round <= 28; round++) {
    await press('Step')
    const state = await read(page)
    const correct = state.every(({ order, count, pair }, i) => {
      const step = expected[i][round - 1]
      return count === round && order === step.order && (round === 28 || pair === step.pair)
    })
    if (!correct)
      return { pass: false, observed: 'The displayed comparisons or bars diverged at step ' + round + '.' }
  }
  return {
    pass: true,
    observed: 'All 28 steps matched in both rows. Each showed the right pair on the first 27 steps.',
  }
}

// Count the larger predecessors of each bar. Insertion needs one more
// comparison to stop unless it has already reached the front.
function insertionCount(order) {
  return [...order].reduce(
    (n, value, i, all) => n + Math.min(i, 1 + all.slice(0, i).filter((x) => x > value).length),
    0,
  )
}

async function race(page, press, order) {
  await press('Run')
  await page.getByRole('button', { name: 'Replay', exact: true }).waitFor({ timeout: 30000 })
  const comparisons = insertionCount(order)
  const outcome = await page.getByRole('status').innerText()
  return (
    matches(await read(page), sorted, comparisons, 28) &&
    (comparisons === 28 ? /tie/i : /insertion wins/i).test(outcome)
  )
}

async function controls(page, press) {
  await press('Run')
  await page.waitForFunction(
    () => Number(document.querySelector('article b,article strong')?.innerText) >= 2,
  )
  await press('Pause')
  const stopped = await read(page)
  await page.waitForTimeout(700)
  const later = await read(page)
  await press('Step')
  const next = await read(page)
  await press('Reset')
  return (
    stopped.every(
      ({ count, order }, i) =>
        count > 0 &&
        count < 28 &&
        later[i].count === count &&
        later[i].order === order &&
        next[i].count === count + 1,
    ) && matches(await read(page), reverse, 0)
  )
}

async function run(browser, file, mobile) {
  const url = new URL(file)
  if (url.protocol !== 'file:' || url.host) throw Error('Expected a local sorting example.')
  const context = await browser.newContext({
    offline: true,
    serviceWorkers: 'block',
    hasTouch: mobile,
    isMobile: mobile,
    viewport: mobile ? { width: 320, height: 568 } : { width: 1280, height: 800 },
  })
  try {
    await context.route('**/*', (route) =>
      route.request().url() === url.href ? route.continue() : route.abort(),
    )
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(url.href)
    const button = (name) => page.getByRole('button', { name, exact: true })
    const press = async (name) => {
      const control = button(name === 'Reverse' ? /^Reverse(?: order)?$/ : name)
      if (mobile) await control.tap()
      else await control.click()
    }
    if (mobile) {
      const fits = () =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth <= 320 &&
            [...document.querySelectorAll('button')].every((b) => {
              const { left, right } = b.getBoundingClientRect()
              return left >= 0 && right <= 320
            }),
        )
      const before = await fits()
      await press('Shuffle')
      const shuffled = await read(page)
      await press('Reverse')
      const restored = matches(await read(page), reverse, 0)
      const working = await controls(page, press)
      return result(
        before && shuffled[0].order !== reverse && restored && working && (await fits()),
        'All six controls worked by touch without horizontal scrolling.',
        'A control or the 320-pixel layout failed the touch check.',
      )
    }

    await button('Run').waitFor()
    const initial = await read(page)
    await page.waitForTimeout(500)
    const start = result(
      matches(initial, reverse, 0) && matches(await read(page), reverse, 0),
      'Both rows stayed at 8 through 1 with zero comparisons.',
      'The initial rows, counters or paused control differed.',
    )
    const stepCheck = await steps(page, press)
    await press('Reset')
    const pause = result(
      await controls(page, press),
      'Pause held both rows. Step added one comparison each. Reset restored the start.',
      'Pause, Step or Reset left a row or count in the wrong state.',
    )
    await press('Reverse')
    const finish = result(
      await race(page, press, reverse),
      'Both rows finished at 1 through 8. The result was a tie at 28 comparisons each.',
      'The order, comparison totals or tie announcement differed.',
    )
    await press('Shuffle')
    const shuffled = await read(page)
    const order = shuffled[0].order
    const valid = order !== reverse && [...order].sort().join('') === sorted && matches(shuffled, order, 0)
    const ran = await race(page, press, order)
    await press('Reset')
    const shuffle = result(
      valid && ran && matches(await read(page), order, 0),
      'Both sorts shared the shuffle, finished with the expected counts and reset to the same order.',
      'The shared shuffle, sorted result, counts or reset differed.',
    )
    return [start, stepCheck, finish, pause, shuffle]
  } finally {
    await context.close()
  }
}

export async function checkSort(browser, files) {
  const [one, edit] = await Promise.all(
    [files.one, files.edit].map(async (file) => {
      const results = await run(browser, file, false)
      return [...results, await run(browser, file, true)]
    }),
  )
  return rows.map(([id, title, method], i) => ({ id, title, method, one: one[i], edit: edit[i] }))
}
