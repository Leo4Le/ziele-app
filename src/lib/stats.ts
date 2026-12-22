// Pure functions: tasks/goals in, numbers out. Tested in stats.test.ts.
// Dates are 'YYYY-MM-DD' strings (Europe/Berlin), ranges inclusive.
import type { Goal, Tag, Task } from '../types'
import { addDays, addMonths, berlinDateHour, monday, monthEnd, monthStart, weekdayIndex } from './dates'

/** Progress of a monthly goal from its linked week tasks (moved ones live on as their copy). */
export function goalProgress(goal: Goal, tasks: Task[]) {
  // week tasks + day tasks linked directly to the goal; a day task under a week task is already
  // counted through that week task. Moved ones live on as their copy; dropped ones are neither done nor missed.
  const linked = tasks.filter(
    (t) => t.goal_id === goal.id && (t.level === 'week' || !t.parent_task_id) && (t.status === 'open' || t.status === 'done'),
  )
  const done = linked.filter((t) => t.status === 'done').length
  const total = linked.length
  const percent = goal.status === 'done' ? 100 : total ? Math.round((done / total) * 100) : 0
  return { done, total, percent }
}

/** The date a task was planned for: its day, or the Monday of its week. */
export const plannedOn = (t: Task) => (t.level === 'day' ? t.planned_date : t.planned_week) ?? ''

/** Tasks planned within [from, to]. */
export const periodTasks = (tasks: Task[], from: string, to: string) =>
  tasks.filter((t) => plannedOn(t) >= from && plannedOn(t) <= to)

/** Umsetzungsquote = done / (done + open). Moved and dropped tasks are not failures; reported separately. */
export function completionRate(tasks: Task[]) {
  const count = (s: Task['status']) => tasks.filter((t) => t.status === s).length
  const done = count('done')
  const open = count('open')
  const dropped = count('dropped')
  const moved = count('moved')
  const counted = done + open
  return {
    done,
    open,
    dropped,
    moved,
    total: tasks.length,
    rate: counted ? done / counted : null,
    movedRate: tasks.length ? moved / tasks.length : null,
  }
}

/** Completion rate per ISO week (Monday) within [from, to]. */
export function weeklyRates(tasks: Task[], from: string, to: string) {
  const result: { week: string; rate: number | null }[] = []
  for (let week = monday(from); week <= to; week = addDays(week, 7)) {
    result.push({ week, rate: completionRate(periodTasks(tasks, week, addDays(week, 6))).rate })
  }
  return result
}

const completed = (tasks: Task[]) =>
  tasks.filter((t) => t.status === 'done' && t.completed_at).map((t) => berlinDateHour(t.completed_at!))

/** Done tasks per Berlin calendar day of completion. */
export function dailyDone(tasks: Task[]) {
  const map = new Map<string, number>()
  for (const { date } of completed(tasks)) map.set(date, (map.get(date) ?? 0) + 1)
  return map
}

/** Done tasks per weekday of completion, Monday first. */
export function byWeekday(tasks: Task[]) {
  const counts = Array<number>(7).fill(0)
  for (const { date } of completed(tasks)) counts[weekdayIndex(date)]++
  return counts
}

/** Done tasks per hour of completion (0–23, Berlin). */
export function byHour(tasks: Task[]) {
  const counts = Array<number>(24).fill(0)
  for (const { hour } of completed(tasks)) counts[hour]++
  return counts
}

/** Streaks of days with ≥1 done task. The current streak may end yesterday, since today isn't over. */
export function streaks(days: Map<string, number>, today: string) {
  const sorted = [...days.keys()].filter((d) => days.get(d)! > 0).sort()
  let longest = 0
  let run = 0
  let prev = ''
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = d
  }
  let current = 0
  let day = days.get(today) ? today : addDays(today, -1)
  while (days.get(day)) {
    current++
    day = addDays(day, -1)
  }
  return { current, longest }
}

export type PeriodKind = 'week' | 'month' | '3months' | 'year'

/** Inclusive date range for a period containing `today`. */
export function periodRange(kind: PeriodKind, today: string) {
  const month = monthStart(today)
  switch (kind) {
    case 'week':
      return { from: monday(today), to: addDays(monday(today), 6) }
    case 'month':
      return { from: month, to: monthEnd(month) }
    case '3months':
      return { from: addMonths(month, -2), to: monthEnd(month) }
    case 'year':
      return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` }
  }
}

/**
 * Forecast for a goal of the running month: compares progress with the share of the month that has passed
 * and projects the done count to month end at the current pace. null for past/future months or no tasks.
 */
export function goalForecast(p: { done: number; total: number; percent: number }, month: string, today: string) {
  const end = monthEnd(month)
  if (p.total === 0 || today < month || today > end) return null
  const days = Number(end.slice(8))
  const elapsed = Number(today.slice(8)) / days
  const timePercent = Math.round(elapsed * 100)
  const projected = Math.min(p.total, Math.round(p.done / elapsed))
  // ±10 points around the time line counts as on track
  const status = p.percent >= timePercent + 10 ? 'ahead' : p.percent >= timePercent - 10 ? 'on-track' : 'behind'
  return { timePercent, projected, status: status as 'ahead' | 'on-track' | 'behind' }
}

/**
 * Aufschiebe-Index: average number of moves per task. A moved task points to its copy (moved_to_id);
 * each chain ends at a non-moved task or leaves the loaded set. null if there is nothing to count.
 */
export function procrastinationIndex(tasks: Task[]) {
  const moved = tasks.filter((t) => t.status === 'moved').length
  // Chains = tasks that are not moves (chain ends) + moves whose copy is not loaded (chain leaves the set).
  const ids = new Set(tasks.map((t) => t.id))
  const ends = tasks.filter((t) => t.status !== 'moved').length
  const escaped = tasks.filter((t) => t.status === 'moved' && t.moved_to_id && !ids.has(t.moved_to_id)).length
  const chains = ends + escaped
  return chains ? moved / chains : null
}

/** Completion rate per tag (tasks may have several tags); tags without tasks are left out. */
export function rateByTag(tasks: Task[], tags: Tag[]) {
  return tags
    .map((tag) => ({ tag, rate: completionRate(tasks.filter((t) => t.tag_ids?.includes(tag.id))) }))
    .filter((r) => r.rate.total > 0)
}

/** A past week at a glance: tasks by outcome; moved and dropped are listed but not counted as missed. */
export function weekReview(tasks: Task[]) {
  const by = (s: Task['status']) => tasks.filter((t) => t.status === s)
  const done = by('done')
  const open = by('open')
  return { done, open, moved: by('moved'), dropped: by('dropped'), summary: `${done.length} von ${done.length + open.length} erledigt` }
}
