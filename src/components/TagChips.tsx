import type { Tag } from '../types'

/** Coloured dot + name per tag. Ids of deleted tags are skipped. Text stays in text colour (not tag colour). */
export default function TagChips({ ids, tags }: { ids: string[]; tags: Tag[] }) {
  const shown = tags.filter((t) => ids.includes(t.id))
  if (shown.length === 0) return null
  return (
    <span className="flex flex-wrap gap-1">
      {shown.map((t) => (
        <span
          key={t.id}
          className="inline-flex items-center gap-1 rounded-full border border-gray-200 px-1.5 text-xs text-gray-600 dark:border-gray-700 dark:text-gray-300"
        >
          <span aria-hidden="true" className="size-2 rounded-full" style={{ background: t.color }} />
          {t.name}
        </span>
      ))}
    </span>
  )
}
