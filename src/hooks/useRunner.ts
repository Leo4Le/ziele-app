import { useCallback, useEffect, useState } from 'react'
import { SYNCED } from '../lib/offline'

type Result = { error: { message: string } | null }
export type Op = () => PromiseLike<Result>

/** Window event after every run() – lets achievements re-check without each page knowing. */
export const TASKS_CHANGED = 'tasks-changed'

/**
 * `load` fetches and stores data, returning Supabase's { error }. It runs on mount, whenever
 * `load` changes (keep it in useCallback) and after offline sync.
 * `run` executes writes in order, stops at the first error, then reloads.
 */
export function useRunner(load: Op) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    const { error } = await load()
    if (error) setError(error.message)
  }, [load])

  useEffect(() => {
    // Fetching from Supabase is syncing with an external system; state is set after the await.
    // oxlint-disable-next-line react/set-state-in-effect
    void reload()
  }, [reload])

  // Offline queue replayed or changed: show the fresh state.
  useEffect(() => {
    const onSync = () => void reload()
    window.addEventListener(SYNCED, onSync)
    return () => window.removeEventListener(SYNCED, onSync)
  }, [reload])

  async function run(...ops: Op[]) {
    setBusy(true)
    setError('')
    for (const op of ops) {
      const { error } = await op()
      if (error) {
        setError(error.message)
        break
      }
    }
    await reload()
    setBusy(false)
    window.dispatchEvent(new Event(TASKS_CHANGED))
  }

  return { busy, error, run }
}
