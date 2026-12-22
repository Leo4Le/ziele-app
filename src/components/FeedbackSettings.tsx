import { useState } from 'react'
import { loadFeedback, saveFeedback, type Feedback } from '../lib/feedback'

/** ⚙ toggles for vibration and sound when ticking off a task (stored on this device). */
export default function FeedbackSettings() {
  const [f, setF] = useState(loadFeedback)
  const set = (k: keyof Feedback, v: boolean) => {
    const next = { ...f, [k]: v }
    setF(next)
    saveFeedback(next)
  }
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Beim Abhaken</h2>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={f.vibrate} onChange={(e) => set('vibrate', e.target.checked)} className="size-4 accent-blue-600" />
        Kurz vibrieren <span className="text-sm text-gray-500">(nicht auf dem iPhone)</span>
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={f.sound} onChange={(e) => set('sound', e.target.checked)} className="size-4 accent-blue-600" />
        Leiser Ton
      </label>
      <p className="text-xs text-gray-500">Gilt nur für dieses Gerät.</p>
    </section>
  )
}
