// Offline support: cached reads + a persistent queue of writes, replayed in order when back online.
// shortcut: conflict rule is "last write to reach the server wins" (updated_at is set by the DB trigger
// at replay time), fine for one user on two devices; upgrade to per-row updated_at checks if edits collide.
import { supabase } from './supabase'

type Table = 'tasks' | 'goals' | 'tags' | 'recurring_tasks' | 'week_reviews' | 'notification_settings' | 'push_subscriptions' | 'achievement_events'
type Values = Record<string, unknown>
export type Write =
  | { table: Table; kind: 'insert'; rows: Values[] }
  | { table: Table; kind: 'update'; id: string; values: Values }
  | { table: Table; kind: 'delete'; id: string }
type Result = { error: { message: string } | null }

const QUEUE = 'offline-queue'
const FAILED = 'offline-failed'
export const SYNCED = 'offline-synced' // window event: queue changed or replayed, pages reload

// Storage can be missing/blocked (private mode); the app must still work, just without offline.
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or blocked: keep going online-only */
  }
}

export const pending = () => read<Write[]>(QUEUE, [])

const OWNER = 'offline-owner'
/** The account the offline data on this device belongs to (null = signed out). */
export const currentOwner = () => read<string | null>(OWNER, null)

/** On sign-out: forget cached rows and the queue, so nothing of this account stays on the device. */
export function clearOfflineData() {
  try {
    for (const key of Object.keys(localStorage)) {
      // 'pomodoro' holds a task title, so it goes too
      if (key.startsWith('cache:') || key.startsWith('auto-backup:') || [QUEUE, FAILED, OWNER, 'pomodoro'].includes(key))
        localStorage.removeItem(key)
    }
  } catch {
    /* storage blocked: nothing was stored */
  }
}

/**
 * Call with the signed-in user's id before anything is flushed. Cache and queue of a different
 * account are discarded, so one account never sees or replays another's data. The same user
 * signing in again (e.g. after the session expired offline) keeps their queued changes.
 */
export function adoptOwner(userId: string) {
  if (read<string | null>(OWNER, null) !== userId) {
    clearOfflineData()
    save(OWNER, userId)
  }
}
export const failedWrites = () => read<string[]>(FAILED, [])
export const clearFailed = () => save(FAILED, [])

export const isNetworkMessage = (m: string) => /failed to fetch|networkerror|load failed|network request failed/i.test(m)
const isNetworkError = (e: { message: string }) => !navigator.onLine || isNetworkMessage(e.message)

const announce = () => window.dispatchEvent(new Event(SYNCED))

function send(w: Write): PromiseLike<Result> {
  const q = supabase.from(w.table)
  if (w.kind === 'insert') return q.insert(w.rows)
  if (w.kind === 'update') return q.update(w.values).eq('id', w.id)
  return q.delete().eq('id', w.id)
}

/** Sends a write, or queues it when offline. Once something is queued, later writes queue too (keeps order). */
export async function write(w: Write): Promise<Result> {
  // Signed out (or sign-out in progress): nothing may be sent or queued for anyone.
  const owner = currentOwner()
  if (!owner) return { error: { message: 'Nicht angemeldet.' } }
  if (pending().length === 0) {
    const res = await send(w)
    if (!res.error || !isNetworkError(res.error)) return res
  }
  // signed out (or switched account) while the request was running: don't queue it
  if (currentOwner() !== owner) return { error: { message: 'Nicht angemeldet.' } }
  save(QUEUE, [...pending(), w])
  announce()
  return { error: null }
}

let flushing = false
/** Replays the queue in order. Stops at a network error; a write the server rejects is dropped and reported. */
export async function flush() {
  if (flushing || pending().length === 0) return
  flushing = true
  try {
    for (let q = pending(); q.length > 0; q = pending()) {
      const { error } = await send(q[0])
      if (error && isNetworkError(error)) return
      // A duplicate-key error means the insert already arrived before the connection dropped.
      if (error && !/duplicate key/i.test(error.message)) save(FAILED, [...failedWrites(), error.message])
      save(QUEUE, q.slice(1))
    }
  } finally {
    flushing = false
    announce()
  }
}

const DEFAULTS: Record<Table, Values> = {
  tasks: {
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
  goals: { status: 'open', completed_at: null, description: null, color: null },
  tags: { color: '#2563eb' },
  recurring_tasks: { level: 'day', weekdays: [], goal_id: null, tag_ids: [], active: true },
  week_reviews: { went_well: null, improve: null, next_focus: null },
  notification_settings: {},
  push_subscriptions: {},
  achievement_events: {},
}

/** Rows as they will look once the queued writes for `table` are applied. Pure. */
export function applyPending<T extends { id: string }>(rows: T[], table: Table, queue: Write[] = pending()): T[] {
  let out = rows.map((r) => ({ ...r }))
  for (const w of queue) {
    if (w.table !== table) continue
    if (w.kind === 'insert') {
      const fresh = w.rows.filter((r) => !out.some((o) => o.id === r.id))
      out = [...out, ...fresh.map((r) => ({ ...DEFAULTS[table], ...r }) as unknown as T)]
    } else if (w.kind === 'update') {
      out = out.map((o) => (o.id === w.id ? { ...o, ...w.values } : o))
    } else {
      out = out.filter((o) => o.id !== w.id)
    }
  }
  return out
}

/**
 * Runs a read; caches its rows under `key`. Offline it returns the cached rows instead.
 * Either way the queued writes for `table` are applied on top; `keep` mirrors the query's filter
 * so queued rows only show up where the server would return them.
 */
export async function cachedRows<T extends { id: string }>(
  key: string,
  table: Table,
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
  keep: (row: T) => boolean = () => true,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const owner = currentOwner()
  const { data, error } = await query
  // Signed out or account changed while the query ran: don't store or show its rows.
  if (!owner || currentOwner() !== owner) return { data: [], error: null }
  if (!error) {
    save(`cache:${key}`, data)
    return { data: applyPending(data as T[], table).filter(keep), error: null }
  }
  const cached = read<T[] | null>(`cache:${key}`, null)
  if (isNetworkError(error) && cached) return { data: applyPending(cached, table).filter(keep), error: null }
  return { data: [], error }
}
