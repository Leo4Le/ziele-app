import { useCallback, useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Heatmap from '../components/Heatmap'
import { Card, CardStack, RecapCards } from '../components/RecapCards'
import { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { addDays, addMonths, berlinToday, monday, monthLabel, monthStart } from '../lib/dates'
import { cachedRows } from '../lib/offline'
import { recap, topWords, yearByMonth } from '../lib/recap'
import { completionRate, dailyDone, periodTasks } from '../lib/stats'
import { fetchAll, supabase } from '../lib/supabase'
import type { Goal, Task } from '../types'

/** Tasks planned in [from, to] (day tasks by date, week tasks by their Monday) and goals of those months. */
const loadRange = (key: string, from: string, to: string) =>
  Promise.all([
    cachedRows<Task>(
      `rueckblick:${key}`,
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
      `rueckblick:goals:${key}`,
      'goals',
      supabase.from('goals').select('*').gte('month', from).lte('month', to).order('created_at'),
      (g) => g.month >= from && g.month <= to,
    ),
  ])

const monthEnd = (month: string) => addDays(addMonths(month, 1), -1)

export default function Rueckblick() {
  const [today] = useState(berlinToday)
  const lastMonth = addMonths(monthStart(today), -1)
  // The year review opens in December; before that the latest complete year is last year.
  const lastYear = Number(today.slice(0, 4)) - (today.slice(5, 7) === '12' ? 0 : 1)
  const [mode, setMode] = useState<'month' | 'year'>('month')
  const [month, setMonth] = useState(lastMonth)
  const [year, setYear] = useState(lastYear)
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])

  // Loads the chosen period plus the one before it, for the ↑/↓ comparison.
  const load = useCallback(async () => {
    const [t, g] =
      mode === 'month'
        ? await loadRange(`month:${month}`, addMonths(month, -1), monthEnd(month))
        : await loadRange(`year:${year}`, `${year - 1}-01-01`, `${year}-12-31`)
    if (!t.error && !g.error) {
      setTasks(t.data)
      setGoals(g.data)
    }
    return t.error ? t : g
  }, [mode, month, year])
  const { error, reload } = useRunner(load)

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void reload()
  }, [reload])

  const isMonth = mode === 'month'
  const [from, to, prevFrom, prevTo] = isMonth
    ? [month, monthEnd(month), addMonths(month, -1), addDays(month, -1)]
    : [`${year}-01-01`, `${year}-12-31`, `${year - 1}-01-01`, `${year - 1}-12-31`]
  const prevRate = completionRate(periodTasks(tasks, prevFrom, prevTo)).rate
  const r = recap(tasks, goals, from, to, prevRate, isMonth ? 10 : 20)

  const step = (dir: number) => (isMonth ? setMonth(addMonths(month, dir)) : setYear(year + dir))
  const atLatest = isMonth ? month >= lastMonth : year >= lastYear

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Rückblick</h1>
      <ErrorBox error={error} />
      <div role="group" aria-label="Rückblick für" className="flex gap-2">
        {(['month', 'year'] as const).map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full border px-3 py-1 text-sm ${mode === m ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 dark:border-gray-700'}`}
          >
            {m === 'month' ? 'Monats-Recap' : 'Jahresrückblick'}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <button aria-label="Zurück" onClick={() => step(-1)} className="px-3 text-xl">
          ‹
        </button>
        <h2 className="text-lg font-semibold">Dein {isMonth ? monthLabel(month) : year}</h2>
        <button aria-label="Weiter" disabled={atLatest} onClick={() => step(1)} className="px-3 text-xl disabled:opacity-30">
          ›
        </button>
      </div>
      <CardStack>
        <RecapCards r={r} prevLabel={isMonth ? monthLabel(prevFrom).split(' ')[0] : 'dem Vorjahr'} />
        {!isMonth && <YearCards tasks={tasks} year={String(year)} />}
      </CardStack>
    </div>
  )
}

function YearCards({ tasks, year }: { tasks: Task[]; year: string }) {
  const y = yearByMonth(tasks, year)
  const name = (m: string) => monthLabel(m).split(' ')[0]
  const inYear = periodTasks(tasks, `${year}-01-01`, `${year}-12-31`)
  const data = y.months.map((m) => ({ label: name(m.month).slice(0, 3), percent: m.rate === null ? null : Math.round(m.rate * 100) }))
  return (
    <>
      {y.bestByRate && (
        <Card title="Bester und schwächster Monat">
          <ul className="flex flex-col gap-2">
            <li>
              Höchste Quote: <strong>{name(y.bestByRate.month)}</strong> ({Math.round((y.bestByRate.rate ?? 0) * 100)} %)
            </li>
            <li>
              Niedrigste Quote: <strong>{name(y.worstByRate!.month)}</strong> ({Math.round((y.worstByRate!.rate ?? 0) * 100)} %)
            </li>
            <li>
              Am meisten erledigt: <strong>{name(y.bestByCount!.month)}</strong> ({y.bestByCount!.done})
            </li>
            <li>
              Am wenigsten erledigt: <strong>{name(y.worstByCount!.month)}</strong> ({y.worstByCount!.done})
            </li>
          </ul>
        </Card>
      )}

      <Card title="Quote pro Monat">
        <div className="h-48 text-gray-400 dark:text-gray-600">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 0, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
              <XAxis dataKey="label" stroke="currentColor" tick={{ fontSize: 11, fill: 'currentColor' }} tickLine={false} interval={0} />
              <YAxis domain={[0, 100]} stroke="currentColor" tick={{ fontSize: 11, fill: 'currentColor' }} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v) => [`${v} %`, 'Quote']} />
              <Bar dataKey="percent" fill="var(--color-blue-600)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card title="Dein Jahr in Kästchen">
        <Heatmap days={dailyDone(inYear)} from={`${year}-01-01`} to={`${year}-12-31`} />
      </Card>

      <Card title="Wörter pro Monat">
        <ul className="flex flex-col gap-1 text-sm">
          {y.months.map((m) => {
            const words = topWords(
              periodTasks(tasks, m.month, monthEnd(m.month)).map((t) => t.title),
              3,
            )
            return (
              words.length > 0 && (
                <li key={m.month}>
                  <strong>{name(m.month)}:</strong> {words.map((w) => w.word).join(', ')}
                </li>
              )
            )
          })}
        </ul>
      </Card>
    </>
  )
}
