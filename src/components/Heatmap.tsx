import { useEffect, useRef } from 'react'
import { addDays, monday, shortDate } from '../lib/dates'

// Sequential single-hue ramp (light → dark), separate steps for dark mode.
const levels = [
  'bg-gray-200 dark:bg-gray-800',
  'bg-blue-200 dark:bg-blue-900',
  'bg-blue-400 dark:bg-blue-700',
  'bg-blue-600 dark:bg-blue-500',
  'bg-blue-800 dark:bg-blue-300',
]
const level = (n: number, max: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)))

/** GitHub-style grid: one column per week, rows Monday–Sunday. */
export default function Heatmap({ days, from, to }: { days: Map<string, number>; from: string; to: string }) {
  const max = Math.max(1, ...days.values())
  const scroller = useRef<HTMLDivElement>(null)
  // Wide ranges (a year) overflow on phones: start scrolled to the most recent weeks.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [from, to])
  const weeks: string[][] = []
  for (let w = monday(from); w <= to; w = addDays(w, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(w, i)))
  }
  return (
    <div className="flex flex-col gap-2">
      <div ref={scroller} className="overflow-x-auto">
        <div className="flex gap-[3px]" role="img" aria-label="Erledigte Aufgaben pro Tag">
          {weeks.map((week) => (
            <div key={week[0]} className="flex flex-col gap-[3px]">
              {week.map((d) => {
                const n = days.get(d) ?? 0
                const outside = d < from || d > to
                return (
                  <div
                    key={d}
                    title={outside ? undefined : `${shortDate(d)}: ${n} erledigt`}
                    className={`size-3 rounded-[2px] ${outside ? 'opacity-0' : levels[level(n, max)]}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1 text-xs text-gray-500">
        weniger
        {levels.map((c) => (
          <span key={c} className={`size-3 rounded-[2px] ${c}`} />
        ))}
        mehr
      </div>
    </div>
  )
}
