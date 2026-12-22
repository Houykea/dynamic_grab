import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Served at /partner by backend/server. While you work on it (npm run dev), the data comes from the running backend.
const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:8090'

export default defineConfig({
  base: '/partner/',
  plugins: [react()],
  server: { proxy: { '/api': BACKEND, '/v1': BACKEND } },
})
