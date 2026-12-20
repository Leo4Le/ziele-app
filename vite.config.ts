import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/ziele-app/', // GitHub Pages serves the app under /<repo-name>/
  plugins: [react(), tailwindcss()],
})
