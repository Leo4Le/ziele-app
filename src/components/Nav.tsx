import { CalendarRange, ChartColumn, RotateCcwClock, Sun, Target } from 'lucide-react'
import { NavLink } from 'react-router'

const icon = 'size-6 shrink-0 md:size-5'
const links = [
  { to: '/heute', label: 'Heute', Icon: Sun },
  { to: '/woche', label: 'Woche', Icon: CalendarRange },
  { to: '/monat', label: 'Monat', Icon: Target },
  { to: '/statistik', label: 'Statistik', Icon: ChartColumn },
  { to: '/rueckblick', label: 'Rückblick', Icon: RotateCcwClock },
]

// Bottom bar on phones (icon above the word), sidebar from md upwards (icon beside it).
export default function Nav() {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-48 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3 md:pb-3 dark:border-gray-800 dark:bg-gray-950"
    >
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            `flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] md:flex-none md:flex-row md:gap-2 md:rounded-md md:px-3 md:py-2 md:text-sm ${
              isActive
                ? 'font-semibold text-blue-600 md:bg-blue-50 dark:text-blue-400 md:dark:bg-blue-950'
                : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            }`
          }
        >
          <link.Icon aria-hidden="true" className={icon} />
          <span className="truncate">{link.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
