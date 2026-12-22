import { describe, expect, it } from 'vitest'
import { backupHintDue, toPrune } from './localBackup'

describe('toPrune', () => {
  it('keeps the newest 7 days, whatever the input order', () => {
    const dates = ['2026-12-10', '2026-12-21', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-14']
    expect(toPrune(dates).sort()).toEqual(['2026-12-10', '2026-12-14'])
  })
  it('nothing to prune with 7 or fewer', () => {
    expect(toPrune(['2026-12-20', '2026-12-21'])).toEqual([])
  })
})

describe('backupHintDue', () => {
  const now = new Date('2026-12-22T10:00:00Z')
  it('due when never shown or at least 7 days since the last download/dismiss', () => {
    expect(backupHintDue(null, now)).toBe(true)
    expect(backupHintDue('2026-12-15T10:00:00Z', now)).toBe(true)
    expect(backupHintDue('2026-12-16T10:00:00Z', now)).toBe(false)
    expect(backupHintDue('kaputt', now)).toBe(true)
  })
})
