import { describe, expect, it } from 'vitest'
import { allowedEndpoint, dueNotifications, localNow, type Settings } from './due'

const settings: Settings = {
  timezone: 'Europe/Berlin',
  morning_enabled: true,
  morning_time: '07:30:00',
  evening_enabled: true,
  evening_time: '20:00:00',
  deadline_enabled: true,
  deadline_hours_before: 2,
  sunday_review_enabled: true,
  sunday_review_time: '18:00:00',
  monthly_recap_enabled: true,
  streak_warning_enabled: true,
  streak_warning_time: '21:00:00',
}
const task = (over: object) => ({ id: 't1', title: 'Mathe', status: 'open', planned_date: '2026-12-21', priority: null, deadline: null, ...over })
const keys = (n: { key: string }[]) => n.map((x) => x.key)

describe('localNow', () => {
  it('converts to the user time zone', () => {
    expect(localNow(new Date('2026-12-21T06:35:00Z'), 'Europe/Berlin')).toEqual({ date: '2026-12-21', minutes: 455, weekday: 1, day: 21 })
  })
})

describe('dueNotifications', () => {
  // Monday 21.12.2026, 07:35 Berlin
  const morning = new Date('2026-12-21T06:35:00Z')

  it('morning overview inside the hour after the set time, once per day', () => {
    const n = dueNotifications(settings, morning, { tasks: [task({}), task({ id: 't2', title: 'Sport', priority: 1 })], doneDates: [] }, new Set())
    expect(keys(n)).toEqual(['morning:2026-12-21'])
    expect(n[0].body).toContain('2 Aufgaben')
    expect(n[0].body).toContain('Sport')
    expect(dueNotifications(settings, morning, { tasks: [], doneDates: [] }, new Set(['morning:2026-12-21']))).toEqual([])
    // 08:35 is more than an hour late: skipped (e.g. after enabling push in the evening)
    expect(dueNotifications(settings, new Date('2026-12-21T07:35:00Z'), { tasks: [], doneDates: [] }, new Set())).toEqual([])
  })

  it('respects disabled kinds', () => {
    expect(dueNotifications({ ...settings, morning_enabled: false }, morning, { tasks: [], doneDates: [] }, new Set())).toEqual([])
  })

  it('evening summary counts done/total of today', () => {
    const n = dueNotifications(
      settings,
      new Date('2026-12-21T19:05:00Z'),
      { tasks: [task({ status: 'done' }), task({ id: 't2' })], doneDates: ['2026-12-21'] },
      new Set(),
    )
    expect(keys(n)).toEqual(['evening:2026-12-21'])
    expect(n[0].body).toContain('1 von 2')
  })

  it('deadline reminder once per task and deadline, only for open tasks in the window', () => {
    const data = {
      tasks: [
        task({ id: 'a', deadline: '2026-12-21T08:00:00Z' }), // 85 min ahead
        task({ id: 'b', deadline: '2026-12-21T12:00:00Z' }), // too far
        task({ id: 'c', deadline: '2026-12-21T07:00:00Z', status: 'done' }),
        task({ id: 'd', deadline: '2026-12-21T06:00:00Z' }), // already past
      ],
      doneDates: [],
    }
    const n = dueNotifications({ ...settings, morning_enabled: false }, morning, data, new Set())
    expect(keys(n)).toEqual(['deadline:a:2026-12-21T08:00:00Z'])
    expect(n[0].body).toContain('Mathe')
  })

  it('sunday review and monthly recap', () => {
    // Sunday 27.12.2026, 18:10 Berlin
    expect(keys(dueNotifications(settings, new Date('2026-12-27T17:10:00Z'), { tasks: [], doneDates: [] }, new Set()))).toEqual([
      'review:2026-12-27',
    ])
    // Friday 1.1.2027, 07:40 Berlin → morning + recap for December
    const n = dueNotifications(settings, new Date('2027-01-01T06:40:00Z'), { tasks: [], doneDates: [] }, new Set())
    expect(keys(n)).toEqual(['morning:2027-01-01', 'recap:2027-01'])
    expect(n[1].body).toContain('Dezember')
  })

  it('streak warning only when nothing is done today and a streak of ≥ 2 days would break', () => {
    const at = new Date('2026-12-21T20:05:00Z') // 21:05
    const s = { ...settings, evening_enabled: false }
    expect(keys(dueNotifications(s, at, { tasks: [], doneDates: ['2026-12-19', '2026-12-20'] }, new Set()))).toEqual([
      'streak:2026-12-21',
    ])
    expect(dueNotifications(s, at, { tasks: [], doneDates: ['2026-12-20', '2026-12-21'] }, new Set())).toEqual([])
    expect(dueNotifications(s, at, { tasks: [], doneDates: ['2026-12-20'] }, new Set())).toEqual([])
  })
})

describe('allowedEndpoint', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ])('allows %s', (url) => expect(allowedEndpoint(url)).toBe(true))

  it.each([
    'http://fcm.googleapis.com/x', // not https
    'https://fcm.googleapis.com:8443/x', // custom port
    'https://user:pw@fcm.googleapis.com/x', // userinfo
    'https://fcm.googleapis.com.evil.com/x', // suffix trick
    'https://evilfcm.googleapis.com.example/x',
    'https://notify.windows.com.evil.com/x',
    'https://169.254.169.254/latest/meta-data',
    'kaputt',
  ])('rejects %s', (url) => expect(allowedEndpoint(url)).toBe(false))
})
