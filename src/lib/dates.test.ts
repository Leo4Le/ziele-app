import { describe, expect, it } from 'vitest'
import { addDays, berlinToday } from './dates'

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
