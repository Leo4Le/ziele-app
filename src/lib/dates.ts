// Dates are plain 'YYYY-MM-DD' strings, matching Postgres `date` columns.

const berlinFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' })

/** Today's calendar date in Europe/Berlin. */
export function berlinToday(now = new Date()): string {
  return berlinFormat.format(now) // en-CA formats as YYYY-MM-DD
}

const berlinHourFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  hourCycle: 'h23',
})

/** Berlin calendar date and hour (0–23) of an ISO timestamp. */
export function berlinDateHour(timestamp: string): { date: string; hour: number } {
  const d = new Date(timestamp)
  return { date: berlinToday(d), hour: Number(berlinHourFormat.format(d)) }
}

/** 0 = Monday … 6 = Sunday */
export const weekdayIndex = (date: string) => (utc(date).getUTCDay() + 6) % 7

// Parse as UTC midnight so arithmetic never depends on the device's timezone.
const utc = (date: string) => new Date(`${date}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)

/** Monday of the ISO week containing `date`. */
export function monday(date: string): string {
  const d = utc(date)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return iso(d)
}

/** ISO 8601 week number. */
export function isoWeek(date: string): number {
  const thursday = utc(addDays(monday(date), 3)) // the week belongs to the year of its Thursday
  const jan1 = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return Math.floor((thursday.getTime() - jan1) / 86_400_000 / 7) + 1
}

export const monthStart = (date: string) => `${date.slice(0, 7)}-01`

/** Shift a month start ('YYYY-MM-01') by `months`. */
export function addMonths(month: string, months: number): string {
  const d = utc(month)
  d.setUTCMonth(d.getUTCMonth() + months)
  return iso(d)
}

/** Last day of the month starting at `month`. */
export const monthEnd = (month: string) => addDays(addMonths(month, 1), -1)

/** "Dezember 2026" */
export const monthLabel = (month: string) =>
  utc(month).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "Dezember" */
export const monthName = (month: string) => monthLabel(month).split(' ')[0]

/** "14.12." */
export const shortDate = (date: string) =>
  utc(date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })

/** Calendar arithmetic on a 'YYYY-MM-DD' string (done in UTC, so DST never shifts it). */
export function addDays(date: string, days: number): string {
  const d = utc(date)
  d.setUTCDate(d.getUTCDate() + days)
  return iso(d)
}

/** "1 Tag", "3 Tage" */
export const days = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`

/** Time left until a deadline: "noch 3 T", "noch 1 T 3 h", "noch 40 min" or "überfällig". `soon` = under 24 h. */
export function countdown(deadline: string, now = new Date()) {
  const minutes = Math.floor((new Date(deadline).getTime() - now.getTime()) / 60_000)
  if (minutes < 0) return { label: 'überfällig', level: 'overdue' as const }
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const label = d >= 2 ? `noch ${d} T` : d === 1 ? `noch 1 T${h ? ` ${h} h` : ''}` : h ? `noch ${h} h` : `noch ${minutes} min`
  return { label, level: minutes < 1440 ? ('soon' as const) : ('normal' as const) }
}

/** 90 → "1 h 30 min" */
export function duration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`
}
