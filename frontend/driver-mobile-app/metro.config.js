const { request } = require('node:http')
const { getDefaultConfig } = require('expo/metro-config')
const { withNativeWind } = require('nativewind/metro')

// In the browser the app asks its own address for data. While you work on it (npm start), that goes on to the running
// backend, the same way the partner portal does it. On a phone, EXPO_PUBLIC_SITE_URL is used instead.
const BACKEND = new URL(process.env.BACKEND_URL ?? 'http://localhost:8090')

function toBackend(req, res, next) {
  // The EV agent with a real AI, while the app runs on made-up data
  if (req.url === '/dev/agent') return import('./dev/agent.mjs').then((agent) => agent.serve(req, res), next)
  if (!req.url.startsWith('/api/')) return next()
  // The server only takes changes from its own pages, so it must see this page's address: the headers stay as they are
  const onward = request({ host: BACKEND.hostname, port: BACKEND.port || 80, method: req.method, path: req.url, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers)
    r.pipe(res)
  })
  onward.on('error', () => {
    if (!res.headersSent) res.writeHead(502)
    res.end()
  })
  req.pipe(onward)
}

const config = getDefaultConfig(__dirname)
const { enhanceMiddleware } = config.server
config.server.enhanceMiddleware = (middleware, server) => {
  const expo = enhanceMiddleware ? enhanceMiddleware(middleware, server) : middleware
  return (req, res, next) => toBackend(req, res, () => expo(req, res, next))
}

module.exports = withNativeWind(config, { input: './global.css', inlineRem: 16 })
