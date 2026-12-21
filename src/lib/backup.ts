// Export (JSON backup, CSV) and import. Import data is untrusted: only whitelisted columns of
// well-formed rows are taken, never user_id (the database sets it to the signed-in user).
import type { Goal, Tag, Task } from '../types'
import { monday } from './dates'

// ---------- CSV ----------

// Excel runs cells starting with = + - @ (or tab/CR) as formulas: prefix ' so they stay text.
const FORMULA = /^[=+\-@\t\r]/
const quote = (v: unknown) => {
  const raw = v === null || v === undefined ? '' : String(v)
  const s = typeof v === 'string' && FORMULA.test(v) ? `'${v}` : raw
  return /[;,"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Semicolon-separated (what German Excel expects), CRLF line ends. */
export const toCsv = (columns: string[], rows: Record<string, unknown>[]) =>
  [columns.join(';'), ...rows.map((r) => columns.map((c) => quote(r[c])).join(';'))].join('\r\n')

/** RFC-4180-style parser; separator ; or , (taken from the header line), optional BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const sep = (src.split(/\r?\n/, 1)[0] ?? '').includes(';') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === sep) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

const TASK_CSV = ['title', 'level', 'planned_date', 'planned_week', 'status', 'deadline', 'completed_at', 'estimate_minutes', 'notes', 'goal', 'tags']

export function tasksToCsv(tasks: Task[], tags: Tag[], goals: Goal[]) {
  const tagName = new Map(tags.map((t) => [t.id, t.name]))
  const goalName = new Map(goals.map((g) => [g.id, g.title]))
  const rows = tasks.map((t) => ({
    ...t,
    goal: t.goal_id ? goalName.get(t.goal_id) : '',
    tags: (t.tag_ids ?? []).map((id) => tagName.get(id)).filter(Boolean).join(', '),
  }))
  return '﻿' + toCsv(TASK_CSV, rows) // BOM: Excel then reads umlauts as UTF-8
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const STATUSES = ['open', 'done', 'moved', 'dropped']
const isTimestamp = (s: string) => s !== '' && !Number.isNaN(Date.parse(s))

/** CSV rows → new tasks (title + planned_date or a Monday in planned_week required). goal/tags columns are ignored. */
export function csvToTasks(text: string) {
  const [header = [], ...lines] = parseCsv(text).filter((r) => r.some((f) => f.trim()))
  // undo the export's anti-formula prefix
  const col = (r: string[], name: string) => (r[header.indexOf(name)] ?? '').trim().replace(/^'(?=[=+\-@])/, '')
  const rows: (Partial<Task> & Pick<Task, 'title' | 'level'>)[] = []
  let skipped = 0
  for (const r of lines) {
    const title = col(r, 'title')
    const date = col(r, 'planned_date')
    const week = col(r, 'planned_week')
    const level = col(r, 'level') === 'week' || (!date && week) ? 'week' : 'day'
    const valid = title && (level === 'day' ? DATE.test(date) : DATE.test(week) && monday(week) === week)
    if (!valid) {
      skipped++
      continue
    }
    const status = (STATUSES.includes(col(r, 'status')) ? col(r, 'status') : 'open') as Task['status']
    const minutes = Number(col(r, 'estimate_minutes'))
    rows.push({
      title: title.slice(0, 500),
      level,
      ...(level === 'day' ? { planned_date: date } : { planned_week: week }),
      status,
      deadline: isTimestamp(col(r, 'deadline')) ? new Date(col(r, 'deadline')).toISOString() : null,
      completed_at: status === 'done' && isTimestamp(col(r, 'completed_at')) ? col(r, 'completed_at') : null,
      estimate_minutes: Number.isInteger(minutes) && minutes > 0 && minutes <= 1440 ? minutes : null,
      notes: col(r, 'notes') || null,
    })
  }
  return { rows, skipped }
}

// ---------- JSON backup ----------

const COLUMNS = {
  tags: ['id', 'name', 'color'],
  goals: ['id', 'title', 'description', 'month', 'status', 'color', 'created_at', 'completed_at'],
  recurring_tasks: ['id', 'title', 'level', 'weekdays', 'goal_id', 'tag_ids', 'start_date', 'active'],
  week_reviews: ['id', 'week', 'went_well', 'improve', 'next_focus'],
  tasks: [
    'id', 'title', 'level', 'goal_id', 'parent_task_id', 'planned_week', 'planned_date', 'status', 'moved_to_id',
    'priority', 'deadline', 'created_at', 'completed_at', 'tag_ids', 'notes', 'checklist', 'estimate_minutes', 'recurring_id',
  ],
} as const
export type BackupTable = keyof typeof COLUMNS
/** Insert order: referenced rows before the rows that point to them. */
export const IMPORT_ORDER: BackupTable[] = ['tags', 'goals', 'recurring_tasks', 'week_reviews', 'tasks']

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Validates a parsed backup file and returns the rows to insert per table (existing ids skipped). */
export function prepareImport(data: unknown, existingIds: Set<string>) {
  const d = data as Record<string, unknown>
  if (!d || d.app !== 'ziele' || !Array.isArray(d.tasks)) throw new Error('Das ist kein Ziele-Backup (JSON aus „Backup herunterladen“).')
  let skipped = 0
  const out = {} as Record<BackupTable, Record<string, unknown>[]>
  for (const table of IMPORT_ORDER) {
    out[table] = []
    const rows = Array.isArray(d[table]) ? (d[table] as Record<string, unknown>[]) : []
    for (const row of rows) {
      const label = row?.title ?? row?.name ?? row?.week
      if (!row || typeof row.id !== 'string' || !UUID.test(row.id) || typeof label !== 'string' || !label.trim() || existingIds.has(row.id)) {
        skipped++
        continue
      }
      out[table].push(Object.fromEntries(COLUMNS[table].filter((c) => c in row).map((c) => [c, row[c]])))
    }
  }
  return { ...out, skipped }
}
