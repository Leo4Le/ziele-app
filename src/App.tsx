import { lazy, Suspense, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Search, Settings } from 'lucide-react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import AchievementsProvider from './components/AchievementsProvider'
import AutoBackup from './components/AutoBackup'
import ErrorBoundary from './components/ErrorBoundary'
import Nav from './components/Nav'
import PomodoroBar from './components/PomodoroBar'
import Shortcuts from './components/Shortcuts'
import SyncBanner from './components/SyncBanner'
import ThemeToggle from './components/ThemeToggle'
import UndoToast from './components/UndoToast'
import { adoptOwner, clearOfflineData, pending } from './lib/offline'
import { disablePush, dropAllSubscriptions, dropForeignSubscription } from './lib/push'
import { clearBackups, dropForeignBackups } from './lib/localBackup'
import { setAccountStart } from './lib/account'
import { supabase } from './lib/supabase'
import Heute from './pages/Heute'
import Login from './pages/Login'
import Woche from './pages/Woche'
import Monat from './pages/Monat'
// Charts (recharts) are heavy: load these pages only when opened.
const Statistik = lazy(() => import('./pages/Statistik'))
const Rueckblick = lazy(() => import('./pages/Rueckblick'))
const Einstellungen = lazy(() => import('./pages/Einstellungen'))
const Suche = lazy(() => import('./pages/Suche'))
const Kalender = lazy(() => import('./pages/Kalender'))
const Benachrichtigungen = lazy(() => import('./pages/Benachrichtigungen'))

export default function App() {
  // undefined = still checking the stored session
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const { pathname } = useLocation()

  useEffect(() => {
    // Fires once with the stored session (INITIAL_SESSION), then on every login/logout.
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      // Before SyncBanner mounts and flushes: never replay or show another account's offline data.
      if (s) {
        adoptOwner(s.user.id)
        setAccountStart(s.user.created_at)
        void dropForeignSubscription() // e.g. another account's session expired on this device
        void dropForeignBackups(s.user.id)
      } else void dropAllSubscriptions()
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return null

  return (
    <div className="min-h-dvh bg-white text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      {session ? (
        <AchievementsProvider>
        <div className="md:flex">
          <Nav />
          {/* bottom padding keeps content clear of the fixed bottom nav and the "+" button */}
          <main className="mx-auto w-full max-w-3xl p-4 pb-36 md:pb-24">
            <SyncBanner />
            <AutoBackup userId={session.user.id} />
            <UndoToast />
            <Shortcuts />
            <PomodoroBar />
            <div className="flex items-center justify-end gap-2">
              <Link to="/suche" aria-label="Suche" title="Suche (/)" className="px-2 text-gray-500 hover:text-gray-900 dark:hover:text-gray-100">
                <Search aria-hidden="true" className="size-5" />
              </Link>
              <ThemeToggle />
              <Link to="/einstellungen" aria-label="Einstellungen" title="Einstellungen" className="px-2 text-gray-500 hover:text-gray-900 dark:hover:text-gray-100">
                <Settings aria-hidden="true" className="size-5" />
              </Link>
              <button
                onClick={async () => {
                  const waiting = pending().length
                  if (waiting && !window.confirm(`${waiting} Offline-Änderung(en) sind noch nicht gespeichert und gehen beim Abmelden verloren. Trotzdem abmelden?`)) return
                  // each network step gets its own 3 s limit
                  const within3s = <T,>(p: Promise<T>) =>
                    Promise.race([p, new Promise<{ error: Error }>((r) => setTimeout(() => r({ error: new Error('timeout') }), 3000))])
                  try {
                    // browser side is dropped first inside disablePush; the row delete is best effort
                    await within3s(disablePush())
                  } catch {
                    /* offline etc.: the server removes dead subscriptions (410) on its next run */
                  }
                  clearOfflineData()
                  await clearBackups() // the daily copies hold all data of this account
                  // Global sign-out needs the network and keeps the local session on failure:
                  // fall back to a local sign-out so this device is signed out in any case.
                  const { error } = await within3s(supabase.auth.signOut())
                  if (error) await supabase.auth.signOut({ scope: 'local' })
                  await clearBackups() // again: a backup started before sign-out may have finished meanwhile
                }}
                className="text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-100"
              >
                Abmelden
              </button>
            </div>
            {/* keyed by page: navigating away clears an error */}
            <ErrorBoundary key={pathname}>
              <Suspense fallback={<p className="text-gray-500">Lädt …</p>}>
                <Routes>
                  <Route path="/" element={<Navigate to="/heute" replace />} />
                  <Route path="/heute" element={<Heute />} />
                  <Route path="/woche" element={<Woche />} />
                  <Route path="/monat" element={<Monat />} />
                  <Route path="/statistik" element={<Statistik />} />
                  <Route path="/rueckblick" element={<Rueckblick />} />
                  <Route path="/einstellungen" element={<Einstellungen />} />
                  <Route path="/suche" element={<Suche />} />
                  <Route path="/kalender" element={<Kalender />} />
                  <Route path="/benachrichtigungen" element={<Benachrichtigungen />} />
                  <Route path="*" element={<Navigate to="/heute" replace />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </main>
        </div>
        </AchievementsProvider>
      ) : (
        <Login />
      )}
    </div>
  )
}
