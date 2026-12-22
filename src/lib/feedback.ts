// Feedback when a task gets ticked off: short vibration and an optional soft tone.
// A per-device preference (like the theme), set under ⚙ Einstellungen.

export interface Feedback {
  vibrate: boolean
  sound: boolean
}

const KEY = 'feedback'
const DEFAULTS: Feedback = { vibrate: true, sound: false }

/** Stored JSON → settings; anything missing or broken falls back to the defaults. */
export function parseFeedback(raw: string | null): Feedback {
  try {
    const v = JSON.parse(raw ?? '{}') as Partial<Record<keyof Feedback, unknown>>
    return {
      vibrate: typeof v.vibrate === 'boolean' ? v.vibrate : DEFAULTS.vibrate,
      sound: typeof v.sound === 'boolean' ? v.sound : DEFAULTS.sound,
    }
  } catch {
    return DEFAULTS
  }
}

export function loadFeedback() {
  try {
    return parseFeedback(localStorage.getItem(KEY))
  } catch {
    return DEFAULTS
  }
}

export function saveFeedback(f: Feedback) {
  try {
    localStorage.setItem(KEY, JSON.stringify(f))
  } catch {
    /* not remembered */
  }
}

let audio: AudioContext | undefined

/** Called when a task becomes done. Vibration does nothing where unsupported (e.g. iPhone). */
export function tickFeedback() {
  const f = loadFeedback()
  if (f.vibrate) navigator.vibrate?.(15)
  if (!f.sound || typeof AudioContext === 'undefined') return
  audio ??= new AudioContext()
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  const now = audio.currentTime
  osc.frequency.setValueAtTime(880, now)
  osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08) // short rising "pling"
  gain.gain.setValueAtTime(0.05, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15)
  osc.connect(gain).connect(audio.destination)
  osc.start(now)
  osc.stop(now + 0.15)
}
