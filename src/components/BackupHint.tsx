import { useState } from 'react'
import { downloadBackup, makeBackup } from '../lib/export'
import { backupHintDue } from '../lib/localBackup'

const KEY = 'backup-hint' // when the hint was last answered (per device)

function read() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** Once a week: "Backup speichern?" – one tap downloads the JSON backup. */
export default function BackupHint() {
  const [due, setDue] = useState(() => backupHintDue(read()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!due) return null

  const answered = () => {
    try {
      localStorage.setItem(KEY, new Date().toISOString())
    } catch {
      /* hint comes back next start */
    }
    setDue(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 p-3 text-sm dark:bg-amber-950">
      <span className="flex-1">Backup speichern? Lädt alle Daten als Datei herunter.</span>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            downloadBackup(await makeBackup())
            answered()
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e))
          }
          setBusy(false)
        }}
        className="rounded-md bg-amber-600 px-3 py-1 font-medium text-white disabled:opacity-50"
      >
        {busy ? 'Wird erstellt …' : 'Speichern'}
      </button>
      <button onClick={answered} className="text-gray-600 dark:text-gray-300">
        Später
      </button>
      {error && <span role="alert" className="w-full text-red-700 dark:text-red-300">{error}</span>}
    </div>
  )
}
