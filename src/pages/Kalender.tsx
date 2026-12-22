import { useCallback, useState } from 'react'
import { PeriodNav } from '../components/Controls'
import TaskList, { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { accountStart } from '../lib/account'
import { addDays, addMonths, berlinToday, isoWeek, monday, monthEnd, monthLabel, monthStart, shortDate } from '../lib/dates'
import { cachedRows } from '../lib/offline'
import { supabase } from '../lib/supabase'
import { removeOp, toggleOp } from '../lib/tasks'
import type { Goal, Task } from '../types'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

// One colour per level; the legend names them, so colour is never the only hint.
const CHIP = {
  day: 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100',
  week: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  goal: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100',
}
const DOT = { day: 'bg-blue-500', week: 'bg-amber-400', goal: 'bg-red-500' }
const LEGEND = [
  ['day', 'Tagesaufgabe'],
  ['week', 'Wochenaufgabe'],
  ['goal', 'Monatsziel'],
] as const

/** Month grid of day tasks; tap a day to see and tick its tasks. */
export default function Kalender() {
  const today = berlinToday()
  const [month, setMonth] = useState(() => monthStart(today))
  const [selected, setSelected] = useState(today)
  const [tasks, setTasks] = useState<Task[]>([])
  const [weekTasks, setWeekTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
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
    const [w, g] = await Promise.all([
      cachedRows<Task>(
        `kalender:week:${first}`,
        'tasks',
        supabase
          .from('tasks')
          .select('*')
          .eq('level', 'week')
          .gte('planned_week', first)
          .lte('planned_week', last)
          .in('status', ['open', 'done'])
          .order('created_at'),
        (t) => t.level === 'week' && t.planned_week! >= first && t.planned_week! <= last && ['open', 'done'].includes(t.status),
      ),
      cachedRows<Goal>(
        `kalender:goals:${month}`,
        'goals',
        supabase.from('goals').select('*').eq('month', month).neq('status', 'dropped').order('created_at'),
        (x) => x.month === month && x.status !== 'dropped',
      ),
    ])
    const failed = [r, w, g].find((x) => x.error)
    if (failed) return failed
    setTasks(r.data)
    setWeekTasks(w.data)
    setGoals(g.data)
    return { error: null }
  }, [first, last, month])
  const { busy, error, run } = useRunner(load)

  const days: string[] = []
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d)
  const on = (d: string) => tasks.filter((t) => t.planned_date === d)
  const ofWeek = (d: string) => weekTasks.filter((t) => t.planned_week === monday(d))
  const chip = 'truncate rounded px-0.5'

  return (
    <div className="flex flex-col gap-4">
      <PeriodNav
        prevLabel="Vorheriger Monat"
        nextLabel="Nächster Monat"
        onPrev={() => setMonth(addMonths(month, -1))}
        prevDisabled={month <= monthStart(accountStart() || month)}
        onNext={() => setMonth(addMonths(month, 1))}
      >
        <h1 className="text-2xl font-bold">{monthLabel(month)}</h1>
      </PeriodNav>
      <ErrorBox error={error} />

      <ul aria-label="Legende" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-400">
        {LEGEND.map(([k, label]) => (
          <li key={k} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2.5 rounded-sm ${DOT[k]}`} />
            {label}
          </li>
        ))}
      </ul>

      {goals.length > 0 && (
        <ul aria-label="Monatsziele" className="flex flex-wrap gap-1.5 text-sm">
          {goals.map((g) => (
            <li key={g.id} className={`rounded-md px-2 py-0.5 ${CHIP.goal} ${g.status === 'done' ? 'line-through opacity-70' : ''}`}>
              {g.title}
            </li>
          ))}
        </ul>
      )}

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
              aria-label={`${shortDate(d)}: ${list.length} Aufgaben, ${done} erledigt${d === monday(d) && ofWeek(d).length ? `, ${ofWeek(d).length} Wochenaufgaben` : ''}`}
              className={`flex min-h-16 flex-col items-stretch gap-0.5 bg-white p-1 text-left md:min-h-24 dark:bg-gray-950 ${d.slice(0, 7) !== month.slice(0, 7) ? 'opacity-40' : ''} ${d === selected ? 'ring-2 ring-blue-600 ring-inset' : ''}`}
            >
              <span className={`self-start rounded-full px-1 ${d === today ? 'bg-blue-600 font-bold text-white' : ''}`}>
                {Number(d.slice(8))}
              </span>
              {d === monday(d) && ofWeek(d).length > 0 && (
                <span className={`${chip} ${CHIP.week}`} title="Wochenaufgaben dieser Woche">
                  {ofWeek(d).length} W
                </span>
              )}
              {list.slice(0, 2).map((t) => (
                <span key={t.id} className={`${chip} ${CHIP.day} ${t.status === 'done' ? 'line-through opacity-60' : ''}`}>
                  {t.title}
                </span>
              ))}
              {list.length > 2 && <span className="text-gray-500">+{list.length - 2}</span>}
            </button>
          )
        })}
      </div>

      <section>
        <h2 className="mb-1 flex items-center gap-1.5 font-semibold">
          <span aria-hidden="true" className={`size-2.5 rounded-sm ${DOT.day}`} />
          {shortDate(selected)}
        </h2>
        <TaskList
          tasks={on(selected)}
          busy={busy}
          onToggle={(t) => void run(toggleOp(t))}
          onRemove={(t) => void run(removeOp(t))}
          empty="Keine Aufgaben an diesem Tag."
        />
      </section>
      {ofWeek(selected).length > 0 && (
        <section>
          <h2 className="mb-1 flex items-center gap-1.5 font-semibold">
            <span aria-hidden="true" className={`size-2.5 rounded-sm ${DOT.week}`} />
            Wochenaufgaben KW {isoWeek(monday(selected))}
          </h2>
          <TaskList
            tasks={ofWeek(selected)}
            busy={busy}
            onToggle={(t) => void run(toggleOp(t))}
            onRemove={(t) => void run(removeOp(t))}
          />
        </section>
      )}
    </div>
  )
}
