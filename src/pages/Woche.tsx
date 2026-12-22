import { useCallback, useState } from 'react'
import { PeriodNav } from '../components/Controls'
import TaskDetail from '../components/TaskDetail'
import TaskList, { ErrorBox } from '../components/TaskList'
import WeekReviewCard from '../components/WeekReviewCard'
import { useRunner } from '../hooks/useRunner'
import { accountStart } from '../lib/account'
import { useTags } from '../hooks/useTags'
import { addDays, berlinToday, isoWeek, monday, monthStart, shortDate } from '../lib/dates'
import { cachedRows } from '../lib/offline'
import { ensureRecurring } from '../lib/recurring'
import { supabase } from '../lib/supabase'
import { dropOp, insertTasksOp, moveOp, removeOp, toggleOp } from '../lib/tasks'
import { weekReview } from '../lib/stats'
import type { Goal, Task, WeekReview } from '../types'

export default function Woche() {
  const today = berlinToday()
  const thisWeek = monday(today)
  const [week, setWeek] = useState(thisWeek)
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [reviews, setReviews] = useState<WeekReview[]>([])
  const [dayTasks, setDayTasks] = useState<Task[]>([])
  const [text, setText] = useState('')
  const [goalId, setGoalId] = useState('')
  // ids of carried-over tasks the user un-ticked (default: all selected)
  const [skipped, setSkipped] = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    await ensureRecurring(today)
    const months = [monthStart(week), monthStart(addDays(week, 6))]
    const reviewWeeks = [addDays(week, -7), week]
    const weekEnd = addDays(week, 6)
    const [t, g, r, d] = await Promise.all([
      cachedRows<Task>(
        `woche:${week}`,
        'tasks',
        supabase
          .from('tasks')
          .select('*')
          .eq('level', 'week')
          .lte('planned_week', week)
          // this week in any state, plus still-open tasks from earlier weeks
          .or(`planned_week.eq.${week},status.eq.open`)
          .order('created_at'),
        (r) => r.level === 'week' && r.planned_week! <= week && (r.planned_week === week || r.status === 'open'),
      ),
      cachedRows<Goal>(
        `woche:goals:${week}`,
        'goals',
        supabase.from('goals').select('*').in('month', months).neq('status', 'dropped').order('created_at'),
        (r) => months.includes(r.month) && r.status !== 'dropped',
      ),
      cachedRows<WeekReview>(
        `woche:reviews:${week}`,
        'week_reviews',
        supabase.from('week_reviews').select('*').in('week', reviewWeeks),
        (r) => reviewWeeks.includes(r.week),
      ),
      // day tasks of this week (all states), for the look back at past weeks
      cachedRows<Task>(
        `woche:days:${week}`,
        'tasks',
        supabase.from('tasks').select('*').eq('level', 'day').gte('planned_date', week).lte('planned_date', weekEnd).order('planned_date'),
        (r) => r.level === 'day' && r.planned_date! >= week && r.planned_date! <= weekEnd,
      ),
    ])
    const failed = [t, g, r, d].find((x) => x.error)
    if (failed) return failed
    setTasks(t.data)
    setGoals(g.data)
    setReviews(r.data)
    setDayTasks(d.data)
    return { error: null }
  }, [week, today])
  const { busy, error, run } = useRunner(load)
  const { tags } = useTags()
  const [open, setOpen] = useState<Task | null>(null)

  const current = tasks.filter((t) => t.planned_week === week && (t.status === 'open' || t.status === 'done'))
  // Carry-over prompt only on the current week, so browsing old weeks doesn't nag.
  const carry = week === thisWeek ? tasks.filter((t) => t.planned_week! < week) : []
  const selected = carry.filter((t) => !skipped.has(t.id))

  function addLines() {
    const rows = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((title) => ({ title, level: 'week' as const, planned_week: week, goal_id: goalId || null }))
    if (rows.length === 0) return
    setText('')
    void run(insertTasksOp(rows))
  }

  // Day task for today; for a future week on its Monday (never in the past).
  const dayFor = today < week ? week : today
  const toToday = (t: Task) =>
    void run(
      insertTasksOp([{ title: t.title, level: 'day', planned_date: dayFor, parent_task_id: t.id, goal_id: t.goal_id }]),
    )

  const groups = [
    ...goals.map((g) => ({ key: g.id, title: g.title, tasks: current.filter((t) => t.goal_id === g.id) })),
    {
      key: 'none',
      title: 'Ohne Monatsziel',
      tasks: current.filter((t) => !t.goal_id || !goals.some((g) => g.id === t.goal_id)),
    },
  ].filter((g) => g.tasks.length > 0)

  const btn = 'text-sm text-blue-600 dark:text-blue-400 disabled:opacity-50'
  const review = reviews.find((r) => r.week === week)
  const lastFocus = reviews.find((r) => r.week === addDays(week, -7))?.next_focus
  const isSunday = today === addDays(week, 6)
  const isPast = week < thisWeek
  const past = weekReview([...tasks.filter((t) => t.planned_week === week), ...dayTasks])
  const when = (t: Task) => (t.level === 'day' ? shortDate(t.planned_date!) : 'Woche')

  return (
    <div className="flex flex-col gap-6">
      <PeriodNav
        prevLabel="Vorherige Woche"
        nextLabel="Nächste Woche"
        onPrev={() => setWeek(addDays(week, -7))}
        prevDisabled={week <= monday(accountStart() || week)}
        onNext={() => setWeek(addDays(week, 7))}
      >
        <div className="text-center">
          <h1 className="text-2xl font-bold">KW {isoWeek(week)}</h1>
          <p className="text-sm text-gray-500">
            {shortDate(week)}–{shortDate(addDays(week, 6))}
            {week !== thisWeek && (
              <button onClick={() => setWeek(thisWeek)} className="ml-2 text-blue-600 dark:text-blue-400">
                zur aktuellen Woche
              </button>
            )}
          </p>
        </div>
      </PeriodNav>
      <ErrorBox error={error} />
      {lastFocus && (
        <p className="rounded-md bg-blue-50 p-3 text-sm dark:bg-blue-950">
          <strong>Dein Fokus für diese Woche:</strong> {lastFocus}
        </p>
      )}

      {carry.length > 0 && (
        <section className="rounded-md border border-amber-300 p-3 dark:border-amber-800">
          <h2 className="mb-2 font-semibold">Unerledigte Aufgaben in diese Woche verschieben?</h2>
          <ul className="flex flex-col gap-1">
            {carry.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={`c-${t.id}`}
                  checked={!skipped.has(t.id)}
                  onChange={() => {
                    const next = new Set(skipped)
                    if (next.has(t.id)) next.delete(t.id)
                    else next.add(t.id)
                    setSkipped(next)
                  }}
                  className="size-4"
                />
                <label htmlFor={`c-${t.id}`} className="flex-1">
                  {t.title} <span className="text-xs text-gray-500">(KW {isoWeek(t.planned_week!)})</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-4">
            <button
              disabled={busy || selected.length === 0}
              onClick={() => void run(...selected.map((t) => moveOp(t, { planned_week: week })))}
              className={btn}
            >
              Ausgewählte verschieben ({selected.length})
            </button>
            <button
              disabled={busy || selected.length === 0}
              onClick={() => void run(...selected.map(dropOp))}
              className="text-sm text-gray-500 disabled:opacity-50"
            >
              Ausgewählte streichen
            </button>
          </div>
        </section>
      )}

      {isPast && (
        <section className="flex flex-col gap-3">
          <p className="text-lg font-semibold">{past.summary}</p>
          <TaskList
            tasks={[...past.open, ...past.done]}
            busy={busy}
            tags={tags}
            onOpen={setOpen}
            onToggle={(t) => void run(toggleOp(t))}
            onRemove={(t) => void run(removeOp(t))}
            empty="In dieser Woche war nichts geplant."
            extra={(t) => (
              <span className="flex items-center gap-2 text-xs text-gray-500">
                {when(t)}
                {t.status === 'open' && (
                  <span className="rounded-full border border-amber-500 px-1.5 font-semibold text-amber-700 dark:text-amber-400">offen</span>
                )}
              </span>
            )}
          />
          {past.moved.length + past.dropped.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm text-gray-500">
              {[...past.moved, ...past.dropped].map((t) => (
                <li key={t.id}>
                  <span className="line-through">{t.title}</span> · {when(t)} · {t.status === 'moved' ? 'verschoben' : 'gestrichen'}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!isPast && groups.length === 0 && <p className="text-gray-500">Noch keine Aufgaben für diese Woche.</p>}
      {!isPast && groups.map((g) => (
        <section key={g.key}>
          <h2 className="mb-1 font-semibold">{g.title}</h2>
          <TaskList
            tags={tags}
            onOpen={setOpen}
            tasks={g.tasks}
            busy={busy}
            onToggle={(t) => void run(toggleOp(t))}
            onRemove={(t) => void run(removeOp(t))}
            extra={(t) =>
              t.status === 'open' && (
                <button disabled={busy} onClick={() => toToday(t)} className={btn} title="Als Tagesaufgabe einplanen">
                  → {dayFor === today ? 'heute' : shortDate(dayFor)}
                </button>
              )
            }
          />
        </section>
      ))}

      <WeekReviewCard
        key={`${week}:${review?.id ?? 'new'}`}
        week={week}
        tasks={tasks.filter((t) => t.planned_week === week)}
        review={review}
        open={isSunday && !review}
        run={run}
      />

      {!isPast && (
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          addLines()
        }}
      >
        <label htmlFor="week-quick" className="font-semibold">
          Neue Wochenaufgaben (eine pro Zeile)
        </label>
        <textarea
          id="week-quick"
          data-shortcut="new"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
        />
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm">
            Ziel
            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="max-w-48 rounded-md border border-gray-300 bg-transparent px-2 py-1.5 dark:border-gray-700 dark:bg-gray-950"
            >
              <option value="">– ohne –</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="rounded-md bg-blue-600 px-4 py-1.5 font-medium text-white disabled:opacity-50"
          >
            Hinzufügen
          </button>
        </div>
      </form>
      )}
      {open && <TaskDetail task={open} tags={tags} run={run} onClose={() => setOpen(null)} />}
    </div>
  )
}
