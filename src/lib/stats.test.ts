import { describe, expect, it } from 'vitest'
import type { Goal, Task } from '../types'
import { goalProgress } from './stats'

const goal = (over: Partial<Goal> = {}): Goal =>
  ({ id: 'g1', status: 'open', ...over }) as Goal
const task = (over: Partial<Task>): Task =>
  ({ id: crypto.randomUUID(), level: 'week', goal_id: 'g1', status: 'open', ...over }) as Task

describe('goalProgress', () => {
  it('counts done week tasks of the goal, ignoring moved ones and other goals', () => {
    const tasks = [
      task({ status: 'done' }),
      task({ status: 'open' }),
      task({ status: 'dropped' }),
      task({ status: 'moved' }),
      task({ status: 'done', goal_id: 'other' }),
      task({ status: 'done', level: 'day' }),
    ]
    expect(goalProgress(goal(), tasks)).toEqual({ done: 1, total: 3, percent: 33 })
  })

  it('is 100% when the goal is marked done manually', () => {
    expect(goalProgress(goal({ status: 'done' }), [task({})]).percent).toBe(100)
  })

  it('is 0% without tasks', () => {
    expect(goalProgress(goal(), [])).toEqual({ done: 0, total: 0, percent: 0 })
  })
})
