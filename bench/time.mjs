// Exercise the public controls of both archived clocks. Node's Intl supplies
// the reference independently of each page's JavaScript and host time zone.
const cities = ['San Francisco', 'London', 'Tokyo']
const clocks = ['America/Los_Angeles', 'Europe/London', 'Asia/Tokyo'].map(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }),
)
const winter = '2026-12-28'
const summer = '2026-07-15'
const hh = (n) => String(n).padStart(2, '0') + ':00'
const result = (pass, observed) => ({ pass, observed })

function reference(city, date, hour) {
  const utc = new Date(date + 'T' + hh(hour) + ':00Z')
  const parts = Object.fromEntries(clocks[city].formatToParts(utc).map((x) => [x.type, x.value]))
  return { day: parts.weekday + ' ' + parts.day + ' ' + parts.month, time: parts.hour + ':' + parts.minute }
}

async function read(page, date, hour) {
  // Only read the form and rendered cards. The two documents use different
  // date orders and either a visible or accessible label on the illustration.
  const shown = await page.evaluate(
    (width) => ({
      date: document.querySelector('input[type=date]').value,
      slider: document.querySelector('input[type=range]').value,
      utc: document.querySelector('output').innerText.match(/\d\d:\d\d/)?.[0],
      fits:
        innerWidth === width &&
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('input,button,article')].every((node) => {
          const box = node.getBoundingClientRect()
          return box.height > 0 && box.width > 0 && box.left >= 0 && box.right <= innerWidth
        }),
      cards: Array.from(document.querySelectorAll('article'), (node) => ({
        city: node.querySelector('h2').innerText.trim(),
        text: node.innerText.replace(/\s+/g, ' '),
        zone: node.querySelector('.zone').innerText.trim(),
        label:
          node.querySelector('[role=img]')?.getAttribute('aria-label') ||
          node.querySelector('.phase')?.innerText,
        sky: getComputedStyle(node.querySelector('svg stop')).stopColor,
        picture: node.querySelector('svg').getBoundingClientRect().height > 0,
      })),
    }),
    page.viewportSize().width,
  )
  if (!shown.utc || shown.cards.length !== 3)
    throw Error('Could not read the UTC display and three city cards.')
  const cards = cities.map((name, i) => {
    const card = shown.cards.find((c) => c.city === name)
    const time = card?.text.match(/\b\d\d:\d\d\b/)?.[0]
    const d = card?.text.match(
      /\b([A-Z][a-z]{2}), (?:([A-Z][a-z]{2}) (\d{1,2})|(\d{1,2}) ([A-Z][a-z]{2}))\b/,
    )
    if (!time || !d || !card.label || !card.zone || !card.sky)
      throw Error('Check the clock reader for ' + name + '.')
    const day = d[1] + ' ' + (d[3] || d[4]) + ' ' + (d[2] || d[5])
    const expected = reference(i, date, hour)
    return { ...card, time, day, expected, correct: day === expected.day && time === expected.time }
  })
  const correct =
    shown.date === date &&
    shown.slider === String(hour) &&
    shown.utc === hh(hour) &&
    cards.every((c) => c.correct)
  const when = shown.date + ' at ' + shown.utc + ' UTC'
  const readings = cards.map((c) => c.city + ' ' + c.time).join(', ')
  return { correct, when, utc: shown.utc, readings, cards, fits: shown.fits }
}

async function onClock(browser, file, width, check) {
  const url = new URL(file)
  if (url.protocol !== 'file:' || url.host) throw Error('Use a local archived clock.')
  const phone = width === 320
  const page = await browser.newPage({
    offline: true,
    serviceWorkers: 'block',
    timezoneId: 'UTC',
    locale: 'en-US',
    reducedMotion: 'reduce',
    viewport: { width, height: phone ? 640 : 800 },
    hasTouch: phone,
    isMobile: phone,
  })
  try {
    page.setDefaultTimeout(5000)
    await page.route('**/*', (route) =>
      route.request().url() === url.href ? route.continue() : route.abort(),
    )
    await page.goto(url.href)
    const slider = page.getByRole('slider')
    const date = page.locator('input[type=date]')
    const reset = page.getByRole('button', { name: 'Reset', exact: true })
    const preset = page.getByRole('button', { name: /17:00/ })
    return await check({ page, slider, date, reset, preset })
  } finally {
    await page.close()
  }
}

