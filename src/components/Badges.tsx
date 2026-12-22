import { useAchievements } from '../hooks/useAchievements'
import { BADGES, bestWeek, doneStreaks, perfectStreaks } from '../lib/achievements'
import { berlinToday, days, isoWeek, shortDate } from '../lib/dates'

/** All badges: unlocked in colour with date and ×count, locked in grey with how to get them. */
export default function Badges() {
  const { tasks, events, ready } = useAchievements()
  if (!ready) return null
  const today = berlinToday()
  const best = bestWeek(tasks)
  const normal = doneStreaks(tasks, today)
  const perfect = perfectStreaks(tasks, today)
  const byKind = (kind: string) => events.filter((e) => e.kind === kind).sort((a, b) => a.earned_at.localeCompare(b.earned_at))
  const unlocked = BADGES.filter((b) => byKind(b.kind).length > 0).length
  const tile = 'rounded-md border border-gray-200 p-2 dark:border-gray-800'

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">
        Erfolge{' '}
        <span className="text-sm font-normal text-gray-500">
          · {unlocked} von {BADGES.length}
        </span>
      </h2>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <div className={tile}>
          <dt className="text-gray-500">🏆 Beste Woche</dt>
          <dd className="font-semibold">{best ? `KW ${isoWeek(best.week)} mit ${best.count}` : '–'}</dd>
        </div>
        <div className={tile}>
          <dt className="text-gray-500">🔥 Längste Streak</dt>
          <dd className="font-semibold">{days(normal.longest)}</dd>
        </div>
        <div className={tile}>
          <dt className="text-gray-500">💙 Längste perfekte Streak</dt>
          <dd className="font-semibold">{days(perfect.longest)}</dd>
        </div>
      </dl>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {BADGES.map((b) => {
          const got = byKind(b.kind)
          const on = got.length > 0
          return (
            <li
              key={b.kind}
              className={`rounded-md border p-2 ${on ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950' : 'border-gray-200 dark:border-gray-800'}`}
            >
              <div className="flex items-start justify-between">
                <span aria-hidden="true" className={`text-2xl ${on ? '' : 'opacity-30 grayscale'}`}>
                  {b.icon}
                </span>
                {b.repeatable && on && <span className="text-sm font-bold">×{got.length}</span>}
              </div>
              <div className="text-sm font-semibold">
                {b.title}
                <span className="sr-only">{on ? ' (freigeschaltet)' : ' (noch nicht freigeschaltet)'}</span>
              </div>
              <div className="text-xs text-gray-500">
                {on ? `${got.length > 1 ? 'zuletzt' : 'am'} ${shortDate(got[got.length - 1].earned_at.slice(0, 10))}` : b.how}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
