import { describe, expect, it } from 'vitest'
import type { Goal, Task } from '../types'
import { mostMoved, recap, topWords, yearByMonth } from './recap'

const t = (over: Partial<Task>) =>
  ({ id: crypto.randomUUID(), title: 'x', level: 'day', goal_id: null, status: 'open', completed_at: null, ...over }) as Task

describe('topWords', () => {
  it('lowercases, strips punctuation, drops stop words and short words, counts', () => {
    expect(
      topWords(['Mathe lernen!', 'mathe: Übungsblatt machen', 'Für die Mathe-Klausur lernen', 'Ab zu', 'E-Mail'], 3),
    ).toEqual([
      { word: 'mathe', count: 3 },
      { word: 'lernen', count: 2 },
      { word: 'klausur', count: 1 }, // ties sorted alphabetically; hyphens split words
    ])
  })
})

describe('mostMoved', () => {
  it('returns the title moved most often, or null', () => {
    expect(
      mostMoved([
        t({ title: 'Steuer', status: 'moved' }),
        t({ title: 'Steuer', status: 'moved' }),
        t({ title: 'Sport', status: 'moved' }),
        t({ title: 'Steuer', status: 'open' }),
      ]),
    ).toEqual({ title: 'Steuer', count: 2 })
    expect(mostMoved([t({})])).toBeNull()
  })
})

describe('recap', () => {
  const from = '2026-12-01'
  const to = '2026-12-31'
  const tasks = [
    t({ planned_date: '2026-12-14', status: 'done', completed_at: '2026-12-14T09:00:00Z', created_at: '2026-12-10T10:00:00Z' }),
    t({ planned_date: '2026-12-14', status: 'done', completed_at: '2026-12-14T09:30:00Z', created_at: '2026-12-10T10:00:00Z' }),
    t({ planned_date: '2026-12-15', status: 'done', completed_at: '2026-12-15T15:00:00Z', created_at: '2026-12-10T10:00:00Z' }),
    t({ planned_date: '2026-12-16', status: 'dropped', created_at: '2026-12-10T10:00:00Z' }),
    t({ planned_date: '2026-12-16', status: 'moved', created_at: '2026-12-10T10:00:00Z' }),
    t({ planned_date: '2026-11-30', status: 'done', completed_at: '2026-11-30T09:00:00Z', created_at: '2026-11-29T10:00:00Z' }),
  ]
  const goals = [
    { id: 'g1', title: 'Klausur', status: 'done', month: '2026-12-01' },
    { id: 'g2', title: 'Sport', status: 'open', month: '2026-12-01' },
  ] as Goal[]

  it('summarises the month', () => {
    const r = recap(tasks, goals, from, to, 0.5)
    expect(r.created).toBe(5)
    expect(r.rate.done).toBe(3)
    expect(r.rate.rate).toBe(1) // 3 done, 1 dropped (not counted), 1 moved
    expect(r.rateChange).toBe(0.5)
    expect(r.goalsDone.map((g) => g.title)).toEqual(['Klausur'])
    expect(r.goalsTotal).toBe(2)
    expect(r.bestDay).toEqual({ date: '2026-12-14', count: 2 })
    expect(r.bestWeekday).toBe(0) // Monday
    expect(r.bestHour).toBe(10) // 09:00Z = 10:00 Berlin
    expect(r.longestStreak).toBe(2)
  })

  it('handles an empty month', () => {
    const r = recap([], [], from, to, null)
    expect(r.bestDay).toBeNull()
    expect(r.bestWeekday).toBeNull()
    expect(r.rateChange).toBeNull()
  })
})

describe('yearByMonth', () => {
  it('rate and done count per month, best and weakest by each', () => {
    const tasks = [
      t({ planned_date: '2026-01-05', status: 'done', completed_at: '2026-01-05T10:00:00Z' }),
      t({ planned_date: '2026-01-06', status: 'open' }),
      t({ planned_date: '2026-03-02', status: 'done', completed_at: '2026-03-02T10:00:00Z' }),
      t({ planned_date: '2026-03-03', status: 'done', completed_at: '2026-03-03T10:00:00Z' }),
      t({ planned_date: '2026-05-04', status: 'dropped' }),
    ]
    const y = yearByMonth(tasks, '2026')
    expect(y.months).toHaveLength(12)
    expect(y.months[0]).toMatchObject({ month: '2026-01-01', rate: 0.5, done: 1 })
    expect(y.months[1]).toMatchObject({ rate: null, done: 0 })
    expect(y.bestByRate?.month).toBe('2026-03-01')
    expect(y.worstByRate?.month).toBe('2026-05-01') // months without tasks are ignored
    expect(y.bestByCount?.month).toBe('2026-03-01')
    expect(y.worstByCount?.month).toBe('2026-05-01')
  })
})
