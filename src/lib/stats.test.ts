import { describe, expect, it } from 'vitest'
import type { Goal, Task } from '../types'
import {
  byHour,
  byWeekday,
  completionRate,
  dailyDone,
  goalForecast,
  goalProgress,
  periodRange,
  periodTasks,
  procrastinationIndex,
  rateByTag,
  streaks,
  weekReview,
  weeklyRates,
} from './stats'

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
    ]
    // dropped (gestrichen) counts like moved: neither done nor missed
    expect(goalProgress(goal(), tasks)).toEqual({ done: 1, total: 2, percent: 50 })
  })

  it('also counts day tasks linked directly to the goal, but not those under a week task (no double count)', () => {
    const tasks = [
      task({ status: 'open' }), // week task
      task({ status: 'done', level: 'day', parent_task_id: null }), // directly on the goal
      task({ status: 'open', level: 'day', parent_task_id: null }),
      task({ status: 'done', level: 'day', parent_task_id: 'w1' }), // part of a week task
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


const t = (over: Partial<Task>) =>
  ({ id: crypto.randomUUID(), level: 'day', goal_id: null, status: 'open', completed_at: null, ...over }) as Task

describe('periodTasks', () => {
  it('uses planned_date for day tasks and planned_week for week tasks', () => {
    const tasks = [
      t({ planned_date: '2026-12-01' }),
      t({ planned_date: '2026-11-30' }),
      t({ level: 'week', planned_week: '2026-11-30' }),
    ]
    expect(periodTasks(tasks, '2026-12-01', '2026-12-31')).toHaveLength(1)
    expect(periodTasks(tasks, '2026-11-30', '2026-12-31')).toHaveLength(3)
  })
})

describe('completionRate', () => {
  it('done / (done + open); moved and dropped counted separately', () => {
    const r = completionRate([
      t({ status: 'done' }),
      t({ status: 'done' }),
      t({ status: 'open' }),
      t({ status: 'dropped' }),
      t({ status: 'moved' }),
    ])
    expect(r).toEqual({ done: 2, open: 1, dropped: 1, moved: 1, total: 5, rate: 2 / 3, movedRate: 0.2 })
  })

  it('rate is null when nothing counts', () => {
    expect(completionRate([t({ status: 'moved' })]).rate).toBeNull()
  })
})

describe('weeklyRates', () => {
  it('one entry per ISO week in the range, null for empty weeks', () => {
    const r = weeklyRates(
      [t({ planned_date: '2026-12-02', status: 'done' }), t({ planned_date: '2026-12-03' })],
      '2026-11-30',
      '2026-12-13',
    )
    expect(r).toEqual([
      { week: '2026-11-30', rate: 0.5 },
      { week: '2026-12-07', rate: null },
    ])
  })
})

describe('completion-time stats (Berlin time)', () => {
  // 2026-12-14 is a Monday. 23:30 UTC = 00:30 Berlin next day.
  const done = [
    t({ status: 'done', completed_at: '2026-12-14T08:00:00Z' }), // Mo 09:00
    t({ status: 'done', completed_at: '2026-12-14T23:30:00Z' }), // Di 00:30
    t({ status: 'done', completed_at: '2026-12-15T09:10:00Z' }), // Di 10:10
    t({ status: 'open', completed_at: null }),
  ]

  it('dailyDone counts by Berlin date', () => {
    expect(dailyDone(done)).toEqual(new Map([['2026-12-14', 1], ['2026-12-15', 2]]))
  })

  it('byWeekday is Monday-first', () => {
    expect(byWeekday(done)).toEqual([1, 2, 0, 0, 0, 0, 0])
  })

  it('byHour uses the Berlin hour', () => {
    const h = byHour(done)
    expect([h[0], h[9], h[10]]).toEqual([1, 1, 1])
    expect(h.reduce((a, b) => a + b)).toBe(3)
  })
})

describe('streaks', () => {
  const days = new Map([
    ['2026-12-10', 1],
    ['2026-12-11', 2],
    ['2026-12-12', 1],
    ['2026-12-18', 1],
    ['2026-12-19', 3],
  ])

  it('current streak may end yesterday (today is not over yet)', () => {
    expect(streaks(days, '2026-12-20')).toEqual({ current: 2, longest: 3 })
  })

  it('current streak is 0 after a missed day', () => {
    expect(streaks(days, '2026-12-21')).toEqual({ current: 0, longest: 3 })
  })
})

describe('periodRange', () => {
  const today = '2026-12-16' // Wednesday
  it.each([
    ['week', '2026-12-14', '2026-12-20'],
    ['month', '2026-12-01', '2026-12-31'],
    ['3months', '2026-10-01', '2026-12-31'],
    ['year', '2026-01-01', '2026-12-31'],
  ] as const)('%s', (kind, from, to) => {
    expect(periodRange(kind, today)).toEqual({ from, to })
  })
})

describe('goalForecast', () => {
  // December has 31 days; on the 16th, 16/31 ≈ 52 % of the month has passed.
  it.each([
    [{ done: 4, total: 6, percent: 67 }, 'ahead', 6],
    [{ done: 3, total: 6, percent: 50 }, 'on-track', 6],
    [{ done: 1, total: 6, percent: 17 }, 'behind', 2],
  ] as const)('%o → %s', (progress, status, projected) => {
    expect(goalForecast(progress, '2026-12-01', '2026-12-16')).toMatchObject({ status, projected, timePercent: 52 })
  })

  it('has no forecast without tasks or outside the month', () => {
    expect(goalForecast({ done: 0, total: 0, percent: 0 }, '2026-12-01', '2026-12-16')).toBeNull()
    expect(goalForecast({ done: 1, total: 2, percent: 50 }, '2026-11-01', '2026-12-16')).toBeNull()
  })
})

describe('procrastinationIndex', () => {
  it('average number of moves per task (chains end at a non-moved task)', () => {
    const a3 = t({ id: 'a3', status: 'done' })
    const a2 = t({ id: 'a2', status: 'moved', moved_to_id: 'a3' })
    const a1 = t({ id: 'a1', status: 'moved', moved_to_id: 'a2' })
    const b = t({ id: 'b', status: 'open' })
    // chain a: moved twice, b: never → (2 + 0) / 2
    expect(procrastinationIndex([a1, a2, a3, b])).toBe(1)
    expect(procrastinationIndex([])).toBeNull()
  })

  it('a move whose copy lies outside the loaded tasks still counts', () => {
    expect(procrastinationIndex([t({ id: 'x', status: 'moved', moved_to_id: 'elsewhere' })])).toBe(1)
  })
})

describe('rateByTag', () => {
  it('completion rate per tag, skipping tags without tasks', () => {
    const tags = [
      { id: 'uni', name: 'Uni', color: '#2563eb' },
      { id: 'sport', name: 'Sport', color: '#16a34a' },
      { id: 'leer', name: 'Leer', color: '#000000' },
    ]
    const rows = rateByTag(
      [
        t({ status: 'done', tag_ids: ['uni'] }),
        t({ status: 'open', tag_ids: ['uni', 'sport'] }),
        t({ status: 'moved', tag_ids: ['sport'] }),
      ],
      tags,
    )
    expect(rows.map((r) => [r.tag.id, r.rate.rate, r.rate.moved])).toEqual([
      ['uni', 0.5, 0],
      ['sport', 0, 1],
    ])
  })
})

describe('weekReview', () => {
  it('splits a week into done / open / moved / dropped, summary ignores moved and dropped', () => {
    const r = weekReview([
      t({ status: 'done', title: 'a' }),
      t({ status: 'open', title: 'b' }),
      t({ status: 'moved', title: 'c' }),
      t({ status: 'dropped', title: 'd' }),
      t({ status: 'done', title: 'e' }),
    ])
    expect(r.done.map((x) => x.title)).toEqual(['a', 'e'])
    expect(r.open.map((x) => x.title)).toEqual(['b'])
    expect(r.moved).toHaveLength(1)
    expect(r.dropped).toHaveLength(1)
    expect(r.summary).toBe('2 von 3 erledigt')
  })
})
