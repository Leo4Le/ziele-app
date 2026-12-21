import type { ReactNode } from 'react'
import { days, shortDate } from '../lib/dates'
import type { recap } from '../lib/recap'

const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
const pct = (r: number | null) => (r === null ? '–' : `${Math.round(r * 100)} %`)

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="w-[85%] shrink-0 snap-center rounded-2xl bg-blue-50 p-5 md:w-full dark:bg-blue-950">
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-blue-700 uppercase dark:text-blue-300">{title}</h2>
      {children}
    </section>
  )
}

/** Swipeable on phones (scroll-snap), a plain column on wider screens. */
export function CardStack({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-col md:overflow-visible md:px-0">
      {children}
    </div>
  )
}

const Big = ({ children }: { children: ReactNode }) => <div className="text-4xl font-bold">{children}</div>

/** The cards shared by the monthly recap and the year review. `prevLabel` names the compared period. */
export function RecapCards({ r, prevLabel }: { r: ReturnType<typeof recap>; prevLabel: string }) {
  const change = r.rateChange === null ? null : Math.round(r.rateChange * 100)
  return (
    <>
      <Card title="Überblick">
        <dl className="grid grid-cols-2 gap-3">
          {[
            ['erstellt', r.created],
            ['erledigt', r.rate.done],
            ['verschoben', r.rate.moved],
            ['gestrichen', r.rate.dropped],
          ].map(([label, n]) => (
            <div key={label}>
              <dt className="text-sm text-gray-600 dark:text-gray-400">{label}</dt>
              <dd className="text-3xl font-bold">{n}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Umsetzungsquote">
        <Big>{pct(r.rate.rate)}</Big>
        {change !== null && (
          <p className="mt-1">
            {change > 0 ? '↑' : change < 0 ? '↓' : '='} {Math.abs(change)} Prozentpunkte gegenüber {prevLabel}
          </p>
        )}
      </Card>

      <Card title="Monatsziele">
        <Big>
          {r.goalsDone.length} von {r.goalsTotal}
        </Big>
        <p className="mb-2">erreicht</p>
        <ul className="list-inside list-disc">
          {r.goalsDone.map((g) => (
            <li key={g.id}>{g.title}</li>
          ))}
        </ul>
      </Card>

      <Card title="Wann du am meisten schaffst">
        {r.bestDay ? (
          <ul className="flex flex-col gap-2">
            <li>
              Produktivster Tag: <strong>{shortDate(r.bestDay.date)}</strong> mit {r.bestDay.count} erledigten Aufgaben
            </li>
            {r.bestWeekday !== null && (
              <li>
                Stärkster Wochentag: <strong>{weekdays[r.bestWeekday]}</strong>
              </li>
            )}
            {r.bestHour !== null && (
              <li>
                Beste Tageszeit:{' '}
                <strong>
                  {r.bestHour}–{r.bestHour + 1} Uhr
                </strong>
              </li>
            )}
          </ul>
        ) : (
          <p>Noch nichts erledigt.</p>
        )}
      </Card>

      <Card title="Längste Serie">
        <Big>{days(r.longestStreak)}</Big>
        <p className="mt-1">am Stück mit mindestens einer erledigten Aufgabe · {r.activeDays === 1 ? "1 aktiver Tag" : `${r.activeDays} aktive Tage`} insgesamt</p>
      </Card>

      {r.words.length > 0 && (
        <Card title="Deine häufigsten Wörter">
          <ul className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {r.words.map((w, i) => (
              <li
                key={w.word}
                title={`${w.count}×`}
                style={{ fontSize: `${Math.max(0.9, 2 - i * 0.12)}rem` }}
                className="font-semibold"
              >
                {w.word}
                <span className="ml-0.5 text-xs font-normal text-gray-500">{w.count}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {r.mostMoved && (
        <Card title="Am häufigsten verschoben">
          <p className="text-2xl font-bold">„{r.mostMoved.title}“</p>
          <p className="mt-1">{r.mostMoved.count}× verschoben</p>
        </Card>
      )}
    </>
  )
}
