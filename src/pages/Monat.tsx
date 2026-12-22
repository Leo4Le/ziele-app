import { CalendarDays, Check } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { PeriodNav } from '../components/Controls'
import { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { accountStart } from '../lib/account'
import { addMonths, berlinToday, isoWeek, monthLabel, monthStart, shortDate } from '../lib/dates'
import { goalForecast, goalProgress } from '../lib/stats'
import { cachedRows, write } from '../lib/offline'
import { openFirst } from '../lib/tasks'
import { supabase } from '../lib/supabase'
import type { Goal, GoalStatus, Task } from '../types'

const forecastText = { ahead: 'Vor dem Plan', 'on-track': 'Auf Kurs', behind: 'Hinter dem Plan' }
const forecastStyle = {
  ahead: 'text-green-700 dark:text-green-400',
  'on-track': 'text-gray-600 dark:text-gray-400',
  behind: 'text-amber-700 dark:text-amber-400',
}

export default function Monat() {
  const [month, setMonth] = useState(() => monthStart(berlinToday()))
  const [goals, setGoals] = useState<Goal[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [title, setTitle] = useState('')

  const load = useCallback(async () => {
    const g = await cachedRows<Goal>(
      `monat:${month}`,
      'goals',
      supabase.from('goals').select('*').eq('month', month).order('created_at'),
      (r) => r.month === month,
    )
    if (g.error) return g
    const ids = g.data.map((x) => x.id)
    const t = await cachedRows<Task>(
      `monat:tasks:${month}`,
      'tasks',
      ids.length
        ? supabase.from('tasks').select('*').in('goal_id', ids).order('planned_week').order('planned_date')
        : Promise.resolve({ data: [], error: null }),
      (r) => ids.includes(r.goal_id ?? ''),
    )
    if (!t.error) {
      setGoals(g.data)
      setTasks(t.data)
    }
    return t
  }, [month])
  const { busy, error, run } = useRunner(load)

  function add() {
    if (!title.trim()) return
    const row = { id: crypto.randomUUID(), title: title.trim(), month }
    setTitle('')
    void run(() => write({ table: 'goals', kind: 'insert', rows: [row] }))
  }

  const update = (g: Goal, values: Partial<Goal>) =>
    void run(() => write({ table: 'goals', kind: 'update', id: g.id, values }))

  const setStatus = (g: Goal, status: GoalStatus) =>
    update(g, { status, completed_at: status === 'done' ? new Date().toISOString() : null })

  function rename(g: Goal) {
    const next = window.prompt('Ziel umbenennen', g.title)?.trim()
    if (next && next !== g.title) update(g, { title: next })
  }

  function remove(g: Goal) {
    if (window.confirm(`Ziel „${g.title}“ löschen? Verknüpfte Aufgaben bleiben erhalten.`))
      void run(() => write({ table: 'goals', kind: 'delete', id: g.id }))
  }

  const btn = 'text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 disabled:opacity-50'

  return (
    <div className="flex flex-col gap-6">
      <PeriodNav
        prevLabel="Vorheriger Monat"
        nextLabel="Nächster Monat"
        onPrev={() => setMonth(addMonths(month, -1))}
        prevDisabled={month <= monthStart(accountStart() || month)}
        onNext={() => setMonth(addMonths(month, 1))}
      >
        <h1 className="text-2xl font-bold">{monthLabel(month)}</h1>
      </PeriodNav>
      <Link to="/kalender" className="-mt-4 self-center text-sm text-blue-600 dark:text-blue-400">
        <CalendarDays aria-hidden="true" className="inline size-4 align-[-2px]" /> Kalenderansicht
      </Link>
      <ErrorBox error={error} />

      {goals.length === 0 && <p className="text-gray-500">Noch keine Ziele für diesen Monat.</p>}
      <ul className="flex flex-col gap-4">
        {goals.map((g) => {
          const p = goalProgress(g, tasks)
          const f = g.status === 'open' ? goalForecast(p, month, berlinToday()) : null
          const linked = openFirst(tasks.filter((t) => t.goal_id === g.id && t.status !== 'moved' && (t.level === 'week' || !t.parent_task_id)))
          return (
            <li key={g.id} className="rounded-md border border-gray-200 p-3 dark:border-gray-800">
              <div className="flex items-start justify-between gap-2">
                <h2
                  className={`font-semibold ${g.status === 'dropped' ? 'text-gray-400 line-through' : ''} ${g.status === 'done' ? 'text-green-700 dark:text-green-400' : ''}`}
                >
                  {g.title}
                  {g.status === 'done' && <Check aria-label="erledigt" className="ml-1 inline size-4 align-[-2px]" />}
                </h2>
                <span className="shrink-0 text-sm text-gray-500">
                  {p.done}/{p.total} · {p.percent} %
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={p.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Fortschritt ${g.title}`}
                className="relative my-2 h-2 rounded-full bg-gray-200 dark:bg-gray-800"
              >
                <div className="h-2 rounded-full bg-blue-600" style={{ width: `${p.percent}%` }} />
                {f && (
                  // where progress "should" be if spread evenly over the month
                  <div
                    aria-hidden="true"
                    className="absolute -top-1 h-4 w-0.5 bg-gray-500 dark:bg-gray-400"
                    style={{ left: `${f.timePercent}%` }}
                  />
                )}
              </div>
              {f && (
                <p className={`mb-2 text-sm ${forecastStyle[f.status]}`}>
                  {forecastText[f.status]} · Prognose: {f.projected} von {p.total} bis Monatsende ({f.timePercent} % des
                  Monats vorbei)
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                {g.status === 'open' ? (
                  <>
                    <button disabled={busy} onClick={() => setStatus(g, 'done')} className={btn}>
                      erledigt
                    </button>
                    <button disabled={busy} onClick={() => setStatus(g, 'dropped')} className={btn}>
                      streichen
                    </button>
                  </>
                ) : (
                  <button disabled={busy} onClick={() => setStatus(g, 'open')} className={btn}>
                    wieder öffnen
                  </button>
                )}
                <button disabled={busy} onClick={() => rename(g)} className={btn}>
                  umbenennen
                </button>
                <button disabled={busy} onClick={() => remove(g)} className={btn}>
                  löschen
                </button>
              </div>
              {linked.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm">Aufgaben ({linked.length})</summary>
                  <ul className="mt-1 flex flex-col gap-1 text-sm">
                    {linked.map((t) => (
                      <li key={t.id} className={t.status === 'done' ? 'text-gray-400 line-through' : ''}>
                        {t.level === 'week' ? `KW ${isoWeek(t.planned_week!)}` : shortDate(t.planned_date!)} · {t.title}
                        {t.status === 'dropped' && ' (gestrichen)'}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          )
        })}
      </ul>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <label htmlFor="goal" className="sr-only">
          Neues Monatsziel
        </label>
        <input
          id="goal"
          data-shortcut="new"
          placeholder="Neues Monatsziel"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
        />
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          Hinzufügen
        </button>
      </form>
      {goals.length >= 5 && <p className="text-sm text-gray-500">Tipp: 3–5 Ziele pro Monat sind meist genug.</p>}
    </div>
  )
}
