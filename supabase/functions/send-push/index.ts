// Supabase Edge Function (Deno). Called every 5 minutes by pg_cron (migration 003).
// Finds due notifications per user (due.ts) and sends them via Web Push.
// Secrets (set with `supabase secrets set`): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from 'npm:@supabase/supabase-js@2'
import * as webpush from 'npm:web-push@4.0.0'
import { allowedEndpoint, dueNotifications, localNow, type PushTask, type Settings } from './due.ts'

const env = (name: string) => {
  const v = Deno.env.get(name)
  if (!v) throw new Error(`Secret ${name} fehlt`)
  return v
}

/** Constant-time comparison, so the secret can't be guessed byte by byte from response times. */
function sameSecret(a: string, b: string) {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  if (x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

Deno.serve(async (req) => {
  if (!sameSecret(req.headers.get('x-cron-secret') ?? '', env('CRON_SECRET'))) {
    return new Response('forbidden', { status: 403 })
  }
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
  // Service role bypasses RLS: every query below filters by user_id explicitly.
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const now = new Date()
  const report = { users: 0, sent: 0, removed: 0, errors: [] as string[] }

  const { data: subs, error: subError } = await db.from('push_subscriptions').select('*')
  if (subError) return Response.json({ error: subError.message }, { status: 500 })
  const users = [...new Set(subs.map((s) => s.user_id as string))]
  const { data: allSettings } = await db.from('notification_settings').select('*').in('user_id', users)

  for (const userId of users) {
    report.users++
    try {
      const settings = (allSettings?.find((s) => s.user_id === userId) ?? defaults()) as Settings
      const today = localNow(now, settings.timezone).date
      const soon = new Date(now.getTime() + 48 * 3_600_000).toISOString()
      const since = new Date(now.getTime() - 40 * 86_400_000).toISOString()
      const [tasks, done, log] = await Promise.all([
        db
          .from('tasks')
          .select('id,title,status,planned_date,priority,deadline')
          .eq('user_id', userId)
          .or(`planned_date.eq.${today},and(status.eq.open,deadline.gte.${now.toISOString()},deadline.lte.${soon})`),
        db.from('tasks').select('completed_at').eq('user_id', userId).eq('status', 'done').gte('completed_at', since),
        db.from('push_log').select('key').eq('user_id', userId),
      ])
      if (tasks.error || done.error || log.error) throw new Error((tasks.error ?? done.error ?? log.error)!.message)

      const doneDates = done.data.map((r) => localNow(new Date(r.completed_at), settings.timezone).date)
      const due = dueNotifications(settings, now, { tasks: tasks.data as PushTask[], doneDates }, new Set(log.data.map((r) => r.key)))

      for (const n of due) {
        let delivered = false
        for (const s of subs.filter((x) => x.user_id === userId)) {
          if (!allowedEndpoint(s.endpoint)) {
            // not a known push service: never contact it, drop the row
            await db.from('push_subscriptions').delete().eq('id', s.id)
            report.removed++
            continue
          }
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              JSON.stringify({ title: n.title, body: n.body, url: n.url, tag: n.key }),
              { TTL: 3600, timeout: 5000 }, // one slow endpoint must not stall the whole run
            )
            delivered = true
            report.sent++
          } catch (e) {
            const status = (e as { statusCode?: number }).statusCode
            // 404/410: the browser dropped this subscription for good
            if (status === 404 || status === 410) {
              await db.from('push_subscriptions').delete().eq('id', s.id)
              report.removed++
            } else report.errors.push(`${status ?? ''} ${(e as Error).message}`)
          }
        }
        // only remember what reached at least one device, so failures are retried next run
        if (delivered) await db.from('push_log').upsert({ user_id: userId, key: n.key }, { ignoreDuplicates: true })
      }
    } catch (e) {
      report.errors.push((e as Error).message)
    }
  }
  return Response.json(report)
})

/** Same defaults as the table, for users who never opened the settings. */
function defaults(): Settings {
  return {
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
}
