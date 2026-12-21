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
  // Migration 001
  tag_ids: string[]
  notes: string | null
  checklist: ChecklistItem[]
  estimate_minutes: number | null
  recurring_id: string | null
}

export interface ChecklistItem {
  id: string
  title: string
  done: boolean
}

export interface Tag {
  id: string
  name: string
  color: string // '#rrggbb'
}

export interface RecurringTask {
  id: string
  title: string
  level: 'week' | 'day'
  weekdays: number[] // ISO 1 = Mo … 7 = So; empty = every day
  goal_id: string | null
  tag_ids: string[]
  start_date: string
  active: boolean
}

export interface WeekReview {
  id: string
  week: string
  went_well: string | null
  improve: string | null
  next_focus: string | null
}

// Migration 002
export interface NotificationSettings {
  id: string
  timezone: string
  morning_enabled: boolean
  morning_time: string // 'HH:MM:SS'
  evening_enabled: boolean
  evening_time: string
  deadline_enabled: boolean
  deadline_hours_before: number
  sunday_review_enabled: boolean
  sunday_review_time: string
  monthly_recap_enabled: boolean
  streak_warning_enabled: boolean
  streak_warning_time: string
}
