import { useState } from 'react'
import { supabase } from '../lib/supabase'

// Password login works in every browser and on every device (also the installed PWA).
// The magic link stays as a fallback, but (PKCE) only works in the browser that requested it.
export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [linkSent, setLinkSent] = useState(false)

  async function signIn() {
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    // On success onAuthStateChange in App switches to the app.
    if (error) setError(error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch.' : error.message)
    setBusy(false)
  }

  async function sendLink() {
    if (!email.trim()) {
      setError('Bitte zuerst die E-Mail eingeben.')
      return
    }
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      // Single-owner app: the account is created once in the Supabase dashboard.
      options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL, shouldCreateUser: false },
    })
    if (error) setError(error.message)
    else setLinkSent(true)
    setBusy(false)
  }

  const input = 'rounded-md border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700'

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-4">
      <h1 className="text-2xl font-bold">Ziele</h1>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void signIn()
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm">E-Mail</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Passwort</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-blue-600 px-3 py-2 font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Bitte warten …' : 'Anmelden'}
        </button>
      </form>
      {linkSent ? (
        <p className="text-sm">
          Login-Link an <strong>{email.trim()}</strong> gesendet. Öffne ihn in diesem Browser.
        </p>
      ) : (
        <button type="button" disabled={busy} onClick={() => void sendLink()} className="text-sm text-gray-500">
          Stattdessen Login-Link per Mail senden
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </main>
  )
}
