import { describe, expect, it } from 'vitest'
import { remaining, start, tick, togglePause } from './pomodoro'

const MIN = 60_000

describe('pomodoro', () => {
  it('starts a 25-minute work phase', () => {
    const s = start('Mathe', 0)
    expect(s).toMatchObject({ task: 'Mathe', phase: 'work', endsAt: 25 * MIN, pausedLeft: null })
    expect(remaining(s, 10 * MIN)).toBe(15 * MIN)
  })

  it('switches work → 5-min break → work when time is up, and reports the switch', () => {
    let s = start('Mathe', 0)
    expect(tick(s, 24 * MIN)).toEqual({ state: s, finished: false })
    const r = tick(s, 25 * MIN)
    expect(r.finished).toBe(true)
    expect(r.state).toMatchObject({ phase: 'break', endsAt: 30 * MIN })
    s = r.state
    expect(tick(s, 30 * MIN).state).toMatchObject({ phase: 'work', endsAt: 55 * MIN })
  })

  it('pause keeps the remaining time, resume continues from now', () => {
    const paused = togglePause(start('Mathe', 0), 10 * MIN)
    expect(paused).toMatchObject({ endsAt: null, pausedLeft: 15 * MIN })
    expect(remaining(paused, 99 * MIN)).toBe(15 * MIN)
    expect(tick(paused, 99 * MIN).finished).toBe(false)
    expect(togglePause(paused, 100 * MIN)).toMatchObject({ endsAt: 115 * MIN, pausedLeft: null })
  })
})
