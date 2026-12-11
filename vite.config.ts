import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { portalApi } from './portal-api.js'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), portalApi()],
})
