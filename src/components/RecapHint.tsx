import { useState } from 'react'
import { Link } from 'react-router'
import { addMonths, berlinToday, monthLabel, monthStart } from '../lib/dates'

const KEY = 'recap-hint-dismissed'

/** "Dein Recap für Dezember ist da" during the first week of a month, until dismissed. */
export default function RecapHint() {
  const today = berlinToday()
  const lastMonth = addMonths(monthStart(today), -1)
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(KEY) === lastMonth
    } catch {
      return false
    }
  })
  if (dismissed || Number(today.slice(8)) > 7) return null

  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-blue-50 p-3 text-sm dark:bg-blue-950">
      <Link to="/rueckblick" className="font-medium text-blue-700 dark:text-blue-300">
        Dein Recap für {monthLabel(lastMonth).split(' ')[0]} ist da →
      </Link>
      <button
        aria-label="Hinweis ausblenden"
        onClick={() => {
          try {
            localStorage.setItem(KEY, lastMonth)
          } catch {
            /* not remembered, hint returns on reload */
          }
          setDismissed(true)
        }}
        className="px-2 text-gray-500"
      >
        ×
      </button>
    </div>
  )
}
