const checks = [
  ['drag', 'Touch aiming', 'At 320 × 568, drag from the ball to the cup. Read the angle and shot counter.'],
  [
    'pier',
    'A direct putt hits the pier',
    'Tap Putt on that same screen. Check the ball leaves the tee, the count reaches one and the game reports a collision with the pier.',
  ],
  [
    'retry',
    'Retry after a miss',
    'Tap Retry. Check the ball returns to the tee, then tap Putt again without reloading.',
  ],
  [
    'reset',
    'Reset the hole',
    'Tap Reset after the second shot. Check the original angle, ball position and zero shots.',
  ],
  [
    'keys',
    'Keyboard play',
    'At 1280 × 800, Tab to Putt. Press Right five times at Gull Point or four at Breakwater Bay, then Space once.',
  ],
  [
    'guide',
    'First bounce preview',
    'Check the bounce marker moves with the arrow keys. Watch for the ball to come within one ball width of the marker during the putt.',
  ],
  [
    'bank',
    'Finish in one bank',
    'Use the same keyboard shot at default power. Check for a one-bank win message and the ball centered in the painted cup.',
  ],
]

const result = (pass, yes, no) => ({ pass, observed: pass ? yes : no })
const unknown = {
  pass: null,
  observed: 'Could not identify the controls or reach the starting point for this check.',
}
const putt = '#shoot, #go'
const ball = '#ball > circle:first-of-type'
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// Read the displayed text and painted SVG geometry. Screen coordinates
// work in either orientation, including Bay's rotated course on a phone.
async function read(page) {
  return page.evaluate(
    ({ putt, ball }) => {
      function visible(selector) {
        const nodes = document.querySelectorAll(selector)
        const el = nodes.length === 1 && nodes[0]
        if (el && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return el
      }
      function center(selector) {
        const box = visible(selector)?.getBoundingClientRect()
        if (box?.width && box.height)
          return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width }
      }
      const angle = parseFloat(visible('#angle')?.innerText)
      const count = visible('#tries, #attempt')?.innerText?.match(/\d+/)
      const button = visible(putt)?.innerText?.trim()
      const position = center(ball)
      if (!position || !Number.isFinite(angle) || !count || !button) return null
      return {
        ball: position,
        angle,
        shots: Number(count[0]),
        button,
        message: visible('[role=status]')?.innerText,
        cup: center('#pin > ellipse:nth-of-type(2), ellipse[fill="#28483d"]'),
        marker: center('#hit, #bounce > circle:nth-of-type(2)'),
      }
    },
    { putt, ball },
  )
}

async function finish(page) {
  await page.waitForFunction(
    (selector) => !/Rolling/.test(document.querySelector(selector)?.innerText),
    putt,
  )
  return read(page)
}

async function touch(page, start, end) {
  const client = await page.context().newCDPSession(page)
  const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  try {
    await send('touchStart', [{ x: start.x, y: start.y }])
    for (let i = 1; i <= 5; i++) {
      const x = start.x + ((end.x - start.x) * i) / 5
      const y = start.y + ((end.y - start.y) * i) / 5
      await send('touchMove', [{ x, y }])
    }
    await send('touchEnd', [])
  } finally {
    await client.detach()
  }
}

