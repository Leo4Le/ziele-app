import { LucideProvider } from 'lucide-react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      {/* one stroke width for every icon, same as the navigation */}
      <LucideProvider strokeWidth={1.8}>
        <App />
      </LucideProvider>
    </HashRouter>
  </StrictMode>,
)
