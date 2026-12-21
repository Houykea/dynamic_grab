import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { partnerLink } from './partner-link.js'

/**
 * The Grab website's data, shared with the phone app (mobile/) through this dev server.
 * The website sends its whole copy; the phone app only adds or changes its own driver and charging sessions.
 * Kept in one file, so `npm run dev` (website) and `npm run hub` (demo) show the same data at the same time.
 * Demo only: a real backend replaces it later.
 */
const FILE = join(dirname(fileURLToPath(import.meta.url)), 'node_modules', '.cache', 'grab-portal-db.json')

export function portalApi() {
  let db = null
  let rev = 0
  let seen = 0 // the file's mtime when this server last read it
  /** Pick up what the other server wrote. */
  const read = () => {
    try {
      if (!existsSync(FILE)) return
      const m = statSync(FILE).mtimeMs
      if (m === seen) return
      ;({ rev, db } = JSON.parse(readFileSync(FILE, 'utf8')))
      seen = m
    } catch {
      /* half-written or unreadable: keep what this server has */
    }
  }
  const write = () => {
    try {
      mkdirSync(dirname(FILE), { recursive: true })
      writeFileSync(FILE, JSON.stringify({ rev, db }))
      seen = statSync(FILE).mtimeMs
    } catch {
      /* the data still lives in this server's memory */
    }
  }
  // Only pages served from this computer may read or change it. The phone app sends no origin.
  const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
  return {
    name: 'grab-portal-api',
    configureServer(server) {
      // The partner API and its Postgres, when they run (npm run api)
      server.middlewares.use('/api/partner', partnerLink)
      server.middlewares.use('/api/db', (req, res) => {
        const { origin } = req.headers
        if (origin && !LOCAL.test(origin)) {
          res.statusCode = 403
          return res.end()
        }
        if (origin) res.setHeader('Access-Control-Allow-Origin', origin)
        const reply = (status, body) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }
        read()
        if (req.method !== 'POST') return reply(200, { rev, db })
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 20_000_000) req.destroy() // uploaded banners make the data large
        })
        req.on('end', () => {
          let msg
          read()
          try {
            msg = JSON.parse(body)
          } catch {
            return reply(400, null)
          }
          // The website: its whole copy, only if nobody changed it since it last read it
          if (msg.db) {
            if (db && msg.baseRev !== rev) return reply(409, { rev, db })
            db = msg.db
            rev++
            write()
            return reply(200, { rev })
          }
          // The phone app: add or replace its own driver, or add a charging session
          if (!db) return reply(503, null)
          const list = msg.driver ? db.drivers : msg.session ? db.sessions : null
          const row = msg.driver ?? msg.session
          if (!list || !row?.id) return reply(400, null)
          const i = list.findIndex((x) => x.id === row.id)
          if (i >= 0) list[i] = row
          else if (msg.driver) list.unshift(row)
          else list.push(row)
          rev++
          write()
          return reply(200, { rev, db })
        })
      })
    },
  }
}

