import { useCallback, useEffect, useState } from 'react'
import { ErrorBox } from '../components/TaskList'
import { useRunner } from '../hooks/useRunner'
import { cachedRows, write } from '../lib/offline'
import { currentSubscription, disablePush, enablePush, pushSupported } from '../lib/push'
import { supabase } from '../lib/supabase'
import type { NotificationSettings } from '../types'

type Draft = Omit<NotificationSettings, 'id'>
const DEFAULTS: Draft = {
  timezone: 'Europe/Berlin',
  morning_enabled: true,
  morning_time: '07:30',
  evening_enabled: true,
  evening_time: '20:00',
  deadline_enabled: true,
  deadline_hours_before: 2,
  sunday_review_enabled: true,
  sunday_review_time: '18:00',
  monthly_recap_enabled: true,
  streak_warning_enabled: true,
  streak_warning_time: '21:00',
}

// [switch field, label, explanation, time field]
const KINDS: [keyof Draft, string, string, keyof Draft | null][] = [
  ['morning_enabled', 'Morgen-Übersicht', 'Was heute ansteht, mit deinen Top 3', 'morning_time'],
  ['evening_enabled', 'Abend-Erinnerung', 'Wie viel geschafft ist, Plan für morgen', 'evening_time'],
  ['sunday_review_enabled', 'Sonntags-Review', 'Erinnerung an dein Wochen-Review', 'sunday_review_time'],
  ['streak_warning_enabled', 'Streak-Warnung', 'Wenn heute noch nichts erledigt ist und deine Serie reißen würde', 'streak_warning_time'],
  ['monthly_recap_enabled', 'Monats-Recap', 'Am 1. des Monats zur Zeit der Morgen-Übersicht', null],
  ['deadline_enabled', 'Deadline-Erinnerung', 'Kurz bevor eine Deadline abläuft', null],
]

const hhmm = (t: string) => t.slice(0, 5)

export default function Benachrichtigungen() {
  const [row, setRow] = useState<NotificationSettings | null>(null)
  const [draft, setDraft] = useState<Draft>(DEFAULTS)
  const [subscribed, setSubscribed] = useState(false)
  const [pushError, setPushError] = useState('')
  const [working, setWorking] = useState(false)

  const load = useCallback(async () => {
    const r = await cachedRows<NotificationSettings>(
      'notification-settings',
      'notification_settings',
      supabase.from('notification_settings').select('*'),
    )
    if (!r.error && r.data[0]) {
      setRow(r.data[0])
      const { id: _id, ...rest } = r.data[0]
      setDraft({ ...rest, morning_time: hhmm(rest.morning_time), evening_time: hhmm(rest.evening_time), sunday_review_time: hhmm(rest.sunday_review_time), streak_warning_time: hhmm(rest.streak_warning_time) })
    }
    return r
  }, [])
  const { busy, error, run, reload } = useRunner(load)

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase / the browser
    void reload()
    void currentSubscription().then((s) => setSubscribed(!!s))
  }, [reload])

  async function togglePush() {
    setWorking(true)
    const err = subscribed ? await disablePush() : await enablePush()
    setPushError(err)
    setSubscribed(!!(await currentSubscription()))
    setWorking(false)
  }

  const save = () =>
    void run(() =>
      row
        ? write({ table: 'notification_settings', kind: 'update', id: row.id, values: draft })
        : write({ table: 'notification_settings', kind: 'insert', rows: [{ id: crypto.randomUUID(), ...draft }] }),
    )

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v })
  const ios = /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Benachrichtigungen</h1>

      <section className="flex flex-col gap-2 rounded-md border border-gray-200 p-3 dark:border-gray-800">
        <h2 className="font-semibold">Auf diesem Gerät</h2>
        {!pushSupported() ? (
          <p className="text-sm">
            Dieser Browser kann keine Push-Nachrichten empfangen.
            {ios && ' Auf dem iPhone: App erst über „Teilen → Zum Home-Bildschirm“ installieren und von dort öffnen.'}
          </p>
        ) : (
          <>
            <p className="text-sm">{subscribed ? 'Push ist auf diesem Gerät aktiv.' : 'Push ist auf diesem Gerät aus.'}</p>
            <button
              onClick={() => void togglePush()}
              disabled={working}
              className="self-start rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
            >
              {subscribed ? 'Auf diesem Gerät ausschalten' : 'Auf diesem Gerät einschalten'}
            </button>
          </>
        )}
        <ErrorBox error={pushError} />
      </section>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <h2 className="font-semibold">Was und wann</h2>
        <ErrorBox error={error} />
        {KINDS.map(([flag, label, hint, time]) => (
          <div key={flag} className="flex items-start gap-3">
            <input
              type="checkbox"
              id={flag}
              checked={draft[flag] as boolean}
              onChange={(e) => set(flag, e.target.checked as never)}
              className="mt-1 size-5 accent-blue-600"
            />
            <label htmlFor={flag} className="flex-1">
              <span className="font-medium">{label}</span>
              <span className="block text-sm text-gray-500">{hint}</span>
            </label>
            {time && (
              <input
                type="time"
                aria-label={`Uhrzeit ${label}`}
                value={draft[time] as string}
                disabled={!draft[flag]}
                onChange={(e) => set(time, e.target.value as never)}
                className="rounded-md border border-gray-300 bg-transparent px-2 py-1 disabled:opacity-40 dark:border-gray-700"
              />
            )}
            {flag === 'deadline_enabled' && (
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="number"
                  min={1}
                  max={48}
                  value={draft.deadline_hours_before}
                  disabled={!draft.deadline_enabled}
                  onChange={(e) => set('deadline_hours_before', Math.min(48, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-14 rounded-md border border-gray-300 bg-transparent px-2 py-1 disabled:opacity-40 dark:border-gray-700"
                />
                h vorher
              </label>
            )}
          </div>
        ))}
        <button type="submit" disabled={busy} className="self-start rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
          Einstellungen speichern
        </button>
        <p className="text-xs text-gray-500">
          Zeiten in deiner Zeitzone ({draft.timezone}). Nachrichten kommen bis zu 5 Minuten nach der eingestellten Zeit.
        </p>
      </form>
    </div>
  )
}
