import { useCallback, useEffect, useState } from 'react'
import { addDays, berlinToday } from '../lib/dates'
import { supabase } from '../lib/supabase'
import type { Task } from '../types'

type Result = PromiseLike<{ error: { message: string } | null }>

export default function Heute() {
  // shortcut: computed per render, a tab left open past midnight shows the old day until reload/next action
  const today = berlinToday()
  const tomorrow = addDays(today, 1)

  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [forTomorrow, setForTomorrow] = useState(false)
  const [busy, setBusy] = useState(false)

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
    if (error) setError(error.message)
    else setTasks(data as Task[])
  }, [today, tomorrow])

  useEffect(() => {
    // Fetching from Supabase is syncing with an external system; state is set after the await.
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function run(...ops: (() => Result)[]) {
    setBusy(true)
    setError('')
    for (const op of ops) {
      const { error } = await op()
      if (error) {
        setError(error.message)
        break
      }
    }
    await load()
    setBusy(false)
  }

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

  function toggle(t: Task) {
    const done = t.status !== 'done'
    void run(() =>
      supabase
        .from('tasks')
        .update({ status: done ? 'done' : 'open', completed_at: done ? new Date().toISOString() : null })
        .eq('id', t.id),
    )
  }

  function remove(t: Task) {
    if (!window.confirm(`„${t.title}“ löschen?`)) return
    void run(() => supabase.from('tasks').delete().eq('id', t.id))
  }

  // Moving = new task today + old one marked 'moved', so the original plan stays visible in stats.
  async function takeOver(t: Task) {
    setBusy(true)
    setError('')
    const { data, error } = await supabase
      .from('tasks')
      .insert({
        title: t.title,
        level: 'day',
        planned_date: today,
        goal_id: t.goal_id,
        parent_task_id: t.parent_task_id,
        priority: t.priority,
        deadline: t.deadline,
      })
      .select('id')
      .single()
    if (error) {
      setError(error.message)
      setBusy(false)
      return
    }
    await run(() => supabase.from('tasks').update({ status: 'moved', moved_to_id: data.id }).eq('id', t.id))
  }

  function drop(t: Task) {
    void run(() => supabase.from('tasks').update({ status: 'dropped' }).eq('id', t.id))
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Heute</h1>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {overdue.length > 0 && (
        <section className="rounded-md border border-amber-300 p-3 dark:border-amber-800">
          <h2 className="mb-2 font-semibold">Noch offen von früher</h2>
          <ul className="flex flex-col gap-2">
            {overdue.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2">
                <span className="flex-1">
                  {t.title}{' '}
                  <span className="text-xs text-gray-500">
                    ({new Date(`${t.planned_date}T00:00:00`).toLocaleDateString('de-DE')})
                  </span>
                </span>
                <button disabled={busy} onClick={() => void takeOver(t)} className="text-sm text-blue-600 dark:text-blue-400">
                  auf heute übernehmen
                </button>
                <button disabled={busy} onClick={() => drop(t)} className="text-sm text-gray-500">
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

function TaskList(props: {
  tasks: Task[]
  busy: boolean
  onToggle: (t: Task) => void
  onRemove: (t: Task) => void
  empty?: string
}) {
  if (props.tasks.length === 0) return props.empty ? <p className="text-gray-500">{props.empty}</p> : null
  return (
    <ul className="flex flex-col divide-y divide-gray-200 dark:divide-gray-800">
      {props.tasks.map((t) => (
        <li key={t.id} className="flex items-center gap-3 py-2">
          <input
            type="checkbox"
            id={`t-${t.id}`}
            checked={t.status === 'done'}
            disabled={props.busy}
            onChange={() => props.onToggle(t)}
            className="size-5"
          />
          <label htmlFor={`t-${t.id}`} className={`flex-1 ${t.status === 'done' ? 'text-gray-400 line-through' : ''}`}>
            {t.title}
          </label>
          <button
            disabled={props.busy}
            onClick={() => props.onRemove(t)}
            aria-label={`${t.title} löschen`}
            className="px-2 text-gray-400 hover:text-red-600"
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  )
}
