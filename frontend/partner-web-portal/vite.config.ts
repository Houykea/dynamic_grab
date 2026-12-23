import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Served at /partner by backend/server. While you work on it (npm run dev), the data comes from the running backend.
const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:8090'

export default defineConfig({
  base: '/partner/',
  plugins: [react()],
  // The Grab staff screens are in ../partner-management, which has no packages of its own
  resolve: { dedupe: ['react', 'react-dom'] },
  // The server only takes changes from its own pages, so it must see this page's address
  server: { proxy: { '/api': { target: BACKEND, changeOrigin: false }, '/v1': BACKEND } },
})
