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

/** Streichen = status 'dropped' (nothing is deleted), with an undo offer that restores the old status. */
export const dropOp =
  (t: Task): Op =>
  async () => {
    const res = await write({ table: 'tasks', kind: 'update', id: t.id, values: { status: 'dropped' } })
    if (!res.error) offerUndo('Aufgabe gestrichen', () => write({ table: 'tasks', kind: 'update', id: t.id, values: { status: t.status } }))
    return res
  }

/** Where a task can be (re)planned: a day (becomes a day task) or a week (becomes a week task). */
export type Target = { planned_date: string } | { planned_week: string }

/** Moving = a new task at the target + the old one marked 'moved', so the original plan stays in the stats. */
export const moveOp =
  (t: Task, target: Target): Op =>
  async () => {
    const id = crypto.randomUUID()
    // recurring_id stays with the original: the copy is not that rule's instance for the new date
    const { title, goal_id, parent_task_id, priority, deadline, tag_ids, notes, checklist, estimate_minutes } = t
    // the target decides the level: a week task moved to a day becomes a day task and vice versa
    const level = 'planned_date' in target ? 'day' : 'week'
    const inserted = await write({
      table: 'tasks',
      kind: 'insert',
      rows: [{ id, title, level, goal_id, parent_task_id, priority, deadline, tag_ids, notes, checklist, estimate_minutes, ...target }],
    })
    if (inserted.error) return inserted
    return write({ table: 'tasks', kind: 'update', id: t.id, values: { status: 'moved', moved_to_id: id } })
  }


/** Open tasks first, done ones at the end; otherwise keeps the given order (stable sort). */
export const openFirst = <T extends Pick<Task, 'status'>>(tasks: T[]) =>
  [...tasks].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'))
