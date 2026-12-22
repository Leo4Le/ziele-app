import { Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Op } from '../hooks/useRunner'
import { addDays, berlinToday, isoWeek, monday, monthName, monthStart } from '../lib/dates'
import { cachedRows, write } from '../lib/offline'
import { supabase } from '../lib/supabase'
import { insertTasksOp } from '../lib/tasks'
import type { Goal, Task } from '../types'

type Target = 'today' | 'tomorrow' | 'date' | 'week' | 'goals'

/**
 * Floating "+" that opens a sheet (slides up from the bottom on phones) for new tasks: one per line,
 * for today / tomorrow / a date / the week, optionally "Gehört zu" a monthly goal or week task.
 * `week` = Monday of the week page shown, `month` = month shown on Monat (adds "Monatsziele").
 */
export default function NewTasksSheet({
  run,
  initial,
  week,
  month,
}: {
  run: (...ops: Op[]) => Promise<void>
  initial: Target
  week?: string
  month?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        data-shortcut="new"
        onClick={() => setOpen(true)}
        aria-label="Neue Aufgaben"
        title="Neue Aufgaben (n)"
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 md:bottom-6"
      >
        <Plus aria-hidden="true" className="size-7" />
      </button>
      {open && <Sheet run={run} initial={initial} week={week} month={month} onClose={() => setOpen(false)} />}
    </>
  )
}

