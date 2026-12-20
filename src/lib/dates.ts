// Dates are plain 'YYYY-MM-DD' strings, matching Postgres `date` columns.

const berlinFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' })

/** Today's calendar date in Europe/Berlin. */
export function berlinToday(now = new Date()): string {
  return berlinFormat.format(now) // en-CA formats as YYYY-MM-DD
}

/** Calendar arithmetic on a 'YYYY-MM-DD' string (done in UTC, so DST never shifts it). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
