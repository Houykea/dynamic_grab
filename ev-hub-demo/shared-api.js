// The one thing the driver app and the web dashboards share: a small in-memory record,
// served by the dashboard server on this computer. A real backend replaces it later.
const empty = () => ({ discount: null, driver: null, repair: null })

// Only pages served from this computer may read or change it
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

export function sharedApi() {
  let shared = empty()
  return {
    name: 'grabev-shared',
    configureServer(server) {
      server.middlewares.use('/api/shared', (req, res) => {
        const { origin } = req.headers
        if (origin && !LOCAL.test(origin)) {
          res.statusCode = 403
          return res.end()
        }
        if (origin) res.setHeader('Access-Control-Allow-Origin', origin)
        const reply = () => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(shared))
        }
        if (req.method !== 'POST') return reply()
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 10000) req.destroy()
        })
        req.on('end', () => {
          try {
            const { reset, ...patch } = JSON.parse(body)
            if (reset) shared = empty()
            for (const key of Object.keys(shared)) if (key in patch) shared[key] = patch[key]
          } catch {
            res.statusCode = 400
          }
          reply()
        })
      })
    },
  }
}
