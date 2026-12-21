import { useState } from 'react'
import { Link } from 'react-router'
import RecurringManager from '../components/RecurringManager'
import TagManager from '../components/TagManager'
import { ErrorBox } from '../components/TaskList'
import { csvToTasks, IMPORT_ORDER, prepareImport, tasksToCsv, type BackupTable } from '../lib/backup'
import { berlinToday } from '../lib/dates'
import { download } from '../lib/download'
import { write } from '../lib/offline'
import { fetchAll, supabase } from '../lib/supabase'
import { insertTasksOp } from '../lib/tasks'
import type { Goal, Tag, Task } from '../types'

const TABLE_LABEL: Record<BackupTable, string> = {
  tasks: 'Aufgaben',
  goals: 'Ziele',
  tags: 'Kategorien',
  recurring_tasks: 'Wiederholungen',
  week_reviews: 'Wochen-Reviews',
}

/** Every row of every table (paged past the 1000-row limit). */
async function loadAll() {
  const results = await Promise.all(
    IMPORT_ORDER.map((table) =>
      fetchAll<Record<string, unknown>>((a, b) => supabase.from(table).select('*').order('id').range(a, b)),
    ),
  )
  const failed = results.find((r) => r.error)
  if (failed) throw new Error(failed.error!.message)
  return Object.fromEntries(IMPORT_ORDER.map((t, i) => [t, results[i].data!])) as Record<BackupTable, Record<string, unknown>[]>
}

export default function Einstellungen() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function step(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    setBusy(false)
  }

  const exportJson = () =>
    step(async () => {
      const data = await loadAll()
      const backup = { app: 'ziele', version: 2, exported_at: new Date().toISOString(), ...data }
      download(`ziele-backup-${berlinToday()}.json`, JSON.stringify(backup, null, 2), 'application/json')
    })

  const exportCsv = () =>
    step(async () => {
      const data = await loadAll()
      const csv = tasksToCsv(data.tasks as unknown as Task[], data.tags as unknown as Tag[], data.goals as unknown as Goal[])
      download(`ziele-aufgaben-${berlinToday()}.csv`, csv, 'text/csv;charset=utf-8')
    })

  const importFile = (file: File) =>
    step(async () => {
      const text = await file.text()
      if (file.name.toLowerCase().endsWith('.csv')) {
        const { rows, skipped } = csvToTasks(text)
        if (!rows.length) throw new Error(`Keine gültigen Zeilen gefunden (${skipped} übersprungen). Pflicht: title und planned_date.`)
        if (!window.confirm(`${rows.length} Aufgaben importieren?${skipped ? ` (${skipped} ungültige Zeilen werden übersprungen)` : ''}`)) return
        const { error } = await insertTasksOp(rows)()
        if (error) throw new Error(error.message)
        setMessage(`${rows.length} Aufgaben importiert.`)
        return
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        throw new Error('Die Datei ist kein gültiges JSON.')
      }
      const existing = await loadAll()
      const ids = new Set(Object.values(existing).flatMap((rows) => rows.map((r) => r.id as string)))
      const prepared = prepareImport(parsed, ids)
      const counts = IMPORT_ORDER.filter((t) => prepared[t].length).map((t) => `${prepared[t].length} ${TABLE_LABEL[t]}`)
      if (!counts.length) throw new Error(`Nichts Neues zu importieren (${prepared.skipped} schon vorhanden oder ungültig).`)
      if (!window.confirm(`${counts.join(', ')} importieren?${prepared.skipped ? ` (${prepared.skipped} vorhandene/ungültige übersprungen)` : ''}`)) return
      for (const table of IMPORT_ORDER) {
        if (!prepared[table].length) continue
        const { error } = await write({ table, kind: 'insert', rows: prepared[table] })
        if (error) throw new Error(`${TABLE_LABEL[table]}: ${error.message}`)
      }
      setMessage(`Importiert: ${counts.join(', ')}.`)
    })

  const button = 'rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50'
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Einstellungen</h1>
      <Link to="/benachrichtigungen" className="-mt-3 text-blue-600 dark:text-blue-400">
        🔔 Benachrichtigungen einrichten →
      </Link>
      <TagManager />
      <RecurringManager />
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Backup, Export und Import</h2>
        <ErrorBox error={error} />
        {message && (
          <p role="status" className="text-sm text-green-700 dark:text-green-400">
            {message}
          </p>
        )}
        <p className="text-sm text-gray-500">
          JSON = vollständiges Backup (zum Wiederherstellen). CSV = Aufgaben als Tabelle, z. B. für Excel.
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void exportJson()} disabled={busy} className={button}>
            Backup herunterladen (JSON)
          </button>
          <button onClick={() => void exportCsv()} disabled={busy} className={button}>
            Aufgaben als CSV
          </button>
        </div>
        <label className="mt-2 flex flex-col gap-1 text-sm">
          Importieren (JSON-Backup oder CSV mit den Spalten title und planned_date)
          <input
            type="file"
            accept=".json,.csv,application/json,text/csv"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = '' // same file can be chosen again
              if (file) void importFile(file)
            }}
            className="text-sm"
          />
        </label>
        <p className="text-xs text-gray-500">Vorhandene Einträge werden nicht überschrieben, doppeltes Importieren schadet nicht.</p>
      </section>
    </div>
  )
}
