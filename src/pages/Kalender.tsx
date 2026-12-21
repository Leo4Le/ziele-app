import { useCallback, useEffect, useState } from 'react'
import { PeriodNav } from '../components/Controls'
import TaskList, { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { addDays, addMonths, berlinToday, monday, monthEnd, monthLabel, monthStart, shortDate } from '../lib/dates'
import { cachedRows } from '../lib/offline'
import { supabase } from '../lib/supabase'
import { removeOp, toggleOp } from '../lib/tasks'
import type { Task } from '../types'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Month grid of day tasks; tap a day to see and tick its tasks. */
export default function Kalender() {
  const today = berlinToday()
  const [month, setMonth] = useState(() => monthStart(today))
  const [selected, setSelected] = useState(today)
  const [tasks, setTasks] = useState<Task[]>([])
  // grid: full weeks around the month
  const first = monday(month)
  const last = addDays(monday(monthEnd(month)), 6)

  const load = useCallback(async () => {
    const r = await cachedRows<Task>(
      `kalender:${first}`,
      'tasks',
      supabase
        .from('tasks')
        .select('*')
        .eq('level', 'day')
        .gte('planned_date', first)
        .lte('planned_date', last)
        .in('status', ['open', 'done'])
        .order('created_at'),
      (t) => t.level === 'day' && t.planned_date! >= first && t.planned_date! <= last && ['open', 'done'].includes(t.status),
    )
    if (!r.error) setTasks(r.data)
    return r
  }, [first, last])
  const { busy, error, run, reload } = useRunner(load)
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void reload()
  }, [reload])

  const days: string[] = []
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d)
  const on = (d: string) => tasks.filter((t) => t.planned_date === d)

  return (
    <div className="flex flex-col gap-4">
      <PeriodNav
        prevLabel="Vorheriger Monat"
        nextLabel="Nächster Monat"
        onPrev={() => setMonth(addMonths(month, -1))}
        onNext={() => setMonth(addMonths(month, 1))}
      >
        <h1 className="text-2xl font-bold">{monthLabel(month)}</h1>
      </PeriodNav>
      <ErrorBox error={error} />

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md bg-gray-200 text-xs dark:bg-gray-800">
        {WEEKDAYS.map((w) => (
          <div key={w} className="bg-gray-50 py-1 text-center font-semibold dark:bg-gray-900">
            {w}
          </div>
        ))}
        {days.map((d) => {
          const list = on(d)
          const done = list.filter((t) => t.status === 'done').length
          return (
            <button
              key={d}
              onClick={() => setSelected(d)}
              aria-pressed={d === selected}
              aria-label={`${shortDate(d)}: ${list.length} Aufgaben, ${done} erledigt`}
              className={`flex min-h-16 flex-col items-stretch gap-0.5 bg-white p-1 text-left md:min-h-24 dark:bg-gray-950 ${d.slice(0, 7) !== month.slice(0, 7) ? 'opacity-40' : ''} ${d === selected ? 'ring-2 ring-blue-600 ring-inset' : ''}`}
            >
              <span className={`self-start rounded-full px-1 ${d === today ? 'bg-blue-600 font-bold text-white' : ''}`}>
                {Number(d.slice(8))}
              </span>
              {list.slice(0, 2).map((t) => (
                <span key={t.id} className={`truncate ${t.status === 'done' ? 'text-gray-400 line-through' : ''}`}>
                  {t.title}
                </span>
              ))}
              {list.length > 2 && <span className="text-gray-500">+{list.length - 2}</span>}
            </button>
          )
        })}
      </div>

      <section>
        <h2 className="mb-1 font-semibold">{shortDate(selected)}</h2>
        <TaskList
          tasks={on(selected)}
          busy={busy}
          onToggle={(t) => void run(toggleOp(t))}
          onRemove={(t) => void run(removeOp(t))}
          empty="Keine Aufgaben an diesem Tag."
        />
      </section>
    </div>
  )
}
