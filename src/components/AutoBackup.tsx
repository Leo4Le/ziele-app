import { useEffect } from 'react'
import { berlinToday } from '../lib/dates'
import { makeBackup } from '../lib/export'
import { clearBackups, saveBackup } from '../lib/localBackup'
import { currentOwner } from '../lib/offline'

/** First start of the day (per account): store a full copy in IndexedDB. Silent; retried next start if offline. */
export default function AutoBackup({ userId }: { userId: string }) {
  useEffect(() => {
    let cancelled = false
    const marker = `auto-backup:${userId}`
    const today = berlinToday()
    let done = ''
    try {
      done = localStorage.getItem(marker) ?? ''
    } catch {
      /* no storage: back up every start */
    }
    if (done === today) return
    void (async () => {
      try {
        const backup = await makeBackup()
        // signed out or switched account while loading: this data must not be stored
        if (cancelled || currentOwner() !== userId) return
        await saveBackup(userId, today, backup)
        if (currentOwner() !== userId) return void (await clearBackups()) // sign-out raced the write
        localStorage.setItem(marker, today)
      } catch {
        /* offline or IndexedDB unavailable: try again next start */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId])
  return null
}
