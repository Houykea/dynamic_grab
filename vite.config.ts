import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { portalApi } from './portal-api.js'

// https://vite.dev/config/
export default defineConfig({
  // Dev tools button off while recording the demo video (scripts/record-demo.mjs sets DEMO_RECORD)
  devtools: process.env.DEMO_RECORD
    ? false
    : {
        // Remove this `apply` property to enable devtools for build as well
        apply: 'serve',
      },
  plugins: [react(), portalApi()],
})
