import { describe, expect, it } from 'vitest'
import { addDays, addMonths, berlinToday, countdown, duration, isoWeek, monday, monthStart } from './dates'

describe('week and month helpers', () => {
  it('monday returns the Monday of the ISO week', () => {
    expect(monday('2026-12-20')).toBe('2026-12-14') // Sunday
    expect(monday('2026-12-14')).toBe('2026-12-14') // Monday
    expect(monday('2027-01-01')).toBe('2026-12-28') // Friday across year
  })

  it('isoWeek follows ISO 8601', () => {
    expect(isoWeek('2026-12-28')).toBe(53)
    expect(isoWeek('2027-01-04')).toBe(1)
  })

  it('monthStart and addMonths', () => {
    expect(monthStart('2026-12-20')).toBe('2026-12-01')
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01')
    expect(addMonths('2027-01-01', -1)).toBe('2026-12-01')
  })
})

describe('berlinToday', () => {
  it('uses the Berlin date, not the UTC date, shortly after midnight', () => {
    // 23:30 UTC on 31 Dec = 00:30 on 1 Jan in Berlin (winter time, UTC+1)
    expect(berlinToday(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
  })

  it('respects summer time (UTC+2)', () => {
    expect(berlinToday(new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01')
    expect(berlinToday(new Date('2026-06-30T21:30:00Z'))).toBe('2026-06-30')
  })
})

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })

  it('is not shifted by the DST change', () => {
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24')
  })
})

describe('countdown', () => {
  const now = new Date('2026-12-21T12:00:00Z')
  it.each([
    ['2026-12-24T12:00:00Z', { label: 'noch 3 T', level: 'normal' }],
    ['2026-12-22T15:30:00Z', { label: 'noch 1 T 3 h', level: 'normal' }],
    ['2026-12-21T20:00:00Z', { label: 'noch 8 h', level: 'soon' }],
    ['2026-12-21T12:40:00Z', { label: 'noch 40 min', level: 'soon' }],
    ['2026-12-21T11:00:00Z', { label: 'überfällig', level: 'overdue' }],
  ] as const)('%s', (deadline, expected) => {
    expect(countdown(deadline, now)).toEqual(expected)
  })
})

describe('duration', () => {
  it.each([
    [25, '25 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [150, '2 h 30 min'],
  ])('%i → %s', (m, s) => expect(duration(m)).toBe(s))
})
