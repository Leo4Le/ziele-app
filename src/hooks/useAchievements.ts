import { createContext, useContext } from 'react'
import type { Goal, Task } from '../types'

export interface StoredEvent {
  key: string
  kind: string
  value: number | null
  earned_at: string
}

export interface AchievementsData {
  tasks: Task[] // all tasks of the account
  goals: Goal[]
  events: StoredEvent[] // stored achievement_events
  ready: boolean
}

export const AchievementsContext = createContext<AchievementsData>({ tasks: [], goals: [], events: [], ready: false })

/** Data for flames and badges, kept in sync by <AchievementsProvider>. */
export const useAchievements = () => useContext(AchievementsContext)
