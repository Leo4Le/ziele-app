import { useCallback, useEffect, useState } from 'react'
import { CardStack, RecapCards } from '../components/RecapCards'
import { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { addDays, addMonths, berlinToday, monday, monthLabel, monthStart } from '../lib/dates'
import { cachedRows } from '../lib/offline'
import { recap } from '../lib/recap'
import { completionRate, periodTasks } from '../lib/stats'
import { fetchAll, supabase } from '../lib/supabase'
import type { Goal, Task } from '../types'

/** Tasks planned in [from, to] (day tasks by date, week tasks by their Monday) and goals of those months. */
const loadRange = (key: string, from: string, to: string) =>
  Promise.all([
    cachedRows<Task>(
      `rueckblick:${key}`,
      'tasks',
      fetchAll<Task>((a, b) =>
        supabase
          .from('tasks')
          .select('*')
          .or(
            `and(planned_date.gte.${from},planned_date.lte.${to}),and(planned_week.gte.${monday(from)},planned_week.lte.${to})`,
          )
          .order('id')
          .range(a, b),
      ),
    ),
    cachedRows<Goal>(
      `rueckblick:goals:${key}`,
      'goals',
      supabase.from('goals').select('*').gte('month', from).lte('month', to).order('created_at'),
      (g) => g.month >= from && g.month <= to,
    ),
  ])

const monthEnd = (month: string) => addDays(addMonths(month, 1), -1)

export default function Rueckblick() {
  const [today] = useState(berlinToday)
  const lastMonth = addMonths(monthStart(today), -1)
  const [month, setMonth] = useState(lastMonth)
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])

  const load = useCallback(async () => {
    // previous month too, for the ↑/↓ comparison
    const [t, g] = await loadRange(`month:${month}`, addMonths(month, -1), monthEnd(month))
    if (!t.error && !g.error) {
      setTasks(t.data)
      setGoals(g.data)
    }
    return t.error ? t : g
  }, [month])
  const { error, reload } = useRunner(load)

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void reload()
  }, [reload])

  const prev = addMonths(month, -1)
  const prevRate = completionRate(periodTasks(tasks, prev, monthEnd(prev))).rate
  const r = recap(tasks, goals, month, monthEnd(month), prevRate)

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Rückblick</h1>
      <ErrorBox error={error} />
      <div className="flex items-center justify-between">
        <button aria-label="Vorheriger Monat" onClick={() => setMonth(addMonths(month, -1))} className="px-3 text-xl">
          ‹
        </button>
        <h2 className="text-lg font-semibold">Dein {monthLabel(month)}</h2>
        <button
          aria-label="Nächster Monat"
          disabled={month >= lastMonth}
          onClick={() => setMonth(addMonths(month, 1))}
          className="px-3 text-xl disabled:opacity-30"
        >
          ›
        </button>
      </div>
      <CardStack>
        <RecapCards r={r} prevLabel={monthLabel(prev).split(' ')[0]} />
      </CardStack>
    </div>
  )
}
