// Shared task writes, as ops for useRunner. All go through the offline queue.
import type { Op } from '../hooks/useRunner'
import type { Task } from '../types'
import { write } from './offline'
import { offerUndo } from './undo'

type NewTask = Partial<Task> & Pick<Task, 'title' | 'level'>

/** Insert tasks with client-side ids, so later queued writes can reference them offline. */
export const insertTasksOp =
  (rows: NewTask[]): Op =>
  () =>
    write({ table: 'tasks', kind: 'insert', rows: rows.map((r) => ({ id: crypto.randomUUID(), ...r })) })

export const updateTaskOp =
  (id: string, values: Partial<Task>): Op =>
  () =>
    write({ table: 'tasks', kind: 'update', id, values })

export const toggleOp = (t: Task): Op => {
  const done = t.status !== 'done'
  return updateTaskOp(t.id, { status: done ? 'done' : 'open', completed_at: done ? new Date().toISOString() : null })
}

/** Deletes at once and offers undo, which re-inserts the row unchanged (same id, all fields). */
export const removeOp =
  (t: Task): Op =>
  async () => {
    const res = await write({ table: 'tasks', kind: 'delete', id: t.id })
    if (!res.error) offerUndo(`„${t.title}“ gelöscht`, () => write({ table: 'tasks', kind: 'insert', rows: [{ ...t }] }))
    return res
  }

export const dropOp = (t: Task): Op => updateTaskOp(t.id, { status: 'dropped' })

/** Moving = a new task at the target + the old one marked 'moved', so the original plan stays in the stats. */
export const moveOp =
  (t: Task, target: { planned_date: string } | { planned_week: string }): Op =>
  async () => {
    const id = crypto.randomUUID()
    // recurring_id stays with the original: the copy is not that rule's instance for the new date
    const { title, level, goal_id, parent_task_id, priority, deadline, tag_ids, notes, checklist, estimate_minutes } = t
    const inserted = await write({
      table: 'tasks',
      kind: 'insert',
      rows: [{ id, title, level, goal_id, parent_task_id, priority, deadline, tag_ids, notes, checklist, estimate_minutes, ...target }],
    })
    if (inserted.error) return inserted
    return write({ table: 'tasks', kind: 'update', id: t.id, values: { status: 'moved', moved_to_id: id } })
  }

