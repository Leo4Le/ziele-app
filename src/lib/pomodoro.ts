// Pomodoro state machine (pure) + persistence. Times are epoch ms; the UI ticks once per second.
const WORK = 25 * 60_000
const BREAK = 5 * 60_000

export type Pomodoro = { task: string; phase: 'work' | 'break'; endsAt: number | null; pausedLeft: number | null }

export const start = (task: string, now: number): Pomodoro => ({ task, phase: 'work', endsAt: now + WORK, pausedLeft: null })

export const remaining = (s: Pomodoro, now: number) => s.pausedLeft ?? Math.max(0, s.endsAt! - now)

export const togglePause = (s: Pomodoro, now: number): Pomodoro =>
  s.pausedLeft !== null
    ? { ...s, endsAt: now + s.pausedLeft, pausedLeft: null }
    : { ...s, endsAt: null, pausedLeft: remaining(s, now) }

/** Advances to the next phase when time is up; `finished` = a phase just ended (ring now). */
export function tick(s: Pomodoro, now: number): { state: Pomodoro; finished: boolean } {
  if (s.pausedLeft !== null || now < s.endsAt!) return { state: s, finished: false }
  const phase = s.phase === 'work' ? 'break' : 'work'
  return { state: { ...s, phase, endsAt: now + (phase === 'work' ? WORK : BREAK) }, finished: true }
}

// Persistence: survives reloads; an event lets the bar react when a task starts a timer.
const KEY = 'pomodoro'
export const POMODORO_EVENT = 'pomodoro-change'

export function load(): Pomodoro | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Pomodoro | null
  } catch {
    return null
  }
}

export function save(s: Pomodoro | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  } catch {
    /* not persisted: timer still runs until reload */
  }
  window.dispatchEvent(new Event(POMODORO_EVENT))
}
