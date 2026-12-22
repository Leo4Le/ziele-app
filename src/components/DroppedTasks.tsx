import { useState } from 'react'
import { isoWeek, shortDate } from '../lib/dates'
import type { Target } from '../lib/tasks'
import type { Task } from '../types'
import { PlanActions } from './OverdueStack'

/** All dropped (gestrichen) tasks; "Wiederherstellen" offers the same planning choices as the overdue stack. */
export default function DroppedTasks({
  tasks,
  today,
  week,
  busy,
  onPlan,
}: {
  tasks: Task[]
  today: string
  week: string
  busy: boolean
  onPlan: (t: Task, target: Target) => void
}) {
  const [restoring, setRestoring] = useState<string | null>(null)
  if (tasks.length === 0) return null
  return (
    <details className="rounded-md border border-gray-200 p-3 dark:border-gray-800">
      <summary className="cursor-pointer font-semibold">Gestrichen ({tasks.length})</summary>
      <ul className="mt-2 flex flex-col gap-2">
        {tasks.map((t) =>
          restoring === t.id ? (
            <li key={t.id} className="rounded-md border border-blue-200 p-2 dark:border-blue-900">
              <PlanActions t={t} today={today} week={week} busy={busy} plan={onPlan} />
              <button onClick={() => setRestoring(null)} className="mt-1 text-xs text-gray-500">
                abbrechen
              </button>
            </li>
          ) : (
            <li key={t.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-gray-500 line-through">{t.title}</span>
              <span className="text-xs text-gray-500">
                {t.level === 'day' ? shortDate(t.planned_date!) : `KW ${isoWeek(t.planned_week!)}`}
              </span>
              <button disabled={busy} onClick={() => setRestoring(t.id)} className="text-sm text-blue-600 dark:text-blue-400">
                Wiederherstellen
              </button>
            </li>
          ),
        )}
      </ul>
    </details>
  )
}
