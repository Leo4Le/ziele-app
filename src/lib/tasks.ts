// Shared task writes, as ops for useRunner.
import type { Op } from '../hooks/useRunner'
import type { Task } from '../types'
import { supabase } from './supabase'

export const toggleOp = (t: Task): Op => {
  const done = t.status !== 'done'
  return () =>
    supabase
      .from('tasks')
      .update({ status: done ? 'done' : 'open', completed_at: done ? new Date().toISOString() : null })
      .eq('id', t.id)
}

export const removeOp = (t: Task): Op => () => supabase.from('tasks').delete().eq('id', t.id)

export const dropOp = (t: Task): Op => () => supabase.from('tasks').update({ status: 'dropped' }).eq('id', t.id)

/** Moving = a new task at the target + the old one marked 'moved', so the original plan stays in the stats. */
export const moveOp =
  (t: Task, target: { planned_date: string } | { planned_week: string }): Op =>
  async () => {
    const { data, error } = await supabase
      .from('tasks')
      .insert({
        title: t.title,
        level: t.level,
        goal_id: t.goal_id,
        parent_task_id: t.parent_task_id,
        priority: t.priority,
        deadline: t.deadline,
        ...target,
      })
      .select('id')
      .single()
    if (error) return { error }
    return supabase.from('tasks').update({ status: 'moved', moved_to_id: data.id }).eq('id', t.id)
  }

export const confirmRemove = (t: Task) => window.confirm(`„${t.title}“ löschen?`)
