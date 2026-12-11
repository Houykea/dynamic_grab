// One process for the whole demo: the built web pages and the two data links, on the same ports as development.
//   5180  Grab website (src/)           + /api/db      shared with the phone app and the Grab & partners pages
//   5190  Web version (ev-hub-demo/)    + /api/shared  rental company dashboard and Grab & partners pages
//   8100  Phone app, web build (mobile/)
// Build first (see demo/build.sh), then: node demo/server.mjs
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sharedApi } from '../ev-hub-demo/shared-api.js'
import { portalApi } from '../portal-api.js'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
}

/** The API handlers are written as Vite plugins: collect their routes without Vite. */
function routesOf(plugin) {
  const routes = []
  plugin.configureServer({ middlewares: { use: (path, handler) => routes.push([path, handler]) } })
  return routes
}

/** Files from a built folder. Any unknown path gets index.html, so the apps' own routes work after a reload. */
function serveStatic(dir, req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const file = normalize(join(dir, path))
  const inside = file.startsWith(dir)
  const found = inside && existsSync(file) && statSync(file).isFile() ? file : join(dir, 'index.html')
  const type = TYPES[extname(found).toLowerCase()] ?? 'application/octet-stream'
  res.writeHead(200, {
    'Content-Type': type,
    // built files have a hash in their name; index.html must always be fresh
    'Cache-Control': found.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable',
  })
  createReadStream(found).pipe(res)
}

function site(port, folder, routes = []) {
  const dir = join(ROOT, folder)
  if (!existsSync(join(dir, 'index.html'))) {
    console.error(`Missing ${folder}/index.html. Build first: sh demo/build.sh`)
    process.exit(1)
  }
  createServer((req, res) => {
    const route = routes.find(([path]) => req.url === path || req.url.startsWith(path + '?') || req.url.startsWith(path + '/'))
    if (route) return route[1](req, res)
    serveStatic(dir, req, res)
  }).listen(port, '0.0.0.0', () => console.log(`  http://localhost:${port}  ${folder}`))
}

console.log('GrabEV demo')
site(5180, 'dist', routesOf(portalApi()))
site(5190, 'ev-hub-demo/dist', routesOf(sharedApi()))
site(8100, 'mobile/dist')
console.log('\n  Grab website     http://localhost:5180/partner')
console.log('  Web version      http://localhost:5190')
console.log('  Phone app (web)  http://localhost:8100')
