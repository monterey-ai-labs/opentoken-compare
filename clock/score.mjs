import { reference, hh, changes, cities, winter, summer } from './reference.mjs'

// Only a clock's public controls and visible city readings enter these checks.
// A run can use different DOM selectors. Every run has the same expected values.
const controls = {
  '4-edit': { city: 'article', preset: '#jump', reset: '#reset' },
  '4-one': { city: 'article.city', preset: '#quick', reset: '#reset' },
  '3-one': { city: 'article.card', preset: '#quick', reset: '#reset' },
  '3-edit': { city: 'article', preset: 'button:has-text("17:00 UTC")', reset: '#reset' },
  '2-one': { city: 'article.city', preset: 'button[data-hour="17"]', reset: '#reset' },
  '2-edit': { city: 'article', preset: '#jump', reset: '#reset' },
  '1-edit': { city: 'article', preset: '#quick', reset: '#reset' },
  '1-one': { city: 'article.city', preset: '#jump', reset: '#reset' },
}
const weekdays = /\b(sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday)?\b/i
const monthFirst = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/i
const dateFirst = /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i
export function evaluate(text, index, date, hour) {
  const { time, weekday, month, date: day } = reference(index, date, hour)
  const dayOfWeek = weekdays.exec(text)?.[1]
  const first = monthFirst.exec(text),
    second = dateFirst.exec(text)
  const label = first?.[1] || second?.[2]
  const number = first?.[2] || second?.[1]
  const clock = text.match(/\b(\d{1,2}:\d{2})\b/)?.[1]
  const observed = { text, time: clock, weekday: dayOfWeek, month: label, day: number }
  if (!clock || (!dayOfWeek && !label)) return { pass: null, observed }
  const pass =
    clock === time &&
    !/\b(?:am|pm)\b/i.test(text) &&
    (!dayOfWeek || dayOfWeek.toLowerCase() === weekday.toLowerCase()) &&
    (!label || (label.toLowerCase() === month.toLowerCase() && +number === +day))
  return { pass, observed }
}
const rule = (readings) =>
  readings.includes(false) ? false : readings.every((x) => x === true) && readings.length ? true : null
export async function score(browser, file, id, mobile = false) {
  const spec = controls[id]
  if (!spec) throw Error('Missing clock controls for ' + id)
  const width = mobile ? 320 : 1000
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 640 : 580 },
    hasTouch: mobile,
    isMobile: mobile,
    timezoneId: 'UTC',
    locale: 'en-US',
    serviceWorkers: 'block',
    offline: true,
  })
  const rows = [],
    issues = []
  try {
    await context.route('**/*', (r) =>
      r.request().method() === 'GET' && r.request().url() === file ? r.continue() : r.abort(),
    )
    const p = await context.newPage()
    p.setDefaultTimeout(3500)
    p.on('pageerror', () => issues.push('Page error'))
    await p.goto(file)
    const slider = p.locator(spec.slider || 'input[type=range]')
    const day = p.locator(spec.date || 'input[type=date]')
    const click = (s) => (mobile ? p.locator(s).tap() : p.locator(s).click())
    async function inspect(group, date, hour, which = [0, 1, 2]) {
      await p.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      const layout = await p.evaluate(() => ({
        viewport: innerWidth,
        page: document.documentElement.scrollWidth,
      }))
      const cards = (await p.locator(spec.city).allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim())
      const results = which.map((i) => {
        const found = cards.find((c) => c.toLowerCase().includes(cities[i].toLowerCase()))
        return { city: cities[i], ...evaluate(found || '', i, date, hour) }
      })
      const fits = layout.viewport === width && layout.page <= width
      const pass = rule([...results.map((r) => r.pass), !mobile || fits])
      rows.push({ group: mobile ? 'phone' : group, date, utc: hh(hour), results, fits, pass })
    }
    await inspect('start', winter, 12)
    await click(spec.preset)
    await inspect('tokyo', winter, 17)
    if (!mobile) {
      await day.fill(summer)
      await slider.press('Home')
      for (let h = 0; h < 24; h++) {
        if (h) await slider.press('ArrowRight')
        await inspect('summer', summer, h)
      }
      for (const [date, hour, index] of changes) {
        await day.fill(date)
        await slider.press('Home')
        for (let h = 0; h < hour - 1; h++) await slider.press('ArrowRight')
        for (const h of [hour - 1, hour, hour + 1]) {
          if (h >= hour) await slider.press('ArrowRight')
          await inspect('offsets', date, h, [index])
        }
      }
    }
    await click(spec.reset)
    await inspect('reset', winter, 12)
    return { rows, issues }
  } finally {
    await context.close()
  }
}
const counts = { start: 1, tokyo: 1, summer: 24, offsets: 12, reset: 1, phone: 3 }
export function breakdown(rows) {
  return Object.fromEntries(
    Object.entries(counts).map(([id, total]) => {
      const checks = rows.filter((r) => r.group === id)
      return [
        id,
        {
          pass: checks.length === total ? rule(checks.map((r) => r.pass)) : null,
          correct: checks.filter((r) => r.pass === true).length,
          tested: checks.filter((r) => r.pass !== null).length,
          total,
        },
      ]
    }),
  )
}
