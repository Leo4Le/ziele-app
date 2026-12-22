// Streaks, records and badges – computed from tasks/goals (pure). Earned moments are stored as
// rows in achievement_events (key = what + when), so every device knows what was celebrated.
import type { Goal, Task } from '../types'
import { addDays, berlinDateHour, berlinToday, isoWeek, monday, shortDate } from './dates'
import { dailyDone, streaks } from './stats'

export interface AchievementEvent {
  key: string // unique per user, e.g. 'week-10:2026-12-21'
  kind: string // badge id, e.g. 'week-10'
  value?: number
  label?: string // shown in the celebration only (e.g. the goal's title), not stored
  when?: string // Berlin date the moment belongs to; older ones are stored silently (see celebrateNow)
}

// ---------- streaks ----------

/** Normal streak: consecutive days with ≥ 1 completed task (today may still be empty). */
export const doneStreaks = (tasks: Task[], today: string) => streaks(dailyDone(tasks), today)

/**
 * Perfect streak: consecutive days on which every day task of the day was done. A task moved away
 * from the day makes it imperfect, dropped ones don't count, days without day tasks are skipped.
 * Today only counts once it is perfect.
 */
export function perfectStreaks(tasks: Task[], today: string) {
  const byDay = dayTasksByDate(tasks)
  const days = [...byDay.keys()].filter((d) => d <= today).sort()
  const perfect = (d: string) => byDay.get(d)!.every((t) => t.status === 'done')
  let longest = 0
  let run = 0
  for (const d of days) {
    if (perfect(d)) longest = Math.max(longest, ++run)
    else if (d !== today) run = 0
  }
  let current = 0
  for (const d of [...days].reverse()) {
    if (perfect(d)) current++
    else if (d === today) continue // today not finished yet
    else break
  }
  return { current, longest }
}

/** Day tasks per planned date, without dropped ones (they don't count either way). */
function dayTasksByDate(tasks: Task[]) {
  const byDay = new Map<string, Task[]>()
  for (const t of tasks) {
    if (t.level !== 'day' || !t.planned_date || t.status === 'dropped') continue
    byDay.set(t.planned_date, [...(byDay.get(t.planned_date) ?? []), t])
  }
  return byDay
}

/** Flame size/colour step for a streak length: 0 none, 1 (1–2), 2 (3–6), 3 (7–13), 4 (14–29), 5 (30+). */
export const flameLevel = (days: number) => (days >= 30 ? 5 : days >= 14 ? 4 : days >= 7 ? 3 : days >= 3 ? 2 : days >= 1 ? 1 : 0)

// ---------- weeks ----------

/** Completed tasks per ISO week (Monday), by the Berlin date they were ticked off. */
export function doneByWeek(tasks: Task[]) {
  const m = new Map<string, number>()
  for (const t of tasks) {
    if (t.status !== 'done' || !t.completed_at) continue
    const w = monday(berlinDateHour(t.completed_at).date)
    m.set(w, (m.get(w) ?? 0) + 1)
  }
  return m
}

/** Week with the most completions (earliest wins a tie). */
export function bestWeek(tasks: Task[]) {
  let best: { week: string; count: number } | null = null
  for (const [week, count] of [...doneByWeek(tasks)].sort(([a], [b]) => a.localeCompare(b))) {
    if (!best || count > best.count) best = { week, count }
  }
  return best
}

/** Runs of consecutive days ('YYYY-MM-DD', any order). */
export function streakRuns(days: string[]) {
  const sorted = [...new Set(days)].sort()
  const runs: { start: string; length: number }[] = []
  for (const d of sorted) {
    const last = runs[runs.length - 1]
    if (last && addDays(last.start, last.length) === d) last.length++
    else runs.push({ start: d, length: 1 })
  }
  return runs
}

// ---------- events ----------

