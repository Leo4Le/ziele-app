import type { ReactNode } from 'react'

/** Toggle button in a pill row (period / mode choice). */
export function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm ${active ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 dark:border-gray-700'}`}
    >
      {children}
    </button>
  )
}

/** ‹ title › header for stepping through weeks, months or years. */
export function PeriodNav({
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
  prevDisabled,
  nextDisabled,
  children,
}: {
  prevLabel: string
  nextLabel: string
  onPrev: () => void
  onNext: () => void
  prevDisabled?: boolean
  nextDisabled?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between">
      <button aria-label={prevLabel} disabled={prevDisabled} onClick={onPrev} className="px-3 text-xl disabled:opacity-30">
        ‹
      </button>
      {children}
      <button aria-label={nextLabel} disabled={nextDisabled} onClick={onNext} className="px-3 text-xl disabled:opacity-30">
        ›
      </button>
    </div>
  )
}
