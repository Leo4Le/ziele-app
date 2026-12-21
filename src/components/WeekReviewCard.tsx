import { useState } from 'react'
import type { Op } from '../hooks/useRunner'
import { write } from '../lib/offline'
import { completionRate } from '../lib/stats'
import type { Task, WeekReview } from '../types'

const FIELDS = [
  ['went_well', 'Was lief gut?'],
  ['improve', 'Was will ich besser machen?'],
  ['next_focus', 'Fokus für nächste Woche'],
] as const

/** Weekly review: the week's numbers plus three notes, one row per week in `week_reviews`. */
export default function WeekReviewCard({
  week,
  tasks,
  review,
  open,
  run,
}: {
  week: string
  tasks: Task[] // this week's week tasks + their day tasks
  review: WeekReview | undefined
  open: boolean // expanded by default (Sundays)
  run: (...ops: Op[]) => Promise<void>
}) {
  const [draft, setDraft] = useState({
    went_well: review?.went_well ?? '',
    improve: review?.improve ?? '',
    next_focus: review?.next_focus ?? '',
  })
  const r = completionRate(tasks)
  const changed = FIELDS.some(([k]) => draft[k] !== (review?.[k] ?? ''))

  function save() {
    const values = Object.fromEntries(FIELDS.map(([k]) => [k, draft[k].trim() || null]))
    void run(() =>
      review
        ? write({ table: 'week_reviews', kind: 'update', id: review.id, values })
        : write({ table: 'week_reviews', kind: 'insert', rows: [{ id: crypto.randomUUID(), week, ...values }] }),
    )
  }

  return (
    <details open={open} className="rounded-md border border-blue-200 p-3 dark:border-blue-900">
      <summary className="cursor-pointer font-semibold">
        Wochen-Review {review && <span className="text-sm font-normal text-gray-500">· gespeichert</span>}
      </summary>
      <p className="mt-2 text-sm">
        {r.done} von {r.done + r.open + r.dropped} Wochenaufgaben erledigt
        {r.rate !== null && ` (${Math.round(r.rate * 100)} %)`}
        {r.moved > 0 && `, ${r.moved} verschoben`}.
      </p>
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {FIELDS.map(([key, label]) => (
          <label key={key} className="flex flex-col gap-1 text-sm">
            {label}
            <textarea
              rows={2}
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              className="rounded-md border border-gray-300 bg-transparent px-3 py-2 text-base dark:border-gray-700"
            />
          </label>
        ))}
        <button
          type="submit"
          disabled={!changed}
          className="self-start rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          Review speichern
        </button>
      </form>
    </details>
  )
}
