import { describe, expect, it } from 'vitest'
import { applyPending, isNetworkMessage, type Write } from './offline'

type Row = { id: string; title: string; status: string; goal_id?: string | null }

describe('applyPending', () => {
  const rows: Row[] = [
    { id: 'a', title: 'A', status: 'open' },
    { id: 'b', title: 'B', status: 'open' },
  ]

  it('applies queued inserts, updates and deletes of the same table in order', () => {
    const queue: Write[] = [
      { table: 'tasks', kind: 'insert', rows: [{ id: 'c', title: 'C' }] },
      { table: 'tasks', kind: 'update', id: 'a', values: { status: 'done' } },
      { table: 'tasks', kind: 'delete', id: 'b' },
      { table: 'tasks', kind: 'update', id: 'c', values: { title: 'C2' } },
      { table: 'goals', kind: 'delete', id: 'a' },
    ]
    expect(applyPending(rows, 'tasks', queue)).toEqual([
      { id: 'a', title: 'A', status: 'done' },
      { id: 'c', title: 'C2', status: 'open', goal_id: null, completed_at: null, parent_task_id: null, moved_to_id: null },
    ])
  })

  it('does not duplicate an insert that already reached the server', () => {
    const queue: Write[] = [{ table: 'tasks', kind: 'insert', rows: [{ id: 'a', title: 'A' }] }]
    expect(applyPending(rows, 'tasks', queue)).toHaveLength(2)
  })

  it('leaves the input untouched', () => {
    applyPending(rows, 'tasks', [{ table: 'tasks', kind: 'update', id: 'a', values: { status: 'done' } }])
    expect(rows[0].status).toBe('open')
  })
})

describe('isNetworkMessage', () => {
  it.each(['TypeError: Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed'])(
    'recognises %s',
    (m) => expect(isNetworkMessage(m)).toBe(true),
  )
  it('ignores server errors', () => {
    expect(isNetworkMessage('new row violates row-level security policy')).toBe(false)
  })
})