function Sheet({
  run,
  initial,
  week: shownWeek,
  month,
  onClose,
}: {
  run: (...ops: Op[]) => Promise<void>
  initial: Target
  week?: string
  month?: string
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const today = berlinToday()
  const week = shownWeek ?? monday(today)
  const goalMonth = month ?? monthStart(today)
  const [text, setText] = useState('')
  const [target, setTarget] = useState<Target>(initial)
  const [date, setDate] = useState(addDays(today, 2))
  // '' | 'g:<goal id>' | 'w:<week task id>'
  const [link, setLink] = useState('')
  const [goals, setGoals] = useState<Goal[]>([])
  const [weekTasks, setWeekTasks] = useState<Task[]>([])

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  // choices for "Gehört zu": open goals of the month, open week tasks of the week
  useEffect(() => {
    let live = true
    void Promise.all([
      cachedRows<Goal>(
        `sheet:goals:${goalMonth}`,
        'goals',
        supabase.from('goals').select('*').eq('month', goalMonth).eq('status', 'open').order('created_at'),
        (g) => g.month === goalMonth && g.status === 'open',
      ),
      cachedRows<Task>(
        `sheet:week:${week}`,
        'tasks',
        supabase.from('tasks').select('*').eq('level', 'week').eq('planned_week', week).eq('status', 'open').order('created_at'),
        (t) => t.level === 'week' && t.planned_week === week && t.status === 'open',
      ),
    ]).then(([g, w]) => {
      if (!live) return
      setGoals(g.data)
      setWeekTasks(w.data)
    })
    return () => {
      live = false
    }
  }, [goalMonth, week])

  const isDay = target === 'today' || target === 'tomorrow' || target === 'date'
  const weekLabel = week === monday(today) ? 'Diese Woche' : `KW ${isoWeek(week)}`
  const targets: [Target, string][] = [
    ['today', 'Heute'],
    ['tomorrow', 'Morgen'],
    ['date', 'Datum'],
    ['week', weekLabel],
    ...(month ? [['goals', `Monatsziele ${monthName(month)}`] as [Target, string]] : []),
  ]

  // "+ Neu…" creates the goal / week task right away and selects it
  function pickLink(value: string) {
    if (value !== 'new-goal' && value !== 'new-week') return setLink(value)
    const title = window.prompt(value === 'new-goal' ? 'Neues Monatsziel' : `Neue Wochenaufgabe (${weekLabel})`)?.trim()
    if (!title) return
    const id = crypto.randomUUID()
    if (value === 'new-goal') {
      setGoals([...goals, { id, title } as Goal])
      setLink(`g:${id}`)
      void run(() => write({ table: 'goals', kind: 'insert', rows: [{ id, title, month: goalMonth }] }))
    } else {
      setWeekTasks([...weekTasks, { id, title } as Task])
      setLink(`w:${id}`)
      void run(insertTasksOp([{ id, title, level: 'week', planned_week: week }]))
    }
  }

  function save() {
    const titles = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    if (titles.length === 0) return
    if (target === 'goals') {
      void run(() => write({ table: 'goals', kind: 'insert', rows: titles.map((title) => ({ id: crypto.randomUUID(), title, month: goalMonth })) }))
    } else {
      const parent = isDay && link.startsWith('w:') ? weekTasks.find((w) => w.id === link.slice(2)) : undefined
      const goal_id = link.startsWith('g:') ? link.slice(2) : (parent?.goal_id ?? null)
      const where = isDay
        ? { level: 'day' as const, planned_date: target === 'today' ? today : target === 'tomorrow' ? addDays(today, 1) : date }
        : { level: 'week' as const, planned_week: week }
      void run(insertTasksOp(titles.map((title) => ({ title, ...where, goal_id, parent_task_id: parent?.id ?? null }))))
    }
    ref.current?.close()
  }

  const select = 'min-w-0 flex-1 rounded-md border border-gray-300 bg-transparent px-2 py-1.5 dark:border-gray-700 dark:bg-gray-900'
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()} // tap on the backdrop closes
      aria-labelledby="new-tasks-title"
      className="mx-0 mt-auto mb-0 w-full max-w-none rounded-t-2xl bg-white p-0 text-gray-900 backdrop:bg-black/40 motion-safe:animate-[sheet-up_250ms_ease-out] sm:m-auto sm:max-w-lg sm:rounded-2xl dark:bg-gray-900 dark:text-gray-100"
    >
      <form
        className="flex flex-col gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <h2 id="new-tasks-title" className="text-lg font-semibold">
          {target === 'goals' ? 'Neue Monatsziele' : 'Neue Aufgaben'}
        </h2>
        <label htmlFor="new-tasks" className="sr-only">
          Eine pro Zeile
        </label>
        <textarea
          id="new-tasks"
          autoFocus
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Eine pro Zeile"
          className="rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
        />
        <div role="group" aria-label="Wann" className="flex flex-wrap gap-1.5 text-sm">
          {targets.map(([t, label]) => (
            <button
              key={t}
              type="button"
              aria-pressed={target === t}
              onClick={() => setTarget(t)}
              className={`rounded-full border px-3 py-1 ${target === t ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 dark:border-gray-700'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {target === 'date' && (
          <label className="flex items-center gap-2 text-sm">
            Datum
            <input
              type="date"
              min={today}
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-md border border-gray-300 bg-transparent px-2 py-1.5 dark:border-gray-700"
            />
          </label>
        )}
        {target !== 'goals' && (
          <div className="flex flex-col gap-1 text-sm">
            <label htmlFor="link" className="flex items-center gap-2">
              Gehört zu
              <select id="link" aria-describedby="link-hint" value={link} onChange={(e) => pickLink(e.target.value)} className={select}>
                <option value="">– nichts Bestimmtem –</option>
                {goals.length > 0 && (
                  <optgroup label="Monatsziel">
                    {goals.map((g) => (
                      <option key={g.id} value={`g:${g.id}`}>
                        {g.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                {isDay && weekTasks.length > 0 && (
                  <optgroup label={`Wochenaufgabe (${weekLabel}, offen)`}>
                    {weekTasks.map((w) => (
                      <option key={w.id} value={`w:${w.id}`}>
                        {w.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Neu anlegen">
                  <option value="new-goal">+ Neues Monatsziel …</option>
                  {isDay && <option value="new-week">+ Neue Wochenaufgabe …</option>}
                </optgroup>
              </select>
            </label>
            <p id="link-hint" className="text-xs text-gray-500">
              Monatsziel: Die Aufgaben zählen für dessen Fortschritt.
              {isDay && ' Wochenaufgabe: Sie sind Teilschritte davon (gezählt wird die Wochenaufgabe).'}
            </p>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => ref.current?.close()} className="rounded-md px-4 py-2 text-gray-600 dark:text-gray-300">
            Abbrechen
          </button>
          <button type="submit" disabled={!text.trim()} className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
            Hinzufügen
          </button>
        </div>
      </form>
    </dialog>
  )
}
