import { useCallback, useEffect, useState } from 'react'
import { useRunner } from '../hooks/useRunner'
import { achievements } from '../lib/achievements'
import { berlinToday } from '../lib/dates'
import { cachedRows } from '../lib/offline'
import { fetchAll, supabase } from '../lib/supabase'
import type { Goal, Task } from '../types'
import { ErrorBox } from './TaskList'

/** Badge grid; loads all tasks and goals once (one user, so this stays small). */
export default function Achievements() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const load = useCallback(async () => {
    const [t, g] = await Promise.all([
      cachedRows<Task>(
        'all-tasks',
        'tasks',
        fetchAll<Task>((a, b) => supabase.from('tasks').select('*').order('id').range(a, b)),
      ),
      cachedRows<Goal>('all-goals', 'goals', supabase.from('goals').select('*')),
    ])
    if (!t.error && !g.error) {
      setTasks(t.data)
      setGoals(g.data)
    }
    return t.error ? t : g
  }, [])
  const { error, reload } = useRunner(load)
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void reload()
  }, [reload])

  const list = achievements(tasks, goals, berlinToday())
  const earned = list.filter((a) => a.earned).length
  return (
    <section>
      <h2 className="mb-2 font-semibold">
        Erfolge <span className="text-sm font-normal text-gray-500">· {earned} von {list.length}</span>
      </h2>
      <ErrorBox error={error} />
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((a) => (
          <li
            key={a.id}
            className={`rounded-md border p-2 ${a.earned ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950' : 'border-gray-200 dark:border-gray-800'}`}
          >
            <div className={`text-2xl ${a.earned ? '' : 'opacity-30 grayscale'}`} aria-hidden="true">
              {a.icon}
            </div>
            <div className="text-sm font-semibold">
              {a.title}
              <span className="sr-only">{a.earned ? ' (erreicht)' : ' (noch nicht erreicht)'}</span>
            </div>
            <div className="text-xs text-gray-500">{a.description}</div>
            {!a.earned && a.progress > 0 && (
              <div className="mt-1 h-1 rounded-full bg-gray-200 dark:bg-gray-800" aria-hidden="true">
                <div className="h-1 rounded-full bg-amber-500" style={{ width: `${Math.round(a.progress * 100)}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
