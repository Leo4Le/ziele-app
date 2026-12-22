// Daily local backup in IndexedDB (no dependency). One entry per account and day; the newest
// KEEP days stay. Cleared on sign-out together with the other offline data of the account.
import type { Backup } from './export'

const DB = 'ziele-backups'
const STORE = 'daily'
export const KEEP = 7

export interface LocalBackup {
  key: string // `${owner}:${date}`
  owner: string
  date: string // 'YYYY-MM-DD'
  backup: Backup
}

/** Dates to delete so that only the newest `keep` remain. Pure. */
export const toPrune = (dates: string[], keep = KEEP) => [...dates].sort().reverse().slice(keep)

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const req = fn(t.objectStore(STORE))
    t.oncomplete = () => {
      db.close()
      resolve(req ? req.result : (undefined as T))
    }
    t.onerror = () => reject(t.error)
  })
}

export async function listBackups(owner: string): Promise<LocalBackup[]> {
  const all = await tx<LocalBackup[]>('readonly', (s) => s.getAll() as IDBRequest<LocalBackup[]>)
  return all.filter((b) => b.owner === owner).sort((a, b) => b.date.localeCompare(a.date))
}

/** Stores today's backup (replacing one from earlier today), prunes old days and other accounts. */
export async function saveBackup(owner: string, date: string, backup: Backup) {
  await tx('readwrite', (s) => s.put({ key: `${owner}:${date}`, owner, date, backup } satisfies LocalBackup))
  const all = await tx<LocalBackup[]>('readonly', (s) => s.getAll() as IDBRequest<LocalBackup[]>)
  // other accounts' copies don't belong on this device any more (e.g. their session expired here)
  const stale = [...all.filter((b) => b.owner !== owner).map((b) => b.key), ...toPrune(all.filter((b) => b.owner === owner).map((b) => b.date)).map((d) => `${owner}:${d}`)]
  for (const key of stale) await tx('readwrite', (s) => s.delete(key))
}

/** Everything, all accounts (sign-out / account switch). */
export async function clearBackups() {
  try {
    await tx('readwrite', (s) => s.clear())
  } catch {
    /* IndexedDB unavailable: nothing stored */
  }
}

/** Weekly "Backup speichern?": due if never answered or the last download/dismiss is ≥ 7 days ago. */
export function backupHintDue(last: string | null, now = new Date()) {
  const t = last ? Date.parse(last) : NaN
  return Number.isNaN(t) || now.getTime() - t >= 7 * 86_400_000
}

/** Sign-in: other accounts' copies don't belong on this device (e.g. their session expired here). */
export async function dropForeignBackups(owner: string) {
  try {
    const all = await tx<LocalBackup[]>('readonly', (s) => s.getAll() as IDBRequest<LocalBackup[]>)
    for (const b of all.filter((x) => x.owner !== owner)) await tx('readwrite', (s) => s.delete(b.key))
  } catch {
    /* IndexedDB unavailable: nothing stored */
  }
}
