import { useEffect, useState } from 'react'
import { describeBackup, downloadBackup, restoreBackup } from '../lib/export'
import { KEEP, listBackups, type LocalBackup } from '../lib/localBackup'
import { shortDate } from '../lib/dates'
import { supabase } from '../lib/supabase'
import { ErrorBox } from './TaskList'

/** The automatic daily copies on this device, with restore and download. */
export default function LocalBackups() {
  const [list, setList] = useState<LocalBackup[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id
      if (id) listBackups(id).then(setList).catch(() => setError('Lokale Backups sind in diesem Browser nicht verfügbar.'))
    })
  }, [])

  async function restore(b: LocalBackup) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      setMessage(await restoreBackup(b.backup))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    setBusy(false)
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Automatische Backups</h2>
      <p className="text-sm text-gray-500">
        Beim ersten Öffnen am Tag speichert die App eine Kopie auf diesem Gerät; die letzten {KEEP} Tage bleiben.
        Wiederherstellen legt gelöschte Einträge wieder an, ändert aber nichts Bestehendes.
      </p>
      <ErrorBox error={error} />
      {message && (
        <p role="status" className="text-sm text-green-700 dark:text-green-400">
          {message}
        </p>
      )}
      {list.length === 0 && !error && <p className="text-sm text-gray-500">Noch kein automatisches Backup.</p>}
      <ul className="flex flex-col gap-1">
        {list.map((b) => (
          <li key={b.key} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium">{shortDate(b.date)}</span>
            <span className="flex-1 text-sm text-gray-500">{describeBackup(b.backup)}</span>
            <button disabled={busy} onClick={() => void restore(b)} className="text-sm text-blue-600 dark:text-blue-400">
              Wiederherstellen
            </button>
            <button disabled={busy} onClick={() => downloadBackup(b.backup)} className="text-sm text-gray-500">
              Herunterladen
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