/** Every moment the data says was earned. Deterministic keys, so storing them is idempotent. */
export function desiredEvents(tasks: Task[], goals: Goal[]): AchievementEvent[] {
  const out: AchievementEvent[] = []
  const done = tasks.filter((t) => t.status === 'done' && t.completed_at)
  const once = (kind: string, ok: boolean, value?: number) => ok && out.push({ key: kind, kind, value })

  once('first', done.length >= 1)
  for (const n of [10, 50, 100]) once(`total-${n}`, done.length >= n, n)
  once('goal-1', goals.some((g) => g.status === 'done'))
  const hours = done.map((t) => berlinDateHour(t.completed_at!).hour)
  once('early-bird', hours.some((h) => h >= 4 && h < 7))
  once('night-owl', hours.some((h) => h >= 23))
  // top 3: a day whose three priority-1 day tasks were all done
  const tops = new Map<string, Task[]>()
  for (const t of tasks) if (t.priority === 1 && t.level === 'day' && t.planned_date && t.status !== 'dropped') tops.set(t.planned_date, [...(tops.get(t.planned_date) ?? []), t])
  once('top-3', [...tops.values()].some((d) => d.length >= 3 && d.every((t) => t.status === 'done')))

  // per week (by completion date)
  const weeks = [...doneByWeek(tasks)].sort(([a], [b]) => a.localeCompare(b))
  let record = 0
  for (const [week, count] of weeks) {
    out.push({ key: `week-first:${week}`, kind: 'week-first' })
    if (count >= 10) out.push({ key: `week-10:${week}`, kind: 'week-10', value: count })
    if (record > 0 && count > record) out.push({ key: `best-week:${week}`, kind: 'best-week', value: count })
    record = Math.max(record, count)
  }

  // all week tasks of a planned week done; a moved one prevents it, dropped ones don't count
  const planned = new Map<string, Task[]>()
  for (const t of tasks) if (t.level === 'week' && t.planned_week && t.status !== 'dropped') planned.set(t.planned_week, [...(planned.get(t.planned_week) ?? []), t])
  for (const [week, list] of planned) {
    if (list.every((t) => t.status === 'done')) out.push({ key: `week-all:${week}`, kind: 'week-all', value: list.length, when: addDays(week, 6) })
  }

  // a day on which every day task was done (same rule as the perfect streak)
  for (const [date, list] of dayTasksByDate(tasks)) {
    if (list.every((t) => t.status === 'done')) out.push({ key: `day-all:${date}`, kind: 'day-all', value: list.length, when: date })
  }

  // every finished monthly goal (the 'goal-1' badge above only counts the first)
  for (const g of goals) {
    if (g.status === 'done' && g.completed_at)
      out.push({ key: `goal-done:${g.id}`, kind: 'goal-done', label: g.title, when: berlinDateHour(g.completed_at).date })
  }

  // streak of 7: +1 for every full 7 days of a run
  for (const run of streakRuns([...dailyDone(tasks).keys()])) {
    for (let k = 1; k <= Math.floor(run.length / 7); k++) out.push({ key: `streak-7:${run.start}:${k}`, kind: 'streak-7', value: k * 7 })
  }
  return out
}

// ---------- badges ----------

export interface Badge {
  kind: string
  title: string
  how: string // shown while locked
  repeatable?: boolean
}

export const BADGES: Badge[] = [
  { kind: 'first', title: 'Der Anfang', how: 'Erste Aufgabe erledigen' },
  { kind: 'total-10', title: 'In Fahrt', how: '10 Aufgaben erledigen' },
  { kind: 'total-50', title: 'Fünfzig', how: '50 Aufgaben erledigen' },
  { kind: 'total-100', title: 'Hundert', how: '100 Aufgaben erledigen' },
  { kind: 'week-first', title: 'Wochenstart', how: 'In einer Woche die erste Aufgabe erledigen', repeatable: true },
  { kind: 'week-10', title: 'Starke Woche', how: 'Mindestens 10 Aufgaben in einer Woche erledigen', repeatable: true },
  { kind: 'week-all', title: 'Woche fertig', how: 'Alle Wochenaufgaben einer Woche erledigen (keine verschoben)', repeatable: true },
  { kind: 'streak-7', title: '7-Tage-Streak', how: '7 Tage am Stück etwas erledigen (je 7 weitere Tage +1)', repeatable: true },
  { kind: 'best-week', title: 'Neuer Wochenrekord', how: 'Mehr Aufgaben in einer Woche erledigen als in jeder Woche davor', repeatable: true },
  { kind: 'goal-1', title: 'Ziel erreicht', how: 'Ein Monatsziel als erledigt markieren' },
  { kind: 'top-3', title: 'Top 3 geschafft', how: 'Alle drei Top-Aufgaben eines Tages erledigen' },
  { kind: 'early-bird', title: 'Frühaufsteher', how: 'Zwischen 4 und 7 Uhr etwas erledigen' },
  { kind: 'night-owl', title: 'Nachteule', how: 'Nach 23 Uhr etwas erledigen' },
]

/** Big moments get the large celebration. */
export const BIG = ['day-all', 'week-all', 'goal-done']

/** Celebrate only what belongs to yesterday or later; older moments (e.g. right after an update) are stored silently. */
export const celebrateNow = (e: AchievementEvent, today: string) => !e.when || e.when >= addDays(today, -1)

/** The celebration text for a freshly earned event. */
export function celebrate(e: AchievementEvent) {
  const week = e.key.split(':')[1]
  switch (e.kind) {
    case 'first':
      return 'Glückwunsch, deine erste Aufgabe ist geschafft!'
    case 'week-first':
      return 'Glückwunsch, erste Aufgabe diese Woche geschafft!'
    case 'week-10':
      return `Starke Woche: schon ${e.value} Aufgaben erledigt!`
    case 'week-all':
      return 'Woche geschafft! Alle Wochenaufgaben erledigt.'
    case 'day-all':
      return e.when === berlinToday() ? 'Tag geschafft! Alles für heute erledigt.' : `Tag geschafft! Alles für den ${shortDate(e.when!)} erledigt.`
    case 'goal-done':
      return `Monatsziel erreicht: ${e.label}!`
    case 'streak-7':
      return `${e.value} Tage am Stück – weiter so!`
    case 'best-week':
      return `Neuer Rekord: KW ${isoWeek(week)} mit ${e.value} erledigten Aufgaben!`
    default: {
      const b = BADGES.find((x) => x.kind === e.kind)
      return b ? `Abzeichen freigeschaltet: ${b.title}` : 'Neues Abzeichen!'
    }
  }
}
