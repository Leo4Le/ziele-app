import { Coffee, Timer, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { load, POMODORO_EVENT, remaining, save, tick, togglePause, type Pomodoro } from '../lib/pomodoro'

const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** Short beep + vibration when a phase ends (best effort, silent where not allowed). */
function ring() {
  navigator.vibrate?.([200, 100, 200])
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    osc.frequency.value = 880
    osc.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.3)
  } catch {
    /* audio blocked: vibration/visual only */
  }
}

/** Running timer, pinned to the top of the page content; started from a task's detail dialog. */
export default function PomodoroBar() {
  const [state, setState] = useState<Pomodoro | null>(load)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const sync = () => {
      setState(load())
      setNow(Date.now()) // else the first second shows time left from a stale "now"
    }
    window.addEventListener(POMODORO_EVENT, sync)
    return () => window.removeEventListener(POMODORO_EVENT, sync)
  }, [])

  useEffect(() => {
    if (!state) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      const next = tick(state, t)
      if (next.finished) {
        ring()
        save(next.state)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [state])

  if (!state) return null
  const left = remaining(state, now)
  const paused = state.pausedLeft !== null
  return (
    <div
      role="timer"
      aria-label={`${state.phase === 'work' ? 'Fokus' : 'Pause'}: ${mmss(left)} übrig`}
      className={`sticky top-2 z-10 mb-3 flex items-center gap-3 rounded-lg px-4 py-2 text-sm shadow ${state.phase === 'work' ? 'bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100' : 'bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100'}`}
    >
      {state.phase === 'work' ? <Timer aria-hidden="true" className="size-4 shrink-0" /> : <Coffee aria-hidden="true" className="size-4 shrink-0" />}
      <span className="min-w-0 flex-1 truncate">{state.phase === 'work' ? state.task : 'Pause'}</span>
      <span className="font-mono text-base tabular-nums">{mmss(left)}</span>
      <button onClick={() => save(togglePause(state, Date.now()))} className="underline">
        {paused ? 'weiter' : 'Pause'}
      </button>
      <button onClick={() => save(null)} aria-label="Timer beenden" className="px-1">
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}
