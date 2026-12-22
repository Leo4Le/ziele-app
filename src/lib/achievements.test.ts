import { describe, expect, it } from 'vitest'
import type { Goal, Task } from '../types'
import { bestWeek, celebrateNow, desiredEvents, doneByWeek, flameLevel, perfectStreaks, streakRuns } from './achievements'

let n = 0
const t = (over: Partial<Task>) =>
  ({ id: `t${++n}`, title: 'x', level: 'day', status: 'open', priority: null, completed_at: null, planned_date: null, planned_week: null, ...over }) as Task
// done on a Berlin day at 10:00
const done = (date: string, over: Partial<Task> = {}) => t({ status: 'done', planned_date: date, completed_at: `${date}T09:00:00Z`, ...over })
const keys = (tasks: Task[], goals: Goal[] = []) => desiredEvents(tasks, goals).map((e) => e.key)

describe('perfectStreaks', () => {
  const today = '2026-12-22'
  it('counts days where every day task was done; days without day tasks do not break it', () => {
    const tasks = [
      done('2026-12-18'),
      done('2026-12-19'),
      // 20th: nothing planned → skipped
      done('2026-12-21'),
      done('2026-12-21'),
      t({ planned_date: '2026-12-22' }), // today still open: today does not count yet, streak continues
    ]
    expect(perfectStreaks(tasks, today)).toEqual({ current: 3, longest: 3 })
  })

  it('a moved task breaks the day, a dropped one does not count', () => {
    expect(perfectStreaks([done('2026-12-21'), t({ planned_date: '2026-12-21', status: 'moved' })], today).current).toBe(0)
    expect(perfectStreaks([done('2026-12-21'), t({ planned_date: '2026-12-21', status: 'dropped' })], today).current).toBe(1)
  })

  it('an unfinished past day breaks it; today counts once all is done', () => {
    const tasks = [done('2026-12-19'), t({ planned_date: '2026-12-20' }), done('2026-12-21'), done('2026-12-22')]
    expect(perfectStreaks(tasks, today)).toEqual({ current: 2, longest: 2 })
  })
})

describe('flameLevel', () => {
  it.each([
    [0, 0],
    [1, 1],
    [2, 1],
    [3, 2],
    [7, 3],
    [14, 4],
    [30, 5],
  ])('%i days → level %i', (d, l) => expect(flameLevel(d)).toBe(l))
})

describe('weeks and streak runs', () => {
  it('doneByWeek uses the Berlin completion week', () => {
    const m = doneByWeek([done('2026-12-21'), done('2026-12-27'), t({ status: 'done', completed_at: '2026-12-27T23:30:00Z' })]) // last = Mo 28.12. Berlin
    expect(m).toEqual(new Map([['2026-12-21', 2], ['2026-12-28', 1]]))
  })

  it('streakRuns finds runs of consecutive days', () => {
    expect(streakRuns(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06'])).toEqual([
      { start: '2026-12-01', length: 2 },
      { start: '2026-12-04', length: 3 },
    ])
  })

  it('bestWeek is the week with the most completions (earliest on a tie)', () => {
    expect(bestWeek([done('2026-12-14'), done('2026-12-21'), done('2026-12-22')])).toEqual({ week: '2026-12-21', count: 2 })
    expect(bestWeek([])).toBeNull()
  })
})

describe('desiredEvents', () => {
  it('nothing without completions', () => {
    expect(keys([t({ planned_date: '2026-12-21' })])).toEqual([])
  })

  it('first task, first task of each week, totals', () => {
    const tasks = Array.from({ length: 10 }, (_, i) => done(i < 9 ? '2026-12-21' : '2026-12-28'))
    expect(keys(tasks)).toEqual(expect.arrayContaining(['first', 'total-10', 'week-first:2026-12-21', 'week-first:2026-12-28']))
    expect(keys(tasks)).not.toContain('total-50')
  })

  it('≥ 10 in a week, repeatable per week', () => {
    const tasks = Array.from({ length: 10 }, () => done('2026-12-22'))
    expect(keys(tasks)).toContain('week-10:2026-12-21')
  })

  it('all week tasks done – a moved one prevents it, a dropped one does not count', () => {
    const wk = (status: Task['status']) =>
      t({ level: 'week', planned_week: '2026-12-21', status, completed_at: status === 'done' ? '2026-12-22T09:00:00Z' : null })
    expect(keys([wk('done'), wk('done'), wk('dropped')])).toContain('week-all:2026-12-21')
    expect(keys([wk('done'), wk('moved')])).not.toContain('week-all:2026-12-21')
    expect(keys([wk('done'), wk('open')])).not.toContain('week-all:2026-12-21')
  })

  it('streak of 7: +1 for every 7 days of a run', () => {
    const days = Array.from({ length: 15 }, (_, i) => `2026-12-${String(1 + i).padStart(2, '0')}`)
    const k = keys(days.map((d) => done(d)))
    expect(k.filter((x) => x.startsWith('streak-7:'))).toEqual(['streak-7:2026-12-01:1', 'streak-7:2026-12-01:2'])
  })

  it('record week only when an earlier record is beaten', () => {
    const k = keys([done('2026-12-14'), done('2026-12-21'), done('2026-12-22'), done('2026-12-28')])
    expect(k.filter((x) => x.startsWith('best-week'))).toEqual(['best-week:2026-12-21'])
  })

  it('first goal reached', () => {
    expect(keys([done('2026-12-21')], [{ status: 'done' } as Goal])).toContain('goal-1')
  })
})

describe('big moments: day, week, goal done', () => {
  it('day-all for every perfect day (moved breaks it, dropped ignored), dated by that day', () => {
    const ev = desiredEvents(
      [done('2026-12-21'), t({ planned_date: '2026-12-21', status: 'dropped' }), done('2026-12-22'), t({ planned_date: '2026-12-22', status: 'moved' })],
      [],
    )
    expect(ev.filter((e) => e.kind === 'day-all')).toEqual([{ key: 'day-all:2026-12-21', kind: 'day-all', value: 1, when: '2026-12-21' }])
  })

  it('goal-done per finished goal, with its title and completion day; week-all dated by the Sunday', () => {
    const goals = [
      { id: 'g1', title: 'Klausur', status: 'done', completed_at: '2026-12-22T10:00:00Z' },
      { id: 'g2', title: 'Offen', status: 'open', completed_at: null },
    ] as Goal[]
    const ev = desiredEvents([t({ level: 'week', planned_week: '2026-12-21', status: 'done', completed_at: '2026-12-22T09:00:00Z' })], goals)
    expect(ev.find((e) => e.kind === 'goal-done')).toEqual({ key: 'goal-done:g1', kind: 'goal-done', label: 'Klausur', when: '2026-12-22' })
    expect(ev.find((e) => e.kind === 'week-all')?.when).toBe('2026-12-27')
  })

  it('celebrateNow: dated moments only from yesterday on, undated ones always', () => {
    const today = '2026-12-22'
    expect(celebrateNow({ key: 'a', kind: 'day-all', when: '2026-12-22' }, today)).toBe(true)
    expect(celebrateNow({ key: 'a', kind: 'day-all', when: '2026-12-21' }, today)).toBe(true)
    expect(celebrateNow({ key: 'a', kind: 'day-all', when: '2026-12-20' }, today)).toBe(false)
    expect(celebrateNow({ key: 'a', kind: 'first' }, today)).toBe(true)
  })
})
