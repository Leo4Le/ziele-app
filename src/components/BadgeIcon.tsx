import {
  Award,
  BicepsFlexed,
  CalendarCheck,
  CircleCheck,
  Flame,
  Gem,
  Medal,
  Moon,
  Sprout,
  Star,
  Sunrise,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  first: CircleCheck,
  'total-10': Zap,
  'total-50': Medal,
  'total-100': Gem,
  'week-first': Sprout,
  'week-10': BicepsFlexed,
  'week-all': CalendarCheck,
  'streak-7': Flame,
  'best-week': Trophy,
  'goal-1': Target,
  'goal-done': Target,
  'day-all': CircleCheck,
  'top-3': Star,
  'early-bird': Sunrise,
  'night-owl': Moon,
}

/** Icon for a badge/moment kind (lib/achievements stays free of React). */
export default function BadgeIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = ICONS[kind] ?? Award
  return <Icon aria-hidden="true" className={className} />
}
