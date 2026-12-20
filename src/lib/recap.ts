// Monthly recap / year review: pure functions over loaded tasks and goals.
import type { Goal, Task } from '../types'
import { addDays, addMonths, berlinToday } from './dates'
import { byHour, byWeekday, completionRate, dailyDone, periodTasks, streaks } from './stats'
import { STOPWORDS } from './stopwords'

/** Most frequent words in task titles (lowercase, no punctuation, no stop words, ≥ 3 letters). */
export function topWords(titles: string[], n: number) {
  const counts = new Map<string, number>()
  for (const title of titles) {
    for (const word of title.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)) {
      if (word.length < 3 || STOPWORDS.has(word)) continue
      counts.set(word, (counts.get(word) ?? 0) + 1)
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de'))
    .slice(0, n)
    .map(([word, count]) => ({ word, count }))
}

/** The task title that was moved most often. */
export function mostMoved(tasks: Task[]) {
  const top = topBy(tasks.filter((t) => t.status === 'moved').map((t) => t.title))
  return top && { title: top.key, count: top.count }
}

function topBy(keys: string[]) {
  const counts = new Map<string, number>()
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1)
  let best: { key: string; count: number } | null = null
  for (const [key, count] of counts) if (!best || count > best.count) best = { key, count }
  return best
}

const argmax = (values: number[]) => (Math.max(...values) > 0 ? values.indexOf(Math.max(...values)) : null)

/** Everything the recap cards show for [from, to]. `prevRate` = rate of the previous period, for ↑/↓. */
export function recap(
  tasks: Task[],
  goals: Goal[],
  from: string,
  to: string,
  prevRate: number | null,
  wordCount = 10,
) {
  const inPeriod = periodTasks(tasks, from, to)
  const rate = completionRate(inPeriod)
  const days = new Map([...dailyDone(inPeriod)].filter(([d]) => d >= from && d <= to))
  const best = topBy([...days].flatMap(([d, n]) => Array<string>(n).fill(d)))
  const created = tasks.filter((t) => {
    const d = berlinToday(new Date(t.created_at))
    return d >= from && d <= to
  }).length
  const periodGoals = goals.filter((g) => g.month >= from && g.month <= to)
  return {
    created,
    rate,
    rateChange: rate.rate !== null && prevRate !== null ? rate.rate - prevRate : null,
    goalsDone: periodGoals.filter((g) => g.status === 'done'),
    goalsTotal: periodGoals.length,
    bestDay: best && { date: best.key, count: best.count },
    bestWeekday: argmax(byWeekday(inPeriod)),
    bestHour: argmax(byHour(inPeriod)),
    longestStreak: streaks(days, to).longest,
    activeDays: days.size,
    words: topWords(
      inPeriod.map((t) => t.title),
      wordCount,
    ),
    mostMoved: mostMoved(inPeriod),
  }
}

/** Per-month numbers of a year plus best/weakest months (months without planned tasks are skipped). */
export function yearByMonth(tasks: Task[], year: string) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}-01`
    const inMonth = periodTasks(tasks, month, addDays(addMonths(month, 1), -1))
    const r = completionRate(inMonth)
    return { month, rate: r.rate, done: r.done, planned: inMonth.length }
  })
  const active = months.filter((m) => m.planned > 0)
  const pick = (better: (a: (typeof months)[0], b: (typeof months)[0]) => boolean) =>
    active.reduce<(typeof months)[0] | null>((best, m) => (!best || better(m, best) ? m : best), null)
  return {
    months,
    bestByRate: pick((a, b) => (a.rate ?? 0) > (b.rate ?? 0)),
    worstByRate: pick((a, b) => (a.rate ?? 0) < (b.rate ?? 0)),
    bestByCount: pick((a, b) => a.done > b.done),
    worstByCount: pick((a, b) => a.done < b.done),
  }
}
