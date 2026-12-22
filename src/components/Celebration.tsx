import { useEffect } from 'react'
import { BIG, celebrate, type AchievementEvent } from '../lib/achievements'
import { confetti } from '../lib/confetti'
import BadgeIcon from './BadgeIcon'

const SHOW_MS = 3200

/**
 * Shows earned moments one after another: short pop-in + confetti, or a plain message when the
 * device asks for reduced motion. Day/week/goal done get a bigger card in the middle with more
 * confetti. Many at once (e.g. after being offline) become one summary.
 */
export default function Celebration({ queue, onDone }: { queue: AchievementEvent[]; onDone: () => void }) {
  const current = queue[0]
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const summary = queue.length > 3
  const big = !!current && !summary && BIG.includes(current.kind)

  useEffect(() => {
    if (!current) return
    if (!reduced) {
      const y = big ? window.innerHeight / 2 : 120
      const xs = big ? [0.25, 0.5, 0.75] : [0.5]
      xs.forEach((x, i) => window.setTimeout(() => confetti({ x: window.innerWidth * x, y }), i * 150))
    }
    const timer = window.setTimeout(onDone, SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [current, reduced, big, onDone])

  if (!current) return null
  const text = summary ? `${queue.length} neue Erfolge freigeschaltet – schau in der Statistik nach!` : celebrate(current)
  const motion = reduced ? '' : 'animate-[pop-in_300ms_ease-out]'
  if (big)
    return (
      <div role="status" onClick={onDone} className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 p-6">
        <div
          className={`flex max-w-xs flex-col items-center gap-3 rounded-3xl bg-white p-6 text-center text-gray-900 shadow-2xl ring-2 ring-amber-300 dark:bg-gray-900 dark:text-gray-100 dark:ring-amber-700 ${motion}`}
        >
          <BadgeIcon kind={current.kind} className="size-16 text-amber-500" />
          <span className="text-xl font-bold">{text}</span>
        </div>
      </div>
    )
  return (
    <div
      role="status"
      onClick={onDone}
      className={`fixed inset-x-4 top-4 z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-amber-50 p-4 text-amber-950 shadow-lg ring-1 ring-amber-300 dark:bg-amber-950 dark:text-amber-50 dark:ring-amber-700 ${motion}`}
    >
      <BadgeIcon kind={current.kind} className="size-8 shrink-0 text-amber-600 dark:text-amber-400" />
      <span className="font-medium">{text}</span>
    </div>
  )
}
