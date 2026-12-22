import { flameLevel } from '../lib/achievements'

const SIZE = [18, 22, 28, 34, 40, 48] // px per level

/** Flame icon that grows (and glows) with the streak. `perfect` = blue → gold instead of orange. */
export default function Flame({ days, perfect }: { days: number; perfect?: boolean }) {
  const level = flameLevel(days)
  const id = perfect ? 'flame-perfect' : 'flame-normal'
  const [from, to] = perfect ? ['#2563eb', '#facc15'] : ['#ea580c', '#facc15']
  return (
    <svg
      viewBox="0 0 24 32"
      width={SIZE[level]}
      height={(SIZE[level] * 32) / 24}
      aria-hidden="true"
      className={level === 0 ? 'opacity-30 grayscale' : ''}
      style={level >= 3 ? { filter: `drop-shadow(0 0 ${level * 2}px ${to})` } : undefined}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
      </defs>
      <path
        d="M12 1c1.5 5 7 8.5 7 15.5A7.5 7.5 0 0 1 4.5 19c0-3.5 2-5.5 3.5-7 .3 2.4 1.4 3.6 2.6 4C10 11 11 6 12 1Z"
        fill={`url(#${id})`}
      />
      <path
        d="M12 31a5 5 0 0 1-5-5c0-2.6 2-4 3-6 .6 1.6 1.5 2.3 2.4 2.6.3-1.6 1.6-3 3-4 1 2.2 1.6 4.2 1.6 6.4a5 5 0 0 1-5 6Z"
        fill={to}
        opacity={0.8}
      />
    </svg>
  )
}
