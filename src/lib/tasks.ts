// Shared task writes, as ops for useRunner. All go through the offline queue.
import type { Op } from '../hooks/useRunner'
import type { Task } from '../types'
import { write } from './offline'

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

export const removeOp =
  (t: Task): Op =>
  () =>
    write({ table: 'tasks', kind: 'delete', id: t.id })

export const dropOp = (t: Task): Op => updateTaskOp(t.id, { status: 'dropped' })

/** Moving = a new task at the target + the old one marked 'moved', so the original plan stays in the stats. */
export const moveOp =
  (t: Task, target: { planned_date: string } | { planned_week: string }): Op =>
  async () => {
    const id = crypto.randomUUID()
    const { title, level, goal_id, parent_task_id, priority, deadline } = t
    const inserted = await write({
      table: 'tasks',
      kind: 'insert',
      rows: [{ id, title, level, goal_id, parent_task_id, priority, deadline, ...target }],
    })
    if (inserted.error) return inserted
    return write({ table: 'tasks', kind: 'update', id: t.id, values: { status: 'moved', moved_to_id: id } })
  }

export const confirmRemove = (t: Task) => window.confirm(`„${t.title}“ löschen?`)
