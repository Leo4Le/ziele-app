import { useCallback, useEffect, useState } from 'react'
import { useRunner } from '../hooks/useRunner'
import { berlinToday } from '../lib/dates'
import { cachedRows, write } from '../lib/offline'
import { ensureRecurring } from '../lib/recurring'
import { supabase } from '../lib/supabase'
import type { RecurringTask } from '../types'
import { ErrorBox } from './TaskList'

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] // index + 1 = ISO weekday

const describe = (r: RecurringTask) =>
  r.level === 'week'
    ? 'jede Woche'
    : r.weekdays.length === 0 || r.weekdays.length === 7
      ? 'jeden Tag'
      : [...r.weekdays].sort().map((d) => DAYS[d - 1]).join(', ')

/** Create, pause and delete recurring tasks. */
export default function RecurringManager() {
  const [rules, setRules] = useState<RecurringTask[]>([])
  const [title, setTitle] = useState('')
  const [level, setLevel] = useState<'day' | 'week'>('day')
  const [days, setDays] = useState<number[]>([])

  const load = useCallback(async () => {
    const r = await cachedRows<RecurringTask>(
      'recurring',
      'recurring_tasks',
      supabase.from('recurring_tasks').select('*').order('created_at'),
    )
    if (!r.error) setRules(r.data)
    return r
  }, [])
  const { busy, error, run, reload } = useRunner(load)
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void reload()
  }, [reload])

  // A changed rule should show up in Heute/Woche right away, not tomorrow.
  const refreshInstances = async () => {
    await ensureRecurring(berlinToday(), true)
    return { error: null }
  }

  function add() {
    if (!title.trim()) return
    const row = { id: crypto.randomUUID(), title: title.trim(), level, weekdays: level === 'day' ? days : [], start_date: berlinToday() }
    setTitle('')
    setDays([])
    void run(() => write({ table: 'recurring_tasks', kind: 'insert', rows: [row] }), refreshInstances)
  }

  const toggleDay = (d: number) => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Wiederkehrende Aufgaben</h2>
      <p className="text-sm text-gray-500">Werden automatisch für heute bzw. diese Woche angelegt.</p>
      <ErrorBox error={error} />
      <ul className="flex flex-col gap-1">
        {rules.map((r) => (
          <li key={r.id} className={`flex items-center gap-2 ${r.active ? '' : 'opacity-50'}`}>
            <span className="flex-1">
              {r.title} <span className="text-sm text-gray-500">· {describe(r)}</span>
            </span>
            <button
              disabled={busy}
              onClick={() =>
                void run(
                  () => write({ table: 'recurring_tasks', kind: 'update', id: r.id, values: { active: !r.active } }),
                  refreshInstances,
                )
              }
              className="text-sm text-gray-500"
            >
              {r.active ? 'pausieren' : 'fortsetzen'}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                window.confirm(`„${r.title}“ nicht mehr wiederholen? Bereits angelegte Aufgaben bleiben.`) &&
                void run(() => write({ table: 'recurring_tasks', kind: 'delete', id: r.id }))
              }
              className="text-sm text-gray-500"
            >
              löschen
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <div className="flex gap-2">
          <label htmlFor="new-recurring" className="sr-only">
            Neue wiederkehrende Aufgabe
          </label>
          <input
            id="new-recurring"
            placeholder="z. B. Sport, Vokabeln, Wochenplanung"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
          />
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as 'day' | 'week')}
            aria-label="Wiederholung"
            className="rounded-md border border-gray-300 bg-transparent px-2 dark:border-gray-700 dark:bg-gray-950"
          >
            <option value="day">täglich</option>
            <option value="week">wöchentlich</option>
          </select>
        </div>
        {level === 'day' && (
          <div role="group" aria-label="Nur an diesen Tagen (leer = jeden Tag)" className="flex flex-wrap gap-1">
            {DAYS.map((d, i) => (
              <button
                key={d}
                type="button"
                aria-pressed={days.includes(i + 1)}
                onClick={() => toggleDay(i + 1)}
                className={`rounded-full border px-2.5 py-1 text-sm ${days.includes(i + 1) ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 dark:border-gray-700'}`}
              >
                {d}
              </button>
            ))}
            <span className="self-center text-xs text-gray-500">{days.length === 0 && 'keine Auswahl = jeden Tag'}</span>
          </div>
        )}
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="self-start rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          Hinzufügen
        </button>
      </form>
    </section>
  )
}
