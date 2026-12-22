import { useState } from 'react'
import { useSwipe } from '../hooks/useSwipe'
import { isoWeek, shortDate } from '../lib/dates'
import type { Target } from '../lib/tasks'
import type { Task } from '../types'

export type Decision = { kind: 'plan'; target: Target } | { kind: 'drop' }

const FLY_MS = 220
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const origin = (t: Task) => (t.level === 'day' ? `vom ${shortDate(t.planned_date!)}` : `aus KW ${isoWeek(t.planned_week!)}`)

/**
 * Overdue tasks as a stack of cards (like stacked iPhone notifications): decide on the top one,
 * it flies away and the next moves up. Tap the header to see them as a list.
 * Phone: swipe the top card right = today, left = this week.
 */
export default function OverdueStack({
  tasks,
  today,
  week,
  busy,
  onDecide,
}: {
  tasks: Task[] // oldest first
  today: string
  week: string // Monday of the current week
  busy: boolean
  onDecide: (t: Task, d: Decision) => void
}) {
  const [asList, setAsList] = useState(false)
  const [leaving, setLeaving] = useState<{ id: string; dir: 1 | -1 } | null>(null)
  const top = tasks.find((t) => t.id !== leaving?.id)

  function decide(t: Task, d: Decision, dir: 1 | -1 = 1) {
    if (busy || leaving) return
    if (asList || reducedMotion()) return onDecide(t, d)
    setLeaving({ id: t.id, dir })
    window.setTimeout(() => {
      onDecide(t, d)
      setLeaving(null)
    }, FLY_MS)
  }
  const plan = (t: Task, target: Target, dir: 1 | -1 = 1) => decide(t, { kind: 'plan', target }, dir)

  if (tasks.length === 0) return null
  return (
    <section aria-label="Überfällige Aufgaben" className="flex flex-col gap-2">
      <button
        onClick={() => setAsList(!asList)}
        aria-expanded={asList}
        className="flex items-center justify-between text-left font-semibold"
      >
        <span>
          {tasks.length === 1 ? '1 Aufgabe ist' : `${tasks.length} Aufgaben sind`} überfällig – neu einplanen?
        </span>
        <span className="text-sm font-normal text-blue-600 dark:text-blue-400">{asList ? 'als Stapel' : 'als Liste'}</span>
      </button>

      {asList ? (
        <ul className="flex flex-col gap-2">
          {tasks.map((t) => (
            <li key={t.id} className="rounded-xl border border-amber-300 p-3 dark:border-amber-800">
              <PlanActions t={t} today={today} week={week} busy={busy} plan={plan} onDrop={() => decide(t, { kind: 'drop' })} />
            </li>
          ))}
        </ul>
      ) : (
        top && (
          <div className="relative pb-4">
            {/* cards waiting behind the top one: smaller and slightly lower */}
            {tasks.slice(1, 3).map((t, i) => (
              <div
                key={t.id}
                aria-hidden="true"
                className="absolute inset-x-0 top-0 bottom-4 rounded-xl border border-amber-200 bg-amber-50 transition-transform dark:border-amber-900 dark:bg-amber-950"
                style={{ transform: `translateY(${(i + 1) * 7}px) scale(${1 - (i + 1) * 0.04})`, zIndex: 2 - i }}
              />
            ))}
            <SwipeCard
              key={top.id}
              leavingDir={leaving?.id === top.id ? leaving.dir : 0}
              onRight={() => plan(top, { planned_date: today }, 1)}
              onLeft={() => plan(top, { planned_week: week }, -1)}
            >
              <PlanActions t={top} today={today} week={week} busy={busy} plan={plan} onDrop={() => decide(top, { kind: 'drop' })} />
            </SwipeCard>
          </div>
        )
      )}
    </section>
  )
}

function SwipeCard({
  children,
  leavingDir,
  onRight,
  onLeft,
}: {
  children: React.ReactNode
  leavingDir: 0 | 1 | -1
  onRight: () => void
  onLeft: () => void
}) {
  const swipe = useSwipe(onRight, onLeft)
  return (
    <div className="relative z-10">
      {/* revealed while swiping: what will happen */}
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-between rounded-xl px-5 text-sm font-semibold text-white">
        <span className="flex h-full items-center rounded-l-xl bg-green-600 pr-8 pl-1">Heute</span>
        <span className="flex h-full items-center rounded-r-xl bg-blue-600 pr-1 pl-8">Diese Woche</span>
      </div>
      <div
        {...swipe}
        className="relative touch-pan-y rounded-xl border border-amber-300 bg-white p-3 shadow-sm dark:border-amber-800 dark:bg-gray-950"
        style={
          leavingDir
            ? { transform: `translateX(${leavingDir * 120}%) rotate(${leavingDir * 8}deg)`, opacity: 0, transition: `transform ${FLY_MS}ms ease-in, opacity ${FLY_MS}ms` }
            : undefined
        }
      >
        {children}
      </div>
    </div>
  )
}

/** Title, origin and the planning buttons for one task (also used for restoring dropped tasks). */
export function PlanActions({
  t,
  today,
  week,
  busy,
  plan,
  onDrop,
}: {
  t: Task
  today: string
  week: string
  busy: boolean
  plan: (t: Task, target: Target) => void
  onDrop?: () => void // small "streichen" link; left out where it makes no sense
}) {
  const [picking, setPicking] = useState(false)
  const [date, setDate] = useState(today)
  const primary = 'rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50'
  const secondary = 'rounded-md border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-gray-700'
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className="font-medium">{t.title}</p>
        <p className="text-xs text-gray-500">{origin(t)}</p>
      </div>
      {picking ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (date >= today) plan(t, { planned_date: date })
          }}
        >
          <label className="sr-only" htmlFor={`d-${t.id}`}>
            Neues Datum
          </label>
          <input
            id={`d-${t.id}`}
            type="date"
            min={today}
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-md border border-gray-300 bg-transparent px-2 py-1 dark:border-gray-700"
          />
          <button type="submit" disabled={busy} className={primary}>
            Einplanen
          </button>
          <button type="button" onClick={() => setPicking(false)} className="text-sm text-gray-500">
            zurück
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button disabled={busy} onClick={() => plan(t, { planned_date: today })} className={primary}>
            Heute
          </button>
          <button disabled={busy} onClick={() => plan(t, { planned_week: week })} className={secondary}>
            Diese Woche
          </button>
          <button disabled={busy} onClick={() => setPicking(true)} className={secondary}>
            Datum wählen
          </button>
          {onDrop && (
            <button disabled={busy} onClick={onDrop} className="ml-auto text-xs text-gray-400 underline">
              streichen
            </button>
          )}
        </div>
      )}
    </div>
  )
}
