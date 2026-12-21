// Which notifications are due right now for one user. Pure and dependency-free, so it runs in
// Deno (Edge Function) and in Vitest. A notification is sent within the hour after its set time,
// once per key (keys are remembered in push_log).

export interface Settings {
  timezone: string
  morning_enabled: boolean
  morning_time: string // 'HH:MM:SS'
  evening_enabled: boolean
  evening_time: string
  deadline_enabled: boolean
  deadline_hours_before: number
  sunday_review_enabled: boolean
  sunday_review_time: string
  monthly_recap_enabled: boolean
  streak_warning_enabled: boolean
  streak_warning_time: string
}

export interface PushTask {
  id: string
  title: string
  status: string
  planned_date: string | null
  priority: number | null
  deadline: string | null
}

export interface Notification {
  key: string
  title: string
  body: string
  url: string // hash route inside the app
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

/** Local calendar date, minutes since midnight, ISO weekday (1 = Mo … 7 = So) and day of month. */
export function localNow(now: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  const date = `${parts.year}-${parts.month}-${parts.day}`
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday) + 1
  return { date, minutes: Number(parts.hour) * 60 + Number(parts.minute), weekday, day: Number(parts.day) }
}

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
/** Due from the set time until one hour later (cron runs every 5 min; covers missed runs, not stale ones). */
const inWindow = (nowMin: number, time: string) => nowMin >= toMinutes(time) && nowMin < toMinutes(time) + 60

const prevDay = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export function dueNotifications(
  s: Settings,
  now: Date,
  data: { tasks: PushTask[]; doneDates: string[] }, // tasks: today's day tasks + open tasks with a deadline
  sent: Set<string>,
): Notification[] {
  const local = localNow(now, s.timezone)
  const out: Notification[] = []
  const add = (n: Notification) => {
    if (!sent.has(n.key)) out.push(n)
  }
  const today = data.tasks.filter((t) => t.planned_date === local.date && (t.status === 'open' || t.status === 'done'))
  const open = today.filter((t) => t.status === 'open')

  if (s.morning_enabled && inWindow(local.minutes, s.morning_time)) {
    const top = open.filter((t) => t.priority === 1).map((t) => t.title)
    add({
      key: `morning:${local.date}`,
      title: 'Guten Morgen',
      body: open.length
        ? `${open.length} Aufgaben für heute${top.length ? ` · Top: ${top.join(', ')}` : ''}`
        : 'Noch nichts geplant – was steht heute an?',
      url: '#/heute',
    })
  }

  if (s.monthly_recap_enabled && local.day === 1 && inWindow(local.minutes, s.morning_time)) {
    const month = Number(local.date.slice(5, 7)) // previous month, 1-based → index
    add({
      key: `recap:${local.date.slice(0, 7)}`,
      title: 'Dein Monats-Recap ist da',
      body: `So lief dein ${MONTHS[(month + 10) % 12]}.`,
      url: '#/rueckblick',
    })
  }

  if (s.evening_enabled && inWindow(local.minutes, s.evening_time)) {
    const done = today.length - open.length
    add({
      key: `evening:${local.date}`,
      title: 'Tagesabschluss',
      body: today.length ? `${done} von ${today.length} Aufgaben erledigt. Schon den Plan für morgen machen?` : 'Plan für morgen machen?',
      url: '#/heute',
    })
  }

  if (s.sunday_review_enabled && local.weekday === 7 && inWindow(local.minutes, s.sunday_review_time)) {
    add({ key: `review:${local.date}`, title: 'Wochen-Review', body: 'Wie lief deine Woche? Nimm dir 5 Minuten.', url: '#/woche' })
  }

  if (s.streak_warning_enabled && inWindow(local.minutes, s.streak_warning_time)) {
    const done = new Set(data.doneDates)
    let streak = 0
    for (let d = prevDay(local.date); done.has(d); d = prevDay(d)) streak++
    if (!done.has(local.date) && streak >= 2) {
      add({ key: `streak:${local.date}`, title: 'Deine Serie ist in Gefahr', body: `${streak} Tage am Stück – erledige heute noch eine Aufgabe!`, url: '#/heute' })
    }
  }

  if (s.deadline_enabled) {
    const horizon = s.deadline_hours_before * 3_600_000
    for (const t of data.tasks) {
      if (t.status !== 'open' || !t.deadline) continue
      const left = new Date(t.deadline).getTime() - now.getTime()
      if (left > 0 && left <= horizon) {
        const h = Math.floor(left / 3_600_000)
        const m = Math.round((left % 3_600_000) / 60_000)
        add({
          key: `deadline:${t.id}:${t.deadline}`,
          title: '⏰ Deadline naht',
          body: `${t.title} – noch ${h ? `${h} h ` : ''}${m} min`,
          url: '#/heute',
        })
      }
    }
  }
  return out
}

// Push services of the browsers we support. Endpoints come from the database (written by users),
// so the function only ever contacts these hosts (no SSRF to internal or arbitrary URLs).
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']
const PUSH_SUFFIXES = ['.push.apple.com', '.notify.windows.com']

export function allowedEndpoint(raw: string) {
  try {
    const u = new URL(raw)
    const host = u.hostname.toLowerCase().replace(/\.$/, '')
    return (
      u.protocol === 'https:' &&
      u.port === '' &&
      !u.username &&
      !u.password &&
      (PUSH_HOSTS.includes(host) || PUSH_SUFFIXES.some((s) => host.endsWith(s)))
    )
  } catch {
    return false
  }
}
