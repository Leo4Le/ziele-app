import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AchievementsContext, type StoredEvent } from '../hooks/useAchievements'
import { TASKS_CHANGED } from '../hooks/useRunner'
import { celebrateNow, desiredEvents, type AchievementEvent } from '../lib/achievements'
import { berlinToday } from '../lib/dates'
import { cachedRows, currentOwner, SYNCED, write } from '../lib/offline'
import { fetchAll, supabase } from '../lib/supabase'
import type { Goal, Task } from '../types'
import Celebration from './Celebration'

/**
 * Loads everything flames and badges need and stores newly earned moments in achievement_events.
 * The very first sync stores the past silently (no celebration flood); later ones celebrate what's new.
 */
export default function AchievementsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState({ tasks: [] as Task[], goals: [] as Goal[], events: [] as StoredEvent[], ready: false })
  const [queue, setQueue] = useState<AchievementEvent[]>([])
  const syncing = useRef(false)

  const sync = useCallback(async () => {
    if (syncing.current) return
    syncing.current = true
    try {
      const owner = currentOwner()
      const [t, g, e] = await Promise.all([
        cachedRows<Task>('all-tasks', 'tasks', fetchAll<Task>((a, b) => supabase.from('tasks').select('*').order('id').range(a, b))),
        cachedRows<Goal>('all-goals', 'goals', supabase.from('goals').select('*')),
        supabase.from('achievement_events').select('key, kind, value, earned_at'),
      ])
      if (t.error || g.error || owner !== currentOwner()) return
      const stored = (e.data ?? []) as StoredEvent[]
      setData({ tasks: t.data, goals: g.data, events: stored, ready: true })
      if (e.error) return // offline or table missing: flames still work, badges wait
      const have = new Set(stored.map((x) => x.key))
      const fresh = desiredEvents(t.data, g.data).filter((x) => !have.has(x.key))
      if (fresh.length === 0) return
      const row = (x: AchievementEvent) => ({ id: crypto.randomUUID(), key: x.key, kind: x.kind, value: x.value ?? null })
      if (stored.length === 0) {
        // first sync on this account: remember the past without celebrating it
        await write({ table: 'achievement_events', kind: 'insert', rows: fresh.map(row) })
      } else {
        const won: AchievementEvent[] = []
        for (const x of fresh) {
          // one by one: if another device stored it first (duplicate key), it was celebrated there
          const { error } = await write({ table: 'achievement_events', kind: 'insert', rows: [row(x)] })
          if (!error) won.push(x)
        }
        // old moments (e.g. past days right after an update) are only stored; the first goal shows once, not twice
        const show = won.filter((x) => celebrateNow(x, berlinToday()) && !(x.kind === 'goal-1' && won.some((y) => y.kind === 'goal-done')))
        if (show.length) setQueue((q) => [...q, ...show])
      }
      const after = await supabase.from('achievement_events').select('key, kind, value, earned_at')
      if (!after.error && owner === currentOwner()) setData((d) => ({ ...d, events: after.data as StoredEvent[] }))
    } finally {
      syncing.current = false
    }
  }, [])

  useEffect(() => {
    let timer: number | undefined
    const soon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void sync(), 1000) // after a burst of ticks, once
    }
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void sync()
    window.addEventListener(TASKS_CHANGED, soon)
    window.addEventListener(SYNCED, soon)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener(TASKS_CHANGED, soon)
      window.removeEventListener(SYNCED, soon)
    }
  }, [sync])

  return (
    <AchievementsContext.Provider value={data}>
      {children}
      <Celebration queue={queue} onDone={() => setQueue((q) => q.slice(1))} />
    </AchievementsContext.Provider>
  )
}
