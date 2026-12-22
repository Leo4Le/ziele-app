import { Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { save as savePomodoro, start } from '../lib/pomodoro'
import { updateTaskOp } from '../lib/tasks'
import type { Op } from '../hooks/useRunner'
import type { ChecklistItem, Tag, Task } from '../types'

/** Modal to edit one task's details. Saves all changes at once on "Speichern". */
export default function TaskDetail({
  task,
  tags,
  onClose,
  run,
}: {
  task: Task
  tags: Tag[]
  onClose: () => void
  run: (...ops: Op[]) => Promise<void>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState(task.title)
  const [tagIds, setTagIds] = useState(task.tag_ids ?? [])
  const [deadline, setDeadline] = useState(toLocalInput(task.deadline))
  const [notes, setNotes] = useState(task.notes ?? '')
  const [estimate, setEstimate] = useState(task.estimate_minutes ? String(task.estimate_minutes) : '')
  const [checklist, setChecklist] = useState<ChecklistItem[]>(task.checklist ?? [])
  const [newItem, setNewItem] = useState('')

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  function save() {
    const values: Partial<Task> = {}
    if (title.trim() && title.trim() !== task.title) values.title = title.trim()
    if (tagIds.join() !== (task.tag_ids ?? []).join()) values.tag_ids = tagIds
    if (deadline !== toLocalInput(task.deadline)) values.deadline = deadline ? new Date(deadline).toISOString() : null
    if (notes.trim() !== (task.notes ?? '')) values.notes = notes.trim() || null
    const minutes = Math.round(Number(estimate)) || null // empty, 0 or invalid = no estimate
    if (minutes !== task.estimate_minutes && (minutes === null || (minutes > 0 && minutes <= 1440))) values.estimate_minutes = minutes
    if (JSON.stringify(checklist) !== JSON.stringify(task.checklist ?? [])) values.checklist = checklist
    if (Object.keys(values).length) void run(updateTaskOp(task.id, values))
    onClose()
  }

  function addItem() {
    if (!newItem.trim()) return
    setChecklist([...checklist, { id: crypto.randomUUID(), title: newItem.trim(), done: false }])
    setNewItem('')
  }

  const toggleTag = (id: string) => setTagIds(tagIds.includes(id) ? tagIds.filter((x) => x !== id) : [...tagIds, id])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="task-detail-title"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-xl bg-white p-0 text-gray-900 backdrop:bg-black/40 dark:bg-gray-900 dark:text-gray-100"
    >
      <form
        method="dialog"
        className="flex flex-col gap-4 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <h2 id="task-detail-title" className="text-lg font-semibold">
          Aufgabe bearbeiten
        </h2>
        <label className="flex flex-col gap-1 text-sm">
          Titel
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-md border border-gray-300 bg-transparent px-3 py-2 text-base dark:border-gray-700"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Deadline
          <span className="flex gap-2">
            <input
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-gray-300 bg-transparent px-3 py-2 text-base dark:border-gray-700"
            />
            {deadline && (
              <button type="button" onClick={() => setDeadline('')} className="text-gray-500">
                entfernen
              </button>
            )}
          </span>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Zeitschätzung (Minuten)
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            value={estimate}
            onChange={(e) => setEstimate(e.target.value)}
            placeholder="z. B. 30"
            className="w-32 rounded-md border border-gray-300 bg-transparent px-3 py-2 text-base dark:border-gray-700"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Notizen
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="rounded-md border border-gray-300 bg-transparent px-3 py-2 text-base dark:border-gray-700"
          />
        </label>

        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="mb-1">Unteraufgaben</legend>
          <ul className="flex flex-col gap-1">
            {checklist.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={`c-${item.id}`}
                  checked={item.done}
                  onChange={() => setChecklist(checklist.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))}
                  className="size-4 accent-blue-600"
                />
                <label htmlFor={`c-${item.id}`} className={`flex-1 text-base ${item.done ? 'text-gray-400 line-through' : ''}`}>
                  {item.title}
                </label>
                <button
                  type="button"
                  aria-label={`${item.title} entfernen`}
                  onClick={() => setChecklist(checklist.filter((c) => c.id !== item.id))}
                  className="px-2 text-gray-400"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <span className="flex gap-2">
            <input
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => {
                // Enter adds the item instead of submitting (= closing) the dialog
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addItem()
                }
              }}
              placeholder="Unteraufgabe hinzufügen"
              aria-label="Unteraufgabe hinzufügen"
              className="min-w-0 flex-1 rounded-md border border-gray-300 bg-transparent px-3 py-1.5 text-base dark:border-gray-700"
            />
            <button type="button" onClick={addItem} className="text-blue-600 dark:text-blue-400">
              +
            </button>
          </span>
        </fieldset>

        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="mb-1">Kategorien</legend>
          {tags.length === 0 ? (
            <p className="text-gray-500">Noch keine Kategorien. Lege sie unter Einstellungen an (Zahnrad oben rechts).</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <label
                  key={t.id}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-300 px-2 py-1 has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50 dark:border-gray-700 dark:has-[:checked]:bg-blue-950"
                >
                  <input type="checkbox" checked={tagIds.includes(t.id)} onChange={() => toggleTag(t.id)} className="sr-only" />
                  <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: t.color }} />
                  {t.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              savePomodoro(start(title.trim() || task.title, Date.now()))
              onClose()
            }}
            className="mr-auto rounded-md px-3 py-2 text-red-700 dark:text-red-400"
          >
            <Timer aria-hidden="true" className="mr-1 inline size-4 align-[-3px]" />
            Fokus 25 min
          </button>
          <button type="button" onClick={onClose} className="rounded-md px-4 py-2 text-gray-600 dark:text-gray-300">
            Abbrechen
          </button>
          <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white">
            Speichern
          </button>
        </div>
      </form>
    </dialog>
  )
}

/** ISO timestamp → value for <input type="datetime-local"> in the device's time zone. */
function toLocalInput(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
