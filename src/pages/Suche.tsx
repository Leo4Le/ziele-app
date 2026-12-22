import { StickyNote } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ErrorBox } from '../components/TaskList'
import { isoWeek, monthLabel, shortDate } from '../lib/dates'
import { toPattern } from '../lib/search'
import { supabase } from '../lib/supabase'
import type { Goal, Task } from '../types'

const STATUS: Record<string, string> = { open: 'offen', done: 'erledigt', moved: 'verschoben', dropped: 'gestrichen' }

/** Searches task titles + notes and goal titles (server-side, needs a connection). */
export default function Suche() {
  const [q, setQ] = useState('')
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    let stale = false
    // debounce: search 250 ms after the last keystroke
    const timer = window.setTimeout(async () => {
      const pattern = toPattern(term)
      const [t, g] = await Promise.all([
        supabase
          .from('tasks')
          .select('*')
          .or(`title.ilike.${pattern},notes.ilike.${pattern}`)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase.from('goals').select('*').ilike('title', pattern).order('month', { ascending: false }).limit(20),
      ])
      if (stale) return
      setError(t.error?.message ?? g.error?.message ?? '')
      setTasks((t.data as Task[]) ?? [])
      setGoals((g.data as Goal[]) ?? [])
    }, 250)
    return () => {
      stale = true
      window.clearTimeout(timer)
    }
  }, [q])

  const short = q.trim().length < 2
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Suche</h1>
      <label htmlFor="search" className="sr-only">
        Suchbegriff
      </label>
      <input
        id="search"
        type="search"
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Aufgaben, Notizen, Ziele …"
        className="rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
      />
      <ErrorBox error={error} />
      {!short && goals.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Monatsziele</h2>
          <ul className="flex flex-col gap-1">
            {goals.map((g) => (
              <li key={g.id}>
                {g.title} <span className="text-sm text-gray-500">· {monthLabel(g.month)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!short && (
        <section>
          <h2 className="mb-1 font-semibold">Aufgaben</h2>
          {tasks.length === 0 ? (
            <p className="text-gray-500">Nichts gefunden.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-gray-200 dark:divide-gray-800">
              {tasks.map((t) => (
                <li key={t.id} className="py-2">
                  <span className={t.status === 'done' ? 'text-gray-400 line-through' : ''}>{t.title}</span>
                  <span className="text-sm text-gray-500">
                    {' · '}
                    {t.level === 'day' ? shortDate(t.planned_date!) : `KW ${isoWeek(t.planned_week!)}`} · {STATUS[t.status]}
                  </span>
                  {t.notes && <p className="truncate text-sm text-gray-500">
                      <StickyNote aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
                      {t.notes}
                    </p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
