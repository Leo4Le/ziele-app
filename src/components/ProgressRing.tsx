/** Ring that fills with the share of today's tasks that are done. */
export default function ProgressRing({ done, total }: { done: number; total: number }) {
  if (total === 0) return null
  const r = 22
  const c = 2 * Math.PI * r
  const all = done === total
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={`Heute ${done} von ${total} erledigt`}
      className="relative size-14 shrink-0"
    >
      <svg viewBox="0 0 56 56" className="size-14 -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="6" className="stroke-gray-200 dark:stroke-gray-800" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - done / total)}
          className={`motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500 ${all ? 'stroke-green-600' : 'stroke-blue-600'}`}
        />
      </svg>
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
        {done}/{total}
      </span>
    </div>
  )
}
