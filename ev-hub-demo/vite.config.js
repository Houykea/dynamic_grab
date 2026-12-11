import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { sharedApi } from './shared-api.js'

// The screens live in sibling folders of this one, using the packages installed at the repo root
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // from the site root: its pages use paths like /partner/app/drivers
  base: '/',
  // pictures for the Grab & partners pages: the poster versions of the app banners
  publicDir: fileURLToPath(new URL('../grab-partner/public', import.meta.url)),
  plugins: [react(), sharedApi()],
  server: { port: 5190, fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
})
