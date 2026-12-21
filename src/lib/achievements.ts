// Badges computed from existing data (nothing stored). Pure, tested in achievements.test.ts.
import type { Goal, Task } from '../types'
import { berlinDateHour } from './dates'
import { dailyDone, streaks } from './stats'

export interface Achievement {
  id: string
  icon: string
  title: string
  description: string
  earned: boolean
  progress: number // 0…1 towards earning it
}

const count = (n: number, goal: number) => ({ earned: n >= goal, progress: Math.min(1, n / goal) })
const flag = (earned: boolean) => ({ earned, progress: earned ? 1 : 0 })

/** Days on which every (non-moved) day task of a kind was done, with at least `min` of them. */
function fullDays(tasks: Task[], min: number) {
  const byDay = new Map<string, Task[]>()
  for (const t of tasks) {
    if (t.level !== 'day' || t.status === 'moved' || !t.planned_date) continue
    byDay.set(t.planned_date, [...(byDay.get(t.planned_date) ?? []), t])
  }
  return [...byDay.values()].filter((day) => day.length >= min && day.every((t) => t.status === 'done')).length
}

export function achievements(tasks: Task[], goals: Goal[], today: string): Achievement[] {
  const done = tasks.filter((t) => t.status === 'done' && t.completed_at)
  const hours = done.map((t) => berlinDateHour(t.completed_at!).hour)
  const longest = streaks(dailyDone(tasks), today).longest
  const goalsDone = goals.filter((g) => g.status === 'done').length
  const top = tasks.filter((t) => t.priority === 1)

  return [
    { id: 'done-1', icon: '✅', title: 'Der Anfang', description: 'Erste Aufgabe erledigt', ...count(done.length, 1) },
    { id: 'done-10', icon: '🔟', title: 'In Fahrt', description: '10 Aufgaben erledigt', ...count(done.length, 10) },
    { id: 'done-100', icon: '💯', title: 'Hundert', description: '100 Aufgaben erledigt', ...count(done.length, 100) },
    { id: 'done-500', icon: '🏆', title: 'Maschine', description: '500 Aufgaben erledigt', ...count(done.length, 500) },
    { id: 'streak-3', icon: '🔥', title: 'Dranbleiben', description: '3 Tage am Stück etwas erledigt', ...count(longest, 3) },
    { id: 'streak-7', icon: '📆', title: 'Eine Woche', description: '7 Tage am Stück etwas erledigt', ...count(longest, 7) },
    { id: 'streak-30', icon: '🌟', title: 'Ein Monat', description: '30 Tage am Stück etwas erledigt', ...count(longest, 30) },
    { id: 'goal-1', icon: '🎯', title: 'Ziel erreicht', description: 'Erstes Monatsziel erreicht', ...count(goalsDone, 1) },
    { id: 'goal-10', icon: '🏔️', title: 'Zielstrebig', description: '10 Monatsziele erreicht', ...count(goalsDone, 10) },
    {
      id: 'perfect-day',
      icon: '✨',
      title: 'Perfekter Tag',
      description: 'Alle Tagesaufgaben eines Tages erledigt (mind. 3)',
      ...flag(fullDays(tasks, 3) > 0),
    },
    { id: 'top-3', icon: '⭐', title: 'Top 3 geschafft', description: 'Alle drei Top-Aufgaben eines Tages erledigt', ...flag(fullDays(top, 3) > 0) },
    { id: 'early-bird', icon: '🌅', title: 'Frühaufsteher', description: 'Zwischen 4 und 7 Uhr etwas erledigt', ...flag(hours.some((h) => h >= 4 && h < 7)) },
    { id: 'night-owl', icon: '🦉', title: 'Nachteule', description: 'Nach 23 Uhr etwas erledigt', ...flag(hours.some((h) => h >= 23)) },
  ]
}
