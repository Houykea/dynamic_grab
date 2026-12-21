import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { sharedApi } from './shared-api.js'
import { portalApi } from '../portal-api.js'

// The screens live in sibling folders of this one, using the packages installed at the repo root
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // the presenter's version: the partner portal shows its guided demo and sample-fill buttons
  mode: 'demo',
  // from the site root: its pages use paths like /partner/app/drivers
  base: '/',
  // pictures for the Grab & partners pages: the same public folder as the Grab website
  publicDir: fileURLToPath(new URL('../public', import.meta.url)),
  // portalApi: the partner portal's data (/api/db), the same server the Grab website uses
  plugins: [react(), sharedApi(), portalApi()],
  server: { port: 5190, fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
})
