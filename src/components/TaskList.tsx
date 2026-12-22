import { AlarmClock, Ellipsis, ListChecks, StickyNote, X } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { Tag, Task } from '../types'
import { countdown, duration } from '../lib/dates'
import TagChips from './TagChips'
import { useSwipe } from '../hooks/useSwipe'
import { confetti } from '../lib/confetti'
import { tickFeedback } from '../lib/feedback'
import { openFirst } from '../lib/tasks'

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
  tags?: Tag[]
  onOpen?: (t: Task) => void
}) {
  // Confetti when something gets done, from where it happened.
  const toggle = (t: Task, el: Element) => {
    if (t.status !== 'done') {
      const r = el.getBoundingClientRect()
      confetti({ x: r.left + 12, y: r.top + r.height / 2 })
      tickFeedback()
    }
    props.onToggle(t)
  }
  const tasks = openFirst(props.tasks)
  const list = useSlide()
  if (tasks.length === 0) return props.empty ? <p className="text-gray-500">{props.empty}</p> : null
  return (
    <ul ref={list} className="relative flex flex-col divide-y divide-gray-200 dark:divide-gray-800">
      {tasks.map((t) => (
        <Row key={t.id} id={t.id} onRight={(el) => !props.busy && toggle(t, el)} onLeft={() => !props.busy && props.onRemove(t)}>
          <input
            type="checkbox"
            id={`t-${t.id}`}
            checked={t.status === 'done'}
            disabled={props.busy}
            onChange={(e) => toggle(t, e.currentTarget)}
            aria-label={t.title} // the label also holds chips; the name should be just the title
            className="check-pop size-5 accent-blue-600"
          />
          <label htmlFor={`t-${t.id}`} className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className={t.status === 'done' ? 'text-gray-400 line-through' : ''}>{t.title}</span>
            {props.tags && <TagChips ids={t.tag_ids ?? []} tags={props.tags} />}
            {t.deadline && t.status === 'open' && <Countdown deadline={t.deadline} />}
            {t.estimate_minutes && <span className="text-xs text-gray-500">~{duration(t.estimate_minutes)}</span>}
            {t.notes && (
              <span className="truncate text-xs text-gray-500" title={t.notes}>
                <StickyNote aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
                {t.notes}
              </span>
            )}
            {t.checklist?.length > 0 && (
              <span className="text-xs text-gray-500">
                <ListChecks aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
                {t.checklist.filter((c) => c.done).length}/{t.checklist.length}
              </span>
            )}
          </label>
          {props.extra?.(t)}
          {props.onOpen && (
            <button
              disabled={props.busy}
              onClick={() => props.onOpen!(t)}
              aria-label={`${t.title} bearbeiten`}
              className="px-1 text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            >
              <Ellipsis aria-hidden="true" className="size-5" />
            </button>
          )}
          <button
            disabled={props.busy}
            onClick={() => props.onRemove(t)}
            aria-label={`${t.title} löschen`}
            className="px-2 text-gray-400 hover:text-red-600"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </Row>
      ))}
    </ul>
  )
}

const countdownStyle = {
  normal: 'text-gray-500',
  soon: 'text-amber-700 dark:text-amber-400',
  overdue: 'font-semibold text-red-700 dark:text-red-400',
}

/** "noch 3 T" with an alarm clock – the colour adds urgency, the text carries it. */
function Countdown({ deadline }: { deadline: string }) {
  const c = countdown(deadline)
  return (
    <span className={`text-xs ${countdownStyle[c.level]}`}>
      <AlarmClock aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
      {c.label}
    </span>
  )
}

/** Task row: swipe right = done/undone, swipe left = delete (with undo). */
function Row({ id, children, onRight, onLeft }: { id: string; children: ReactNode; onRight: (el: Element) => void; onLeft: () => void }) {
  const swipe = useSwipe(onRight, onLeft)
  return (
    <li data-id={id} {...swipe} className="flex touch-pan-y items-center gap-3 bg-white py-2 dark:bg-gray-950">
      {children}
    </li>
  )
}

/** Rows slide to their new place when the order changes (e.g. a done task sinks to the end). */
function useSlide() {
  const ref = useRef<HTMLUListElement>(null)
  const tops = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    if (!ref.current) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const li of ref.current.children as HTMLCollectionOf<HTMLElement>) {
      const id = li.dataset.id!
      const before = tops.current.get(id)
      // offsetTop is relative to the list, so page scrolling doesn't count as a move
      if (!reduce && before !== undefined && before !== li.offsetTop)
        li.animate([{ transform: `translateY(${before - li.offsetTop}px)` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' })
      tops.current.set(id, li.offsetTop)
    }
  })
  return ref
}
