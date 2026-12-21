// Web Push subscription for this browser. The send-push Edge Function delivers the messages.
import { write } from './offline'
import { supabase } from './supabase'

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** VAPID public key (base64url) → bytes for pushManager.subscribe. */
function keyBytes(base64url: string) {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4)
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** Asks for permission, subscribes and stores the subscription. Returns an error message or ''. */
export async function enablePush(): Promise<string> {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
  if (!key) return 'Push ist in diesem Build nicht eingerichtet (VITE_VAPID_PUBLIC_KEY fehlt).'
  if ((await Notification.requestPermission()) !== 'granted') return 'Benachrichtigungen wurden nicht erlaubt.'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }))
  const json = sub.toJSON()
  const { error } = await write({
    table: 'push_subscriptions',
    kind: 'insert',
    rows: [{ id: crypto.randomUUID(), endpoint: sub.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth }],
  })
  // duplicate endpoint = this device is already registered
  return error && !/duplicate key/i.test(error.message) ? error.message : ''
}

export async function disablePush(): Promise<string> {
  const sub = await currentSubscription()
  if (!sub) return ''
  const { data } = await supabase.from('push_subscriptions').select('id').eq('endpoint', sub.endpoint).maybeSingle()
  if (data) {
    const { error } = await write({ table: 'push_subscriptions', kind: 'delete', id: data.id })
    if (error) return error.message
  }
  await sub.unsubscribe()
  return ''
}
