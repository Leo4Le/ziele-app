import { useCallback, useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Heatmap from '../components/Heatmap'
import { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { berlinToday, isoWeek, monday, monthStart } from '../lib/dates'
import {
  byHour,
  byWeekday,
  completionRate,
  dailyDone,
  goalProgress,
  periodRange,
  periodTasks,
  streaks,
  weeklyRates,
  type PeriodKind,
} from '../lib/stats'
import { cachedRows } from '../lib/offline'
import { fetchAll, supabase } from '../lib/supabase'
import type { Goal, Task } from '../types'

const periods: { kind: PeriodKind; label: string }[] = [
  { kind: 'week', label: 'Diese Woche' },
  { kind: 'month', label: 'Dieser Monat' },
  { kind: '3months', label: 'Letzte 3 Monate' },
  { kind: 'year', label: 'Dieses Jahr' },
]
const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const pct = (r: number | null) => (r === null ? '–' : `${Math.round(r * 100)} %`)

// Recessive axes/grid; marks in currentColor so they follow the light/dark text class on the wrapper.
const axis = { stroke: 'currentColor', tick: { fontSize: 12, fill: 'currentColor' }, tickLine: false } as const
const tooltip = {
  contentStyle: { background: 'var(--color-gray-900)', border: 'none', borderRadius: 6, color: 'white', fontSize: 12 },
  itemStyle: { color: 'white' },
  cursor: { fill: 'currentColor', fillOpacity: 0.08, stroke: 'currentColor', strokeOpacity: 0.3 },
}

const fetchStats = (from: string, to: string) =>
  Promise.all([
    cachedRows<Task>(
      `stats:${from}:${to}`,
      'tasks',
      fetchAll<Task>((a, b) =>
        supabase
          .from('tasks')
          .select('*')
          .or(
            `and(planned_date.gte.${from},planned_date.lte.${to}),and(planned_week.gte.${monday(from)},planned_week.lte.${to})`,
          )
          .order('id')
          .range(a, b),
      ),
    ),
    cachedRows<Goal>(
      `stats:goals:${from}:${to}`,
      'goals',
      supabase.from('goals').select('*').gte('month', monthStart(from)).lte('month', to).order('month'),
      (r) => r.month >= monthStart(from) && r.month <= to,
    ),
    // all-time completions, for streaks
    cachedRows<Task>(
      'stats:done',
      'tasks',
      fetchAll<Task>((a, b) => supabase.from('tasks').select('*').eq('status', 'done').order('id').range(a, b)),
      (r) => r.status === 'done',
    ),
  ])

export default function Statistik() {
  const [today] = useState(berlinToday) // fixed while the page is open
  const [kind, setKind] = useState<PeriodKind>('month')
  const { from, to } = periodRange(kind, today)
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [doneAll, setDoneAll] = useState<Task[]>([])

  const load = useCallback(async () => {
    const range = periodRange(kind, today)
    const [t, g, d] = await fetchStats(range.from, range.to)
    const failed = [t, g, d].find((r) => r.error)
    if (failed) return failed
    setTasks(t.data)
    setGoals(g.data)
    setDoneAll(d.data)
    return { error: null }
  }, [kind, today])
  const { error, reload } = useRunner(load)

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void reload()
  }, [reload])

  const inPeriod = periodTasks(tasks, from, to)
  const rate = completionRate(inPeriod)
  const weekly = weeklyRates(inPeriod, from, to).map((w) => ({
    label: `KW ${isoWeek(w.week)}`,
    percent: w.rate === null ? null : Math.round(w.rate * 100),
  }))
  const perWeekday = byWeekday(inPeriod).map((n, i) => ({ label: weekdays[i], n }))
  const perHour = byHour(inPeriod).map((n, h) => ({ label: `${h}`, n }))
  const streak = streaks(dailyDone(doneAll), today)

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-bold">Statistik</h1>
      <ErrorBox error={error} />

      <div role="group" aria-label="Zeitraum" className="flex flex-wrap gap-2">
        {periods.map((p) => (
          <button
            key={p.kind}
            aria-pressed={kind === p.kind}
            onClick={() => setKind(p.kind)}
            className={`rounded-full border px-3 py-1 text-sm ${kind === p.kind ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 dark:border-gray-700'}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Umsetzungsquote" value={pct(rate.rate)} big />
        <Stat label="Erledigt" value={`${rate.done} von ${rate.done + rate.open + rate.dropped}`} />
        <Stat label="Verschoben" value={`${rate.moved} (${pct(rate.movedRate)})`} />
        <Stat label="Streak" value={`${streak.current} Tage`} hint={`längste: ${streak.longest}`} />
      </section>

      {weekly.length > 1 && (
        <Chart title="Quote pro Woche">
          <LineChart data={weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
            <XAxis dataKey="label" {...axis} />
            <YAxis domain={[0, 100]} unit=" %" {...axis} axisLine={false} />
            <Tooltip {...tooltip} formatter={(v) => [`${v} %`, 'Quote']} />
            <Line
              dataKey="percent"
              stroke="var(--color-blue-600)"
              strokeWidth={2}
              dot={{ r: 4, strokeWidth: 0, fill: 'var(--color-blue-600)' }}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </Chart>
      )}

      <Chart title="Erledigt nach Wochentag">
        <BarChart data={perWeekday} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis dataKey="label" {...axis} />
          <YAxis allowDecimals={false} {...axis} axisLine={false} />
          <Tooltip {...tooltip} formatter={(v) => [v, 'erledigt']} />
          <Bar dataKey="n" fill="var(--color-blue-600)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </Chart>

      <Chart title="Erledigt nach Uhrzeit">
        <BarChart data={perHour} margin={{ top: 8, right: 8, left: -24, bottom: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis dataKey="label" {...axis} interval={2} />
          <YAxis allowDecimals={false} {...axis} axisLine={false} />
          <Tooltip {...tooltip} labelFormatter={(h) => `${h}–${Number(h) + 1} Uhr`} formatter={(v) => [v, 'erledigt']} />
          <Bar dataKey="n" fill="var(--color-blue-600)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </Chart>

      <section>
        <h2 className="mb-2 font-semibold">Erledigte Aufgaben pro Tag</h2>
        <Heatmap days={dailyDone(inPeriod)} from={from} to={to} />
      </section>

      {goals.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Quote pro Monatsziel</h2>
          <ul className="flex flex-col gap-2">
            {goals.map((g) => {
              const p = goalProgress(g, tasks)
              return (
                <li key={g.id}>
                  <div className="flex justify-between text-sm">
                    <span>{g.title}</span>
                    <span className="text-gray-500">
                      {p.done}/{p.total} · {p.percent} %
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-gray-200 dark:bg-gray-800">
                    <div className="h-2 rounded-full bg-blue-600" style={{ width: `${p.percent}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

function Stat({ label, value, hint, big }: { label: string; value: string; hint?: string; big?: boolean }) {
  return (
    <div className="rounded-md border border-gray-200 p-3 dark:border-gray-800">
      <div className="text-sm text-gray-500">{label}</div>
      <div className={big ? 'text-3xl font-bold' : 'text-xl font-semibold'}>{value}</div>
      {hint && <div className="text-xs text-gray-500">{hint}</div>}
    </div>
  )
}

function Chart({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <section>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <div className="h-52 text-gray-400 dark:text-gray-600">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </section>
  )
}
