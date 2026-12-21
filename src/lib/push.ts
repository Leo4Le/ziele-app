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

/**
 * Asks for permission, subscribes and stores the subscription. Returns an error message or ''.
 * A browser subscription the current account can't see (RLS) belongs to someone else: it is
 * dropped and replaced, so pushes never go to the wrong account.
 */
export async function enablePush(): Promise<string> {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
  if (!key) return 'Push ist in diesem Build nicht eingerichtet (VITE_VAPID_PUBLIC_KEY fehlt).'
  if ((await Notification.requestPermission()) !== 'granted') return 'Benachrichtigungen wurden nicht erlaubt.'
  const reg = await navigator.serviceWorker.ready
  const existing = await reg.pushManager.getSubscription()
  if (existing) {
    const { data, error } = await supabase.from('push_subscriptions').select('id').eq('endpoint', existing.endpoint).maybeSingle()
    if (error) return error.message
    if (data) return '' // already registered for this account
    await existing.unsubscribe() // invalidates the endpoint the other account may still have stored
  }
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
  const json = sub.toJSON()
  const { error } = await write({
    table: 'push_subscriptions',
    kind: 'insert',
    rows: [{ id: crypto.randomUUID(), endpoint: sub.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth }],
  })
  if (error) {
    await sub.unsubscribe() // don't leave a working endpoint behind that no row tracks
    return error.message
  }
  return ''
}

/**
 * Removes this device's subscription. The browser side goes first and needs no network, so the
 * device stops receiving pushes even if the row delete below fails or hangs.
 */
export async function disablePush(): Promise<string> {
  const sub = await currentSubscription()
  if (!sub) return ''
  const endpoint = sub.endpoint
  await sub.unsubscribe()
  const { data } = await supabase.from('push_subscriptions').select('id').eq('endpoint', endpoint).maybeSingle()
  if (!data) return ''
  const { error } = await write({ table: 'push_subscriptions', kind: 'delete', id: data.id })
  return error?.message ?? ''
}

/** Signed out: this browser must not receive anyone's pushes. Local only, no network needed. */
export async function dropAllSubscriptions() {
  try {
    await (await currentSubscription())?.unsubscribe()
  } catch {
    /* push unavailable */
  }
}

/**
 * Run on every sign-in: if this browser has a push subscription the signed-in account can't see
 * (RLS), it belongs to another account – drop it. Only acts on a successful, empty lookup.
 */
export async function dropForeignSubscription() {
  try {
    const sub = await currentSubscription()
    if (!sub) return
    const { data, error } = await supabase.from('push_subscriptions').select('id').eq('endpoint', sub.endpoint).maybeSingle()
    if (!error && !data) await sub.unsubscribe()
  } catch {
    /* offline or push unavailable: checked again on the next sign-in/start */
  }
}
