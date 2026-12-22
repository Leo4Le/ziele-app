import { useAchievements } from '../hooks/useAchievements'
import { doneStreaks, perfectStreaks } from '../lib/achievements'
import { berlinToday, days } from '../lib/dates'
import Flame from './Flame'

/** Both streaks at the top of Heute: normal (orange) and perfect (blue/gold). */
export default function StreakFlames() {
  const { tasks, ready } = useAchievements()
  if (!ready) return null
  const today = berlinToday()
  const normal = doneStreaks(tasks, today).current
  const perfect = perfectStreaks(tasks, today).current
  return (
    <div className="flex items-end gap-5">
      <div className="flex items-end gap-1.5" title="Tage am Stück mit mindestens einer erledigten Aufgabe">
        <Flame days={normal} />
        <span className="text-sm">
          <strong>{days(normal)}</strong> <span className="text-gray-500">Streak</span>
        </span>
      </div>
      <div className="flex items-end gap-1.5" title="Tage am Stück, an denen alle Tagesaufgaben erledigt waren">
        <Flame days={perfect} perfect />
        <span className="text-sm">
          <strong>{days(perfect)}</strong> <span className="text-gray-500">perfekt</span>
        </span>
      </div>
    </div>
  )
}
