import type { ReactNode } from 'react'
import type { Task } from '../types'

export function ErrorBox({ error }: { error: string }) {
  if (!error) return null
  return (
    <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
      {error}
    </p>
  )
}

export default function TaskList(props: {
  tasks: Task[]
  busy: boolean
  onToggle: (t: Task) => void
  onRemove: (t: Task) => void
  empty?: string
  extra?: (t: Task) => ReactNode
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
            className="check-pop size-5 accent-blue-600"
          />
          <label htmlFor={`t-${t.id}`} className={`flex-1 ${t.status === 'done' ? 'text-gray-400 line-through' : ''}`}>
            {t.title}
          </label>
          {props.extra?.(t)}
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
