// Recurring tasks: rules in `recurring_tasks`, concrete tasks created for today / this week on demand.
// Missed past days are not back-filled (they would show up as failures in the stats).
import type { RecurringTask, Task } from '../types'
import { monday, weekdayIndex } from './dates'
import { isNetworkMessage, write } from './offline'
import { supabase } from './supabase'

/** Task rows still missing for today (day rules) and this week (week rules). Pure. */
export function dueInstances(rules: RecurringTask[], existing: Task[], today: string) {
  const week = monday(today)
  const isoDay = weekdayIndex(today) + 1
  const has = (r: RecurringTask) =>
    existing.some(
      (t) => t.recurring_id === r.id && (r.level === 'day' ? t.planned_date === today : t.planned_week === week),
    )
  return rules
    .filter((r) => r.active && r.start_date <= today && !has(r))
    .filter((r) => r.level === 'week' || r.weekdays.length === 0 || r.weekdays.includes(isoDay))
    .map((r) => ({
      title: r.title,
      level: r.level,
      goal_id: r.goal_id,
      tag_ids: r.tag_ids,
      recurring_id: r.id,
      ...(r.level === 'day' ? { planned_date: today } : { planned_week: week }),
    }))
}

let doneFor = '' // checked once per day and session; force after a rule changed

/** Creates missing instances. Silently does nothing offline; another device winning the race is fine. */
export async function ensureRecurring(today: string, force = false) {
  if (doneFor === today && !force) return
  const rules = await supabase.from('recurring_tasks').select('*').eq('active', true)
  if (rules.error) return
  doneFor = today
  if (rules.data.length === 0) return
  const existing = await supabase
    .from('tasks')
    .select('*')
    .not('recurring_id', 'is', null)
    .or(`planned_date.eq.${today},planned_week.eq.${monday(today)}`)
  if (existing.error) return
  const rows = dueInstances(rules.data as RecurringTask[], existing.data as Task[], today)
  if (rows.length === 0) return
  const { error } = await write({ table: 'tasks', kind: 'insert', rows: rows.map((r) => ({ id: crypto.randomUUID(), ...r })) })
  // duplicate key = the other device created them a moment ago
  if (error && !/duplicate key/i.test(error.message) && !isNetworkMessage(error.message)) console.error(error.message)
}