async function phone(page, out) {
  const start = await read(page)
  if (!start?.cup || !/^Putt/.test(start.button)) return
  await touch(page, start.ball, start.cup)
  const aimed = await read(page)
  if (!aimed) return
  out.drag = result(
    aimed.angle !== start.angle && !aimed.shots && distance(aimed.ball, start.ball) < 1,
    'The angle changed. The ball stayed on the tee at zero shots.',
    'Dragging did not change aim while keeping the ball on the tee.',
  )
  if (!out.drag.pass) return
  const shoot = page.locator(putt)
  await shoot.tap()
  const first = await finish(page)
  if (!first) return
  if (first.message)
    out.pier = result(
      first.shots === 1 &&
        distance(first.ball, start.ball) > start.ball.width &&
        /hit the pier/i.test(first.message),
      'The ball moved. Shot one ended with “Hit the pier”.',
      'The first shot did not register a hit on the pier.',
    )
  if (first.button !== 'Retry') return
  await shoot.tap()
  const ready = await read(page)
  if (!ready || !/^Putt/.test(ready.button)) return
  await shoot.tap()
  const next = await finish(page)
  if (!next) return
  out.retry = result(
    distance(ready.ball, start.ball) < 1 &&
      next.shots === 2 &&
      distance(next.ball, start.ball) > start.ball.width,
    'The ball returned to the tee and a second shot finished.',
    'Retry did not return the ball to the tee and allow a second completed shot.',
  )
  const reset = page.locator('#reset')
  if ((await reset.count()) !== 1) return
  await reset.tap()
  const restored = await read(page)
  if (restored)
    out.reset = result(
      !restored.shots &&
        restored.angle === start.angle &&
        distance(restored.ball, start.ball) < 1 &&
        /^Putt/.test(restored.button),
      'The starting angle, tee and zero shots were restored.',
      'The controls, angle, ball or counter differed from the starting state.',
    )
}

async function desktop(page, out, presses) {
  const start = await read(page)
  if (!start || !/^Putt/.test(start.button)) return
  const focused = () => page.locator(putt).evaluate((button) => button === document.activeElement)
  for (let i = 0; i < 10 && !(await focused()); i++) await page.keyboard.press('Tab')
  if (!(await focused())) {
    out.keys = { pass: false, observed: 'Tab did not reach Putt in ten presses.' }
    return
  }
  for (let i = 0; i < presses; i++) await page.keyboard.press('ArrowRight')
  const aim = await read(page)
  if (!aim) return
  await page.keyboard.press('Space')
  // A slow browser can miss the instant of contact. Report that as inconclusive.
  if (start.marker && aim.marker) {
    const sample = await page.waitForFunction(
      ({ marker, width, putt, ball }) => {
        const box = document.querySelector(ball)?.getBoundingClientRect()
        if (!box || !/Rolling/.test(document.querySelector(putt)?.innerText)) return 'finished'
        if (Math.hypot(box.x + box.width / 2 - marker.x, box.y + box.height / 2 - marker.y) <= width)
          return 'near'
      },
      { marker: aim.marker, width: start.ball.width, putt, ball },
    )
    out.guide =
      (await sample.jsonValue()) !== 'near'
        ? { pass: null, observed: 'Could not confirm the ball reached the preview marker.' }
        : result(
            distance(start.marker, aim.marker) > 1,
            'The marker moved with aim and the ball reached it.',
            'The marker did not move with aim.',
          )
  }
  const end = await finish(page)
  if (!end) return
  out.keys = result(
    start.angle !== aim.angle && end.shots === 1 && distance(start.ball, end.ball) > start.ball.width,
    'Aim changed from ' + start.angle + '° to ' + aim.angle + '°. Space took one shot.',
    'The keys did not change aim and complete one shot.',
  )
  if (end.cup && end.message && out.keys.pass)
    out.bank = result(
      /one (bank|bounce)/i.test(end.message) &&
        /^(Play again|Replay)$/.test(end.button) &&
        distance(end.cup, end.ball) < 1,
      'The game reported one bank. The ball finished in the cup.',
      'The shot did not show both a one-bank win and the ball in the cup.',
    )
}

async function check(browser, file, presses) {
  const url = new URL(file)
  if (url.protocol !== 'file:' || url.host) throw Error('Expected a local Tiny Golf file.')
  const out = {}
  for (const mobile of [true, false]) {
    const context = await browser.newContext({
      offline: true,
      serviceWorkers: 'block',
      isMobile: mobile,
      hasTouch: mobile,
      viewport: mobile ? { width: 320, height: 568 } : { width: 1280, height: 800 },
    })
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      await page.goto(url.href)
      if (mobile) await phone(page, out)
      else await desktop(page, out, presses)
    } finally {
      await context.close()
    }
  }
  return out
}

export async function checkGolf(browser, files) {
  const one = await check(browser, files.one, 5)
  const edit = await check(browser, files.edit, 4)
  return checks.map(([id, title, method]) => ({
    id,
    title,
    method,
    one: one[id] ?? unknown,
    edit: edit[id] ?? unknown,
  }))
}
