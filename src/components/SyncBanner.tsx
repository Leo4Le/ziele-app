import { useEffect, useState } from 'react'
import { clearFailed, failedWrites, flush, pending, SYNCED } from '../lib/offline'

/** Replays the offline queue when the connection returns and shows what is still waiting. */
export default function SyncBanner() {
  const [waiting, setWaiting] = useState(() => pending().length)
  const [failed, setFailed] = useState(failedWrites)
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const refresh = () => {
      setWaiting(pending().length)
      setFailed(failedWrites())
      setOnline(navigator.onLine)
    }
    const goOnline = () => {
      refresh()
      void flush()
    }
    const onVisible = () => document.visibilityState === 'visible' && goOnline()
    window.addEventListener(SYNCED, refresh)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', refresh)
    document.addEventListener('visibilitychange', onVisible)
    void flush() // leftovers from the last session
    return () => {
      window.removeEventListener(SYNCED, refresh)
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', refresh)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  if (failed.length > 0)
    return (
      <div role="alert" className="mb-3 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
        {failed.length} Offline-Änderung(en) wurden vom Server abgelehnt: {failed.join('; ')}
        <button
          onClick={() => {
            clearFailed()
            setFailed([])
          }}
          className="ml-2 underline"
        >
          ok
        </button>
      </div>
    )
  if (!online || waiting > 0)
    return (
      <div role="status" className="mb-3 rounded-md bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
        {online ? 'Synchronisiere' : 'Offline'}
        {waiting > 0 && ` – ${waiting} Änderung${waiting === 1 ? '' : 'en'} warten`}
      </div>
    )
  return null
}
