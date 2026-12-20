import { useCallback, useEffect, useState } from 'react'
import TaskList, { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { addDays, berlinToday, shortDate } from '../lib/dates'
import { supabase } from '../lib/supabase'
import { confirmRemove, dropOp, moveOp, removeOp, toggleOp } from '../lib/tasks'
import type { Task } from '../types'

export default function Heute() {
  // shortcut: computed per render, a tab left open past midnight shows the old day until reload/next action
  const today = berlinToday()
  const tomorrow = addDays(today, 1)

  const [tasks, setTasks] = useState<Task[]>([])
  const [text, setText] = useState('')
  const [forTomorrow, setForTomorrow] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('level', 'day')
      .lte('planned_date', tomorrow)
      // today + tomorrow in any state, plus every still-open task from earlier days
      .or(`planned_date.gte.${today},status.eq.open`)
      .order('planned_date')
      .order('created_at')
    if (!error) setTasks(data as Task[])
    return { error }
  }, [today, tomorrow])
  const { busy, error, run, reload } = useRunner(load)

  useEffect(() => {
    // Fetching from Supabase is syncing with an external system; state is set after the await.
    // oxlint-disable-next-line react/set-state-in-effect
    void reload()
  }, [reload])

  const overdue = tasks.filter((t) => t.planned_date! < today)
  const visible = (t: Task) => t.status === 'open' || t.status === 'done'
  const todays = tasks.filter((t) => t.planned_date === today && visible(t))
  const tomorrows = tasks.filter((t) => t.planned_date === tomorrow && visible(t))

  function addLines() {
    const planned_date = forTomorrow ? tomorrow : today
    const rows = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title) => ({ title, level: 'day', planned_date }))
    if (rows.length === 0) return
    setText('')
    void run(() => supabase.from('tasks').insert(rows))
  }

  const toggle = (t: Task) => void run(toggleOp(t))
  const remove = (t: Task) => confirmRemove(t) && void run(removeOp(t))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Heute</h1>
      <ErrorBox error={error} />

      {overdue.length > 0 && (
        <section className="rounded-md border border-amber-300 p-3 dark:border-amber-800">
          <h2 className="mb-2 font-semibold">Noch offen von früher</h2>
          <ul className="flex flex-col gap-2">
            {overdue.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2">
                <span className="flex-1">
                  {t.title} <span className="text-xs text-gray-500">({shortDate(t.planned_date!)})</span>
                </span>
                <button
                  disabled={busy}
                  onClick={() => void run(moveOp(t, { planned_date: today }))}
                  className="text-sm text-blue-600 dark:text-blue-400"
                >
                  auf heute übernehmen
                </button>
                <button disabled={busy} onClick={() => void run(dropOp(t))} className="text-sm text-gray-500">
                  streichen
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TaskList tasks={todays} busy={busy} onToggle={toggle} onRemove={remove} empty="Noch nichts für heute geplant." />

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          addLines()
        }}
      >
        <label htmlFor="quick" className="font-semibold">
          Neue Aufgaben (eine pro Zeile)
        </label>
        <textarea
          id="quick"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
        />
        <div className="flex items-center justify-between gap-2">
          <div role="group" aria-label="Planen für" className="flex rounded-md border border-gray-300 text-sm dark:border-gray-700">
            {[false, true].map((tmr) => (
              <button
                key={String(tmr)}
                type="button"
                aria-pressed={forTomorrow === tmr}
                onClick={() => setForTomorrow(tmr)}
                className={`px-3 py-1.5 ${forTomorrow === tmr ? 'bg-blue-600 text-white' : ''}`}
              >
                {tmr ? 'für morgen' : 'für heute'}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="rounded-md bg-blue-600 px-4 py-1.5 font-medium text-white disabled:opacity-50"
          >
            Hinzufügen
          </button>
        </div>
      </form>

      {tomorrows.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Für morgen geplant</h2>
          <TaskList tasks={tomorrows} busy={busy} onToggle={toggle} onRemove={remove} />
        </section>
      )}
    </div>
  )
}
