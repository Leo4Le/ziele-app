import { describe, expect, it } from 'vitest'
import type { RecurringTask, Task } from '../types'
import { dueInstances } from './recurring'

const rule = (over: Partial<RecurringTask>): RecurringTask => ({
  id: 'r1',
  title: 'Sport',
  level: 'day',
  weekdays: [],
  goal_id: null,
  tag_ids: [],
  start_date: '2026-01-01',
  active: true,
  ...over,
})

describe('dueInstances', () => {
  const today = '2026-12-16' // Wednesday (ISO 3), week starts 2026-12-14

  it('creates today’s instance for daily rules and rules on this weekday', () => {
    const rows = dueInstances([rule({}), rule({ id: 'r2', weekdays: [3] }), rule({ id: 'r3', weekdays: [1, 5] })], [], today)
    expect(rows.map((r) => r.recurring_id)).toEqual(['r1', 'r2'])
    expect(rows[0]).toMatchObject({ title: 'Sport', level: 'day', planned_date: today, recurring_id: 'r1' })
  })

  it('creates the week instance for week rules', () => {
    const rows = dueInstances([rule({ level: 'week' })], [], today)
    expect(rows).toEqual([expect.objectContaining({ level: 'week', planned_week: '2026-12-14', recurring_id: 'r1' })])
  })

  it('skips existing instances, inactive rules and rules that start later', () => {
    const existing = [{ recurring_id: 'r1', planned_date: today, planned_week: null, level: 'day' }] as Task[]
    const rows = dueInstances(
      [rule({}), rule({ id: 'r2', active: false }), rule({ id: 'r3', start_date: '2026-12-17' })],
      existing,
      today,
    )
    expect(rows).toEqual([])
  })

  it('copies goal and tags', () => {
    const [row] = dueInstances([rule({ goal_id: 'g1', tag_ids: ['t1'] })], [], today)
    expect(row).toMatchObject({ goal_id: 'g1', tag_ids: ['t1'] })
  })
})
