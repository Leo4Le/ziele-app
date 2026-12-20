import { useState } from 'react'
import RecurringManager from '../components/RecurringManager'
import TagManager from '../components/TagManager'
import { ErrorBox } from '../components/TaskList'
import { berlinToday } from '../lib/dates'
import { download } from '../lib/download'
import { fetchAll, supabase } from '../lib/supabase'
import type { Goal, Task } from '../types'

export default function Einstellungen() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function exportJson() {
    setBusy(true)
    setError('')
    const [goals, tasks] = await Promise.all([
      fetchAll<Goal>((a, b) => supabase.from('goals').select('*').order('id').range(a, b)),
      fetchAll<Task>((a, b) => supabase.from('tasks').select('*').order('id').range(a, b)),
    ])
    setBusy(false)
    const failed = goals.error ?? tasks.error
    if (failed) return setError(failed.message)
    const backup = { app: 'ziele', version: 1, exported_at: new Date().toISOString(), goals: goals.data, tasks: tasks.data }
    download(`ziele-backup-${berlinToday()}.json`, JSON.stringify(backup, null, 2), 'application/json')
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Einstellungen</h1>
      <ErrorBox error={error} />
      <TagManager />
      <RecurringManager />
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Backup</h2>
        <p className="text-sm text-gray-500">Alle Ziele und Aufgaben als JSON-Datei herunterladen.</p>
        <button
          onClick={() => void exportJson()}
          disabled={busy}
          className="self-start rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Wird erstellt …' : 'Backup herunterladen (JSON)'}
        </button>
      </section>
    </div>
  )
}
