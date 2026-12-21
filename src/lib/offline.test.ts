import { describe, expect, it, vi } from 'vitest'
import { adoptOwner, applyPending, cachedRows, clearOfflineData, isNetworkMessage, pending, write, type Write } from './offline'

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
    adoptOwner('alice')
    store.set('offline-queue', '[{"table":"tasks","kind":"delete","id":"x"}]')
    store.set('cache:heute:day', '[]')
    store.set('other-setting', '1')

    adoptOwner('alice')
    expect(pending()).toHaveLength(1)

    adoptOwner('bob')
    expect(pending()).toHaveLength(0)
    expect(store.has('cache:heute:day')).toBe(false)
    expect(store.get('other-setting')).toBe('1')
    vi.unstubAllGlobals()
  })

  it('does not cache rows that arrive after sign-out (in-flight query)', async () => {
    vi.stubGlobal('localStorage', storage)
    store.clear()
    adoptOwner('alice')
    let resolve!: (v: { data: unknown; error: null }) => void
    const query = new Promise<{ data: unknown; error: null }>((r) => (resolve = r))
    const result = cachedRows('late', 'tasks', query)
    clearOfflineData() // signed out while the query was running
    resolve({ data: [{ id: 'x' }], error: null })
    expect((await result).data).toEqual([])
    expect(store.has('cache:late')).toBe(false)
    vi.unstubAllGlobals()
  })

  it('refuses writes without a signed-in owner and queues nothing', async () => {
    vi.stubGlobal('localStorage', storage)
    store.clear()
    const r = await write({ table: 'tasks', kind: 'delete', id: 'x' })
    expect(r.error?.message).toMatch(/nicht angemeldet/i)
    expect(pending()).toEqual([])
    vi.unstubAllGlobals()
  })
})
