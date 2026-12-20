import { NavLink } from 'react-router'

const links = [
  { to: '/heute', label: 'Heute' },
  { to: '/woche', label: 'Woche' },
  { to: '/monat', label: 'Monat' },
  { to: '/statistik', label: 'Statistik' },
  { to: '/rueckblick', label: 'Rückblick' },
]

// Bottom bar on phones, sidebar from md upwards.
export default function Nav() {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-gray-200 bg-white md:sticky md:top-0 md:h-dvh md:w-48 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3 dark:border-gray-800 dark:bg-gray-950"
    >
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            `flex-1 py-3 text-center text-sm md:flex-none md:rounded-md md:px-3 md:py-2 md:text-left ${
              isActive
                ? 'font-semibold text-blue-600 md:bg-blue-50 dark:text-blue-400 md:dark:bg-blue-950'
                : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            }`
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  )
}
