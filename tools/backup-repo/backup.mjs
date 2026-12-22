// Nightly backup of the Ziele app (runs in the private repo "ziele-app-backup", see README.md).
// Signs in as the owner, so Row Level Security limits it to the owner's data, and writes
// backups/YYYY-MM-DD.json in the app's own backup format (importable under ⚙ → Importieren).
// Node 20+, no dependencies.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'

const { SUPABASE_URL, SUPABASE_ANON_KEY, BACKUP_EMAIL, BACKUP_PASSWORD } = process.env
const OUT = process.env.BACKUP_DIR ?? 'backups'
const KEEP_DAYS = 90
const TABLES = ['tags', 'goals', 'recurring_tasks', 'week_reviews', 'tasks']
const PAGE = 1000

for (const [k, v] of Object.entries({ SUPABASE_URL, SUPABASE_ANON_KEY, BACKUP_EMAIL, BACKUP_PASSWORD })) {
  if (!v) throw new Error(`Secret ${k} fehlt`)
}

async function call(path, init = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json', ...init.headers },
  })
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]}: HTTP ${res.status} ${await res.text()}`)
  return res
}

const login = await call('/auth/v1/token?grant_type=password', {
  method: 'POST',
  body: JSON.stringify({ email: BACKUP_EMAIL, password: BACKUP_PASSWORD }),
})
const { access_token: token } = await login.json()
const auth = { Authorization: `Bearer ${token}` }

const backup = { app: 'ziele', version: 2, exported_at: new Date().toISOString() }
try {
  for (const table of TABLES) {
    const rows = []
    for (let from = 0; ; from += PAGE) {
      const res = await call(`/rest/v1/${table}?select=*&order=id`, { headers: { ...auth, Range: `${from}-${from + PAGE - 1}` } })
      const page = await res.json()
      rows.push(...page)
      if (page.length < PAGE) break
    }
    backup[table] = rows
  }
} finally {
  await call('/auth/v1/logout', { method: 'POST', headers: auth }).catch(() => {}) // end the session either way
}

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date())
mkdirSync(OUT, { recursive: true })
writeFileSync(`${OUT}/${day}.json`, JSON.stringify(backup, null, 2) + '\n')

// keep the newest KEEP_DAYS files in the working tree (older ones stay in git history)
const files = readdirSync(OUT).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse()
for (const f of files.slice(KEEP_DAYS)) rmSync(`${OUT}/${f}`)

console.log(`Backup ${day}: ${TABLES.map((t) => `${backup[t].length} ${t}`).join(', ')}`)
