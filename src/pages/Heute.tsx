import { useCallback, useEffect, useState } from 'react'
import RecapHint from '../components/RecapHint'
import TaskDetail from '../components/TaskDetail'
import TaskList, { ErrorBox } from '../components/TaskList'
import { useTags } from '../hooks/useTags'
import { useRunner } from '../hooks/useRunner'
import { addDays, berlinToday, duration, monday, monthStart, shortDate } from '../lib/dates'
import { cachedRows } from '../lib/offline'
import { ensureRecurring } from '../lib/recurring'
import { supabase } from '../lib/supabase'
import { dropOp, insertTasksOp, moveOp, removeOp, toggleOp, updateTaskOp } from '../lib/tasks'
import type { Goal, Task } from '../types'

export default function Heute() {
  // shortcut: computed per render, a tab left open past midnight shows the old day until reload/next action
  const today = berlinToday()
  const tomorrow = addDays(today, 1)

  const [tasks, setTasks] = useState<Task[]>([])
  const [text, setText] = useState('')
  const [forTomorrow, setForTomorrow] = useState(false)

  const [goals, setGoals] = useState<Goal[]>([])
  const [weekTasks, setWeekTasks] = useState<Task[]>([])
  // '' | 'g:<goal id>' | 'w:<week task id>'
  const [link, setLink] = useState('')

  const load = useCallback(async () => {
    await ensureRecurring(today)
    const [t, g, w] = await Promise.all([
      cachedRows<Task>(
        'heute:day',
        'tasks',
        supabase
          .from('tasks')
          .select('*')
          .eq('level', 'day')
          .lte('planned_date', tomorrow)
          // today + tomorrow in any state, plus every still-open task from earlier days
          .or(`planned_date.gte.${today},status.eq.open`)
          .order('planned_date')
          .order('created_at'),
        (r) => r.level === 'day' && r.planned_date! <= tomorrow && (r.planned_date! >= today || r.status === 'open'),
      ),
      cachedRows<Goal>(
        'heute:goals',
        'goals',
        supabase.from('goals').select('*').eq('month', monthStart(today)).eq('status', 'open').order('created_at'),
        (r) => r.month === monthStart(today) && r.status === 'open',
      ),
      cachedRows<Task>(
        'heute:week',
        'tasks',
        supabase
          .from('tasks')
          .select('*')
          .eq('level', 'week')
          .eq('planned_week', monday(today))
          .eq('status', 'open')
          .order('created_at'),
        (r) => r.level === 'week' && r.planned_week === monday(today) && r.status === 'open',
      ),
    ])
    const failed = [t, g, w].find((r) => r.error)
    if (failed) return failed
    setTasks(t.data)
    setGoals(g.data)
    setWeekTasks(w.data)
    return { error: null }
  }, [today, tomorrow])
  const { busy, error, run, reload } = useRunner(load)
  const { tags } = useTags()
  const [open, setOpen] = useState<Task | null>(null)

  useEffect(() => {
    // Fetching from Supabase is syncing with an external system; state is set after the await.
    // oxlint-disable-next-line react/set-state-in-effect
    void reload()
  }, [reload])

  const overdue = tasks.filter((t) => t.planned_date! < today)
  const visible = (t: Task) => t.status === 'open' || t.status === 'done'
  // Top 3 of the day (priority = 1) first, otherwise keep the loaded order.
  const todays = tasks
    .filter((t) => t.planned_date === today && visible(t))
    .sort((a, b) => Number(b.priority === 1) - Number(a.priority === 1))
  const topCount = todays.filter((t) => t.priority === 1).length
  const openMinutes = todays.filter((t) => t.status === 'open').reduce((sum, t) => sum + (t.estimate_minutes ?? 0), 0)
  const tomorrows = tasks.filter((t) => t.planned_date === tomorrow && visible(t))

  function addLines() {
    const planned_date = forTomorrow ? tomorrow : today
    const parent = link.startsWith('w:') ? weekTasks.find((w) => w.id === link.slice(2)) : undefined
    const goal_id = link.startsWith('g:') ? link.slice(2) : (parent?.goal_id ?? null)
    const rows = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title) => ({ title, level: 'day' as const, planned_date, goal_id, parent_task_id: parent?.id ?? null }))
    if (rows.length === 0) return
    setText('')
    void run(insertTasksOp(rows))
  }

  const toggle = (t: Task) => void run(toggleOp(t))
  const remove = (t: Task) => void run(removeOp(t))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Heute</h1>
      <RecapHint />
      {openMinutes > 0 && (
        <p className="-mt-4 text-sm text-gray-500">Geschätzt noch {duration(openMinutes)} für heute</p>
      )}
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

      <TaskList
        tags={tags}
        onOpen={setOpen}
        tasks={todays}
        busy={busy}
        onToggle={toggle}
        onRemove={remove}
        empty="Noch nichts für heute geplant."
        extra={(t) => {
          const goal = goals.find((g) => g.id === t.goal_id)
          const isTop = t.priority === 1
          return (
            <>
              {goal && <span className="max-w-32 truncate text-xs text-gray-500">{goal.title}</span>}
              <button
                disabled={busy || (!isTop && topCount >= 3)}
                onClick={() => void run(updateTaskOp(t.id, { priority: isTop ? null : 1 }))}
                aria-pressed={isTop}
                aria-label={`${t.title} ${isTop ? 'aus den Top 3 nehmen' : 'zu den Top 3'}`}
                title={!isTop && topCount >= 3 ? 'Schon 3 Top-Aufgaben' : 'Top 3 des Tages'}
                className={`px-1 text-lg leading-none disabled:opacity-30 ${isTop ? 'text-amber-500' : 'text-gray-300 dark:text-gray-600'}`}
              >
                {isTop ? '★' : '☆'}
              </button>
            </>
          )
        }}
      />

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
          data-shortcut="new"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
        />
        {(goals.length > 0 || weekTasks.length > 0) && (
          <label className="flex items-center gap-2 text-sm">
            Zuordnen
            <select
              value={link}
              onChange={(e) => setLink(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-gray-300 bg-transparent px-2 py-1.5 dark:border-gray-700 dark:bg-gray-950"
            >
              <option value="">– nichts –</option>
              {goals.length > 0 && (
                <optgroup label="Monatsziel">
                  {goals.map((g) => (
                    <option key={g.id} value={`g:${g.id}`}>
                      {g.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {weekTasks.length > 0 && (
                <optgroup label="Wochenaufgabe">
                  {weekTasks.map((w) => (
                    <option key={w.id} value={`w:${w.id}`}>
                      {w.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
        )}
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
          <TaskList tasks={tomorrows} busy={busy} onToggle={toggle} onRemove={remove} tags={tags} onOpen={setOpen} />
        </section>
      )}
      {open && <TaskDetail task={open} tags={tags} run={run} onClose={() => setOpen(null)} />}
    </div>
  )
}
