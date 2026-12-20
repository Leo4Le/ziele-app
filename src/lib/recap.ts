// Monthly recap / year review: pure functions over loaded tasks and goals.
import type { Goal, Task } from '../types'
import { berlinToday } from './dates'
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
export function recap(tasks: Task[], goals: Goal[], from: string, to: string, prevRate: number | null) {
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
      10,
    ),
    mostMoved: mostMoved(inPeriod),
  }
}
