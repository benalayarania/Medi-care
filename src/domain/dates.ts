/** Dates are ISO strings (YYYY-MM-DD) in local time, so they sort and compare as text. */

const pad = (n: number) => String(n).padStart(2, '0')

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => toISO(new Date())

/** Noon avoids surprises on the days when clocks change. */
export const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function isValidDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toISO(toDate(value)) === value
}

export function addDays(iso: string, days: number): string {
  const d = toDate(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

/** Monday of the week that contains the date. */
export const weekStart = (iso: string) => addDays(iso, -((toDate(iso).getDay() + 6) % 7))

/** The last `count` months as YYYY-MM, oldest first. */
export function lastMonths(iso: string, count: number): string[] {
  const d = toDate(iso)
  return Array.from({ length: count }, (_, i) => toISO(new Date(d.getFullYear(), d.getMonth() - (count - 1 - i), 1)).slice(0, 7))
}

export function age(birthDate: string, on: string): number {
  const years = Number(on.slice(0, 4)) - Number(birthDate.slice(0, 4))
  return on.slice(5) < birthDate.slice(5) ? years - 1 : years
}

export const isValidTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
export const toTime = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('fr', options)
  return (iso: string) => f.format(toDate(iso))
}
export const formatDate = format({ day: 'numeric', month: 'short', year: 'numeric' })
export const formatLongDate = format({ weekday: 'long', day: 'numeric', month: 'long' })
export const formatDay = format({ weekday: 'short', day: 'numeric' })
export const formatMonth = (month: string) => format({ month: 'short' })(`${month}-01`)
