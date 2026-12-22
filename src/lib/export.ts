// Loading everything, building backups and restoring them – shared by ⚙, the daily local backup
// and the weekly "Backup speichern?" hint. Validation lives in backup.ts (prepareImport).
import { IMPORT_ORDER, prepareImport, type BackupTable } from './backup'
import { berlinToday } from './dates'
import { download } from './download'
import { write } from './offline'
import { fetchAll, supabase } from './supabase'

export type Backup = { app: 'ziele'; version: 2; exported_at: string } & Record<BackupTable, Record<string, unknown>[]>

export const TABLE_LABEL: Record<BackupTable, string> = {
  tasks: 'Aufgaben',
  goals: 'Ziele',
  tags: 'Kategorien',
  recurring_tasks: 'Wiederholungen',
  week_reviews: 'Wochen-Reviews',
}

/** Every row of every backed-up table (paged past the 1000-row limit). Throws on error. */
export async function loadAll() {
  const results = await Promise.all(
    IMPORT_ORDER.map((table) =>
      fetchAll<Record<string, unknown>>((a, b) => supabase.from(table).select('*').order('id').range(a, b)),
    ),
  )
  const failed = results.find((r) => r.error)
  if (failed) throw new Error(failed.error!.message)
  return Object.fromEntries(IMPORT_ORDER.map((t, i) => [t, results[i].data!])) as Record<BackupTable, Record<string, unknown>[]>
}

export async function makeBackup(): Promise<Backup> {
  return { app: 'ziele', version: 2, exported_at: new Date().toISOString(), ...(await loadAll()) }
}

export const downloadBackup = (b: Backup) =>
  download(`ziele-backup-${berlinToday()}.json`, JSON.stringify(b, null, 2), 'application/json')

/** "12 Aufgaben, 3 Ziele" */
export const describeBackup = (b: Partial<Record<BackupTable, unknown[]>>) =>
  IMPORT_ORDER.filter((t) => b[t]?.length)
    .map((t) => `${b[t]!.length} ${TABLE_LABEL[t]}`)
    .join(', ') || 'leer'

/**
 * Re-inserts what is missing (deleted rows); existing rows stay as they are – a restore never
 * overwrites or deletes. Asks before writing. Returns a message for the user.
 */
export async function restoreBackup(data: unknown) {
  const existing = await loadAll()
  const ids = new Set(Object.values(existing).flatMap((rows) => rows.map((r) => r.id as string)))
  const prepared = prepareImport(data, ids)
  const counts = describeBackup(prepared)
  if (counts === 'leer') return `Nichts Neues (${prepared.skipped} schon vorhanden oder ungültig).`
  if (!window.confirm(`${counts} wiederherstellen?${prepared.skipped ? ` (${prepared.skipped} vorhandene/ungültige übersprungen)` : ''}`)) return ''
  for (const table of IMPORT_ORDER) {
    if (!prepared[table].length) continue
    const { error } = await write({ table, kind: 'insert', rows: prepared[table] })
    if (error) throw new Error(`${TABLE_LABEL[table]}: ${error.message}`)
  }
  return `Wiederhergestellt: ${counts}.`
}
