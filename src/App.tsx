import { Navigate, Route, Routes } from 'react-router'
import Nav from './components/Nav'
import Heute from './pages/Heute'
import Woche from './pages/Woche'
import Monat from './pages/Monat'
import Statistik from './pages/Statistik'
import Rueckblick from './pages/Rueckblick'

export default function App() {
  return (
    <div className="min-h-dvh bg-white text-gray-900 md:flex dark:bg-gray-950 dark:text-gray-100">
      <Nav />
      {/* pb-20 keeps content clear of the fixed bottom nav on phones */}
      <main className="mx-auto w-full max-w-3xl p-4 pb-20 md:pb-4">
        <Routes>
          <Route path="/" element={<Navigate to="/heute" replace />} />
          <Route path="/heute" element={<Heute />} />
          <Route path="/woche" element={<Woche />} />
          <Route path="/monat" element={<Monat />} />
          <Route path="/statistik" element={<Statistik />} />
          <Route path="/rueckblick" element={<Rueckblick />} />
          <Route path="*" element={<Navigate to="/heute" replace />} />
        </Routes>
      </main>
    </div>
  )
}
