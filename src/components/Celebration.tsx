import { useEffect } from 'react'
import { BADGES, celebrate, type AchievementEvent } from '../lib/achievements'
import { confetti } from '../lib/confetti'

const SHOW_MS = 3200

/**
 * Shows earned moments one after another: short pop-in + confetti, or a plain message when the
 * device asks for reduced motion. Many at once (e.g. after being offline) become one summary.
 */
export default function Celebration({ queue, onDone }: { queue: AchievementEvent[]; onDone: () => void }) {
  const current = queue[0]
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (!current) return
    if (!reduced) confetti({ x: window.innerWidth / 2, y: 120 })
    const timer = window.setTimeout(onDone, SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [current, reduced, onDone])

  if (!current) return null
  const icon = BADGES.find((b) => b.kind === current.kind)?.icon ?? '🏅'
  const text = queue.length > 3 ? `${queue.length} neue Erfolge freigeschaltet – schau in der Statistik nach!` : celebrate(current)
  return (
    <div
      role="status"
      onClick={onDone}
      className={`fixed inset-x-4 top-4 z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-amber-50 p-4 text-amber-950 shadow-lg ring-1 ring-amber-300 dark:bg-amber-950 dark:text-amber-50 dark:ring-amber-700 ${reduced ? '' : 'animate-[pop-in_300ms_ease-out]'}`}
    >
      <span aria-hidden="true" className="text-3xl">
        {icon}
      </span>
      <span className="font-medium">{text}</span>
    </div>
  )
}
