import { useEffect } from 'react'
import { berlinToday } from '../lib/dates'
import { makeBackup } from '../lib/export'
import { saveBackup } from '../lib/localBackup'

/** First start of the day (per account): store a full copy in IndexedDB. Silent; retried next start if offline. */
export default function AutoBackup({ userId }: { userId: string }) {
  useEffect(() => {
    const marker = `auto-backup:${userId}`
    const today = berlinToday()
    let done = ''
    try {
      done = localStorage.getItem(marker) ?? ''
    } catch {
      /* no storage: back up every start */
    }
    if (done === today) return
    makeBackup()
      .then((b) => saveBackup(userId, today, b))
      .then(() => {
        try {
          localStorage.setItem(marker, today)
        } catch {
          /* ignore */
        }
      })
      .catch(() => {
        /* offline or IndexedDB unavailable: try again next start */
      })
  }, [userId])
  return null
}
