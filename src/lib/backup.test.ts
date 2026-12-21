import { describe, expect, it } from 'vitest'
import { csvToTasks, parseCsv, prepareImport, tasksToCsv, toCsv } from './backup'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

describe('CSV', () => {
  it('quotes fields with separators, quotes and line breaks; round-trips', () => {
    const csv = toCsv(['a', 'b'], [{ a: 'x;y', b: 'sagt "hallo"\nneu' }, { a: null, b: 3 }])
    expect(csv).toBe('a;b\r\n"x;y";"sagt ""hallo""\nneu"\r\n;3')
    expect(parseCsv(csv)).toEqual([
      ['a', 'b'],
      ['x;y', 'sagt "hallo"\nneu'],
      ['', '3'],
    ])
  })

  it('also reads comma-separated files and a BOM', () => {
    expect(parseCsv('﻿title,planned_date\nA,2026-12-21\n')).toEqual([
      ['title', 'planned_date'],
      ['A', '2026-12-21'],
    ])
  })

  it('tasksToCsv → csvToTasks keeps the importable fields', () => {
    const csv = tasksToCsv(
      [{ title: 'Mathe', level: 'day', planned_date: '2026-12-21', planned_week: null, status: 'done', deadline: null, completed_at: '2026-12-21T10:00:00.000Z', notes: 'a;b', estimate_minutes: 30, goal_id: null, tag_ids: ['t1'] } as never],
      [{ id: 't1', name: 'Uni', color: '#000000' }],
      [],
    )
    const { rows, skipped } = csvToTasks(csv)
    expect(skipped).toBe(0)
    expect(rows[0]).toMatchObject({ title: 'Mathe', level: 'day', planned_date: '2026-12-21', status: 'done', notes: 'a;b', estimate_minutes: 30 })
  })

  it('csvToTasks skips rows without title or valid date and defaults to day tasks', () => {
    const { rows, skipped } = csvToTasks('title;planned_date;status\nA;2026-12-21;\n;2026-12-21;\nB;gestern;\nC;2026-12-22;quatsch')
    expect(rows.map((r) => r.title)).toEqual(['A', 'C'])
    expect(rows[1]).toMatchObject({ level: 'day', status: 'open' })
    expect(skipped).toBe(2)
  })
})

describe('CSV formula injection', () => {
  it('prefixes cells that Excel would run as formulas and strips it on import', () => {
    const csv = toCsv(['title', 'planned_date'], [
      { title: '=HYPERLINK("x")', planned_date: '2026-12-21' },
      { title: '+1', planned_date: '2026-12-21' },
      { title: '-a', planned_date: '2026-12-21' },
      { title: '@b', planned_date: '2026-12-21' },
    ])
    expect(parseCsv(csv).slice(1).map((r) => r[0])).toEqual(["'=HYPERLINK(\"x\")", "'+1", "'-a", "'@b"])
    expect(csvToTasks(csv).rows.map((r) => r.title)).toEqual(['=HYPERLINK("x")', '+1', '-a', '@b'])
  })
})

describe('prepareImport (JSON backup)', () => {
  const backup = {
    app: 'ziele',
    version: 2,
    goals: [{ id: uuid(1), user_id: 'someone-else', title: 'Ziel', month: '2026-12-01', status: 'open' }],
    tags: [{ id: uuid(2), name: 'Uni', color: '#123456' }],
    tasks: [
      { id: uuid(3), title: 'Neu', level: 'day', planned_date: '2026-12-21', status: 'open', goal_id: uuid(1), evil: 'x' },
      { id: uuid(4), title: 'Schon da', level: 'day', planned_date: '2026-12-21', status: 'open' },
      { id: 'kaputt', title: 'Ohne gültige id', level: 'day', planned_date: '2026-12-21' },
    ],
  }

  it('keeps only known columns, never user_id, and skips existing ids and invalid rows', () => {
    const r = prepareImport(backup, new Set([uuid(4)]))
    expect(r.goals[0]).not.toHaveProperty('user_id')
    expect(r.tasks.map((t) => t.title)).toEqual(['Neu'])
    expect(r.tasks[0]).not.toHaveProperty('evil')
    expect(r.skipped).toBe(2)
  })

  it('rejects files that are not a Ziele backup', () => {
    expect(() => prepareImport({ foo: 1 }, new Set())).toThrow(/kein Ziele-Backup/)
  })
})
