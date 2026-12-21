import { describe, expect, it } from 'vitest'
import type { Goal, Task } from '../types'
import { achievements } from './achievements'

const t = (over: Partial<Task>) =>
  ({ id: crypto.randomUUID(), title: 'x', level: 'day', status: 'open', priority: null, completed_at: null, ...over }) as Task
const earned = (tasks: Task[], goals: Goal[] = []) =>
  achievements(tasks, goals, '2026-12-21')
    .filter((a) => a.earned)
    .map((a) => a.id)

describe('achievements', () => {
  it('nothing without done tasks', () => {
    expect(earned([t({})])).toEqual([])
  })

  it('first done, early bird (before 7:00 Berlin) and night owl (from 23:00 Berlin)', () => {
    const tasks = [
      t({ status: 'done', planned_date: '2026-12-21', completed_at: '2026-12-21T05:30:00Z' }), // 06:30 Berlin
      t({ status: 'done', planned_date: '2026-12-20', completed_at: '2026-12-20T22:15:00Z' }), // 23:15 Berlin
    ]
    expect(earned(tasks)).toEqual(expect.arrayContaining(['done-1', 'early-bird', 'night-owl']))
    expect(earned(tasks)).not.toContain('done-10')
  })

  it('perfect day needs ≥ 3 day tasks of one day, all done; moved ones do not count', () => {
    const day = (status: Task['status']) => t({ status, planned_date: '2026-12-21', completed_at: '2026-12-21T10:00:00Z' })
    expect(earned([day('done'), day('done'), day('done'), day('moved')])).toContain('perfect-day')
    expect(earned([day('done'), day('done'), day('open')])).not.toContain('perfect-day')
    expect(earned([day('done'), day('done')])).not.toContain('perfect-day')
  })

  it('top 3 done = three priority-1 day tasks of one day, all done', () => {
    const top = () => t({ status: 'done', priority: 1, planned_date: '2026-12-21', completed_at: '2026-12-21T10:00:00Z' })
    expect(earned([top(), top(), top()])).toContain('top-3')
  })

  it('streak and first goal', () => {
    const tasks = ['2026-12-19', '2026-12-20', '2026-12-21'].map((d) =>
      t({ status: 'done', planned_date: d, completed_at: `${d}T10:00:00Z` }),
    )
    expect(earned(tasks, [{ status: 'done' } as Goal])).toEqual(expect.arrayContaining(['streak-3', 'goal-1']))
  })

  it('reports progress towards unearned milestones', () => {
    const a = achievements([t({ status: 'done', completed_at: '2026-12-21T10:00:00Z' })], [], '2026-12-21')
    expect(a.find((x) => x.id === 'done-10')).toMatchObject({ earned: false, progress: 0.1 })
  })
})
