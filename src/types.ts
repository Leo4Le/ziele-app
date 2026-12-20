// Mirrors supabase/schema.sql. Dates are 'YYYY-MM-DD', timestamps ISO strings.

export type GoalStatus = 'open' | 'done' | 'dropped'
export type TaskStatus = 'open' | 'done' | 'moved' | 'dropped'

export interface Goal {
  id: string
  user_id: string
  title: string
  description: string | null
  month: string
  status: GoalStatus
  color: string | null
  created_at: string
  completed_at: string | null
  updated_at: string
}

export interface Task {
  id: string
  user_id: string
  title: string
  level: 'week' | 'day'
  goal_id: string | null
  parent_task_id: string | null
  planned_week: string | null
  planned_date: string | null
  status: TaskStatus
  moved_to_id: string | null
  priority: 1 | 2 | 3 | null
  deadline: string | null
  created_at: string
  completed_at: string | null
  updated_at: string
}
