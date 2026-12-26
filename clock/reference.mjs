export const cities = ['San Francisco', 'London', 'Tokyo']
export const winter = '2026-12-28'
export const summer = '2026-07-15'
export const changes = [
  ['2026-03-08', 10, 0],
  ['2026-03-29', 1, 1],
  ['2026-10-25', 1, 1],
  ['2026-11-01', 9, 0],
]
const formats = ['America/Los_Angeles', 'Europe/London', 'Asia/Tokyo'].map(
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
export const hh = (hour) => String(hour).padStart(2, '0') + ':00'
export function reference(index, day, hour) {
  const utc = new Date(day + 'T' + hh(hour) + ':00Z')
  const pieces = Object.fromEntries(
    formats[index].formatToParts(utc).map(({ type, value }) => [type, value]),
  )
  const { weekday, month, day: date, hour: h, minute } = pieces
  return { weekday, month, date, time: h + ':' + minute }
}
