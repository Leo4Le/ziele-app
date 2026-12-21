import { describe, expect, it, vi } from 'vitest'
import { adoptOwner, applyPending, isNetworkMessage, pending, type Write } from './offline'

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
      {
        id: 'c',
        title: 'C2',
        status: 'open',
        goal_id: null,
        completed_at: null,
        parent_task_id: null,
        moved_to_id: null,
        tag_ids: [],
        notes: null,
        checklist: [],
        estimate_minutes: null,
        recurring_id: null,
      },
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

describe('adoptOwner', () => {
  const store = new Map<string, string>()
  const fake = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  }
  // Object.keys(localStorage) lists the stored keys in a browser; mimic that.
  const storage = new Proxy(fake, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) })

  it('keeps data for the same user, discards it for another user', () => {
    vi.stubGlobal('localStorage', storage)
    expect(adoptOwner('alice')).toBe(false) // first account on this device
    store.set('offline-queue', '[{"table":"tasks","kind":"delete","id":"x"}]')
    store.set('cache:heute:day', '[]')
    store.set('other-setting', '1')

    expect(adoptOwner('alice')).toBe(false)
    expect(pending()).toHaveLength(1)

    expect(adoptOwner('bob')).toBe(true) // account switch
    expect(pending()).toHaveLength(0)
    expect(store.has('cache:heute:day')).toBe(false)
    expect(store.get('other-setting')).toBe('1')
    vi.unstubAllGlobals()
  })
})
