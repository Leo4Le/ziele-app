import { Moon, Sun, SunMoon } from 'lucide-react'
import { useEffect, useState } from 'react'

type Theme = 'system' | 'light' | 'dark'
const next: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' }
const label: Record<Theme, string> = { system: 'Design: System', light: 'Design: Hell', dark: 'Design: Dunkel' }
const icon = { system: SunMoon, light: Sun, dark: Moon }

function read(): Theme {
  try {
    const t = localStorage.getItem('theme')
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

/** Cycles System → Hell → Dunkel. Same rule as the pre-paint script in index.html. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState(read)
  const Icon = icon[theme]

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () =>
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
    apply()
    try {
      if (theme === 'system') localStorage.removeItem('theme')
      else localStorage.setItem('theme', theme)
    } catch {
      /* not remembered across reloads */
    }
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  return (
    <button
      onClick={() => setTheme(next[theme])}
      aria-label={`${label[theme]} (wechseln)`}
      title={label[theme]}
      className="px-2 text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-100"
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  )
}