async function desktop({ page, slider, date, reset, preset }) {
  const opening = await read(page, winter, 12)
  await preset.click()
  const tokyo = await read(page, winter, 17)

  await date.fill(summer)
  const sweep = []
  for (let hour = 0; hour < 24; hour++) {
    await slider.press(hour ? 'ArrowRight' : 'Home')
    sweep.push(await read(page, summer, hour))
  }
  const matches = sweep.filter((s) => s.correct).length
  const pictures = cities.filter((_, i) => {
    const cardAt = (h) => sweep.find((s) => s.cards[i].expected.time === hh(h)).cards[i]
    const day = cardAt(12),
      night = cardAt(0)
    return (
      day.picture &&
      night.picture &&
      /^day\b/i.test(day.label) &&
      /^night\b/i.test(night.label) &&
      day.sky !== night.sky
    )
  }).length
  // The request does not specify what to do past the end of the UTC day.
  const next = page.getByRole('button', { name: /next UTC hour|one hour later/i })
  const enabled = await next.isEnabled()
  if (enabled) await next.click()
  const finalDate = await date.inputValue()
  const finalTime = (await page.locator('output').innerText()).match(/\d\d:\d\d/)?.[0]
  if (!finalTime) throw Error('Could not read the UTC display after 23:00.')

  // First UTC hour on the new offset. Check the adjacent hour on both sides.
  const changes = [
    ['2026-03-08', 10, 0],
    ['2026-03-29', 1, 1],
    ['2026-10-25', 1, 1],
    ['2026-11-01', 9, 0],
  ]
  let jumps = 0
  for (const [day, h, city] of changes) {
    await date.fill(day)
    await slider.press('Home')
    for (let i = 1; i < h; i++) await slider.press('ArrowRight')
    const before = await read(page, day, h - 1)
    await slider.press('ArrowRight')
    const after = await read(page, day, h)
    if (before.correct && after.correct && before.cards[city].zone !== after.cards[city].zone) jumps++
  }
  await reset.click()
  const back = await read(page, winter, 12)
  return {
    start: result(opening.correct && opening.fits, opening.when + '. ' + opening.readings + '.'),
    tokyo: result(
      tokyo.correct,
      'Tokyo showed ' +
        tokyo.cards[2].time +
        ' on ' +
        tokyo.cards[2].day +
        '. San Francisco ' +
        tokyo.cards[0].time +
        ', London ' +
        tokyo.cards[1].time +
        '.',
    ),
    summer: result(matches === 24, matches + ' of 24 hours matched in all three cities.'),
    dst: result(jumps === 4, jumps + ' of 4 changes matched Intl and switched zone labels.'),
    pictures: result(pictures === 3, pictures + ' of 3 cities changed both the label and sky color.'),
    reset: result(back.correct, back.when + '. ' + back.readings + '.'),
    midnight: result(
      null,
      (enabled ? 'Pressed Next. ' : 'Next was disabled. ') + finalDate + ' at ' + finalTime + ' UTC.',
    ),
  }
}

async function mobile({ page, preset, reset }) {
  const start = await read(page, winter, 12)
  await preset.tap()
  const changed = await read(page, winter, 17)
  await reset.tap()
  const end = await read(page, winter, 12)
  const fits = [start, changed, end].every((s) => s.fits)
  return result(
    fits && start.correct && changed.correct && end.correct,
    (fits ? 'No horizontal overflow.' : 'Content extended outside the screen.') +
      ' ' +
      changed.utc +
      ', then ' +
      end.utc +
      ' UTC.',
  )
}

const tests = [
  [
    'start',
    'Opening time',
    'Open at 1280 px. Check for 28 Dec 2026 at 12:00 UTC, correct local dates and times, and no horizontal overflow.',
  ],
  [
    'tokyo',
    'Tomorrow in Tokyo',
    'Click 17:00 once on 28 Dec. Check all three clocks and the next day in Tokyo.',
  ],
  [
    'summer',
    'All 24 hours',
    'Pick 15 Jul 2026. Press Home on the slider and Right 23 times. Compare each city’s weekday, date and time to Intl.',
  ],
  [
    'dst',
    'Daylight saving',
    'Check both sides of four 2026 UTC changes against Intl and compare zone labels. San Francisco, 8 Mar 10:00 and 1 Nov 09:00. London, 29 Mar 01:00 and 25 Oct 01:00.',
  ],
  [
    'pictures',
    'Day and night',
    'At each city’s local noon and midnight during the July test, check the day or night label and compare the sky gradient’s first color.',
  ],
  [
    'reset',
    'Reset',
    'After changing both the date and hour, click Reset. Check the initial UTC date and time and all three local readings.',
  ],
  [
    'phone',
    '320 px phone',
    'At 320 × 640, tap 17:00 and Reset. Check local readings and horizontal fit. Vertical scrolling is allowed.',
  ],
  [
    'midnight',
    'Past 23:00',
    'Try the next-hour button at 23:00 UTC on 15 Jul. The request left this behavior open.',
  ],
]

export async function checkTime(browser, files) {
  const run = async (file) => ({
    ...(await onClock(browser, file, 1280, desktop)),
    phone: await onClock(browser, file, 320, mobile),
  })
  const one = await run(files.one)
  const edit = await run(files.edit)
  return tests.map(([id, title, method]) => ({ id, title, method, one: one[id], edit: edit[id] }))
}
