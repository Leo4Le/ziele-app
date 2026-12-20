import { useState } from 'react'
import { useTags } from '../hooks/useTags'
import { write } from '../lib/offline'
import type { Tag } from '../types'
import { ErrorBox } from './TaskList'

// Default colours offered for new tags (from Tailwind's 600 steps, readable on light and dark).
const PALETTE = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#9333ea', '#0891b2', '#db2777', '#4b5563']

/** Create, recolour, rename and delete categories. */
export default function TagManager() {
  const { tags, run, busy, error } = useTags()
  const [name, setName] = useState('')

  function add() {
    const trimmed = name.trim()
    if (!trimmed) return
    if (tags.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) return
    setName('')
    const color = PALETTE[tags.length % PALETTE.length]
    void run(() => write({ table: 'tags', kind: 'insert', rows: [{ id: crypto.randomUUID(), name: trimmed, color }] }))
  }

  const update = (t: Tag, values: Partial<Tag>) => void run(() => write({ table: 'tags', kind: 'update', id: t.id, values }))

  function rename(t: Tag) {
    const next = window.prompt('Kategorie umbenennen', t.name)?.trim()
    if (next && next !== t.name) update(t, { name: next })
  }

  function remove(t: Tag) {
    if (window.confirm(`Kategorie „${t.name}“ löschen? Die Aufgaben bleiben erhalten.`))
      void run(() => write({ table: 'tags', kind: 'delete', id: t.id }))
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Kategorien</h2>
      <ErrorBox error={error} />
      <ul className="flex flex-col gap-1">
        {tags.map((t) => (
          <li key={t.id} className="flex items-center gap-2">
            <input
              type="color"
              defaultValue={t.color}
              aria-label={`Farbe von ${t.name}`}
              // Save on blur: React's onChange fires on every drag step in the picker.
              onBlur={(e) => e.target.value !== t.color && update(t, { color: e.target.value })}
              className="size-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span className="flex-1">{t.name}</span>
            <button disabled={busy} onClick={() => rename(t)} className="text-sm text-gray-500">
              umbenennen
            </button>
            <button disabled={busy} onClick={() => remove(t)} className="text-sm text-gray-500">
              löschen
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <label htmlFor="new-tag" className="sr-only">
          Neue Kategorie
        </label>
        <input
          id="new-tag"
          placeholder="Neue Kategorie, z. B. Uni"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
        />
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          Hinzufügen
        </button>
      </form>
    </section>
  )
}
