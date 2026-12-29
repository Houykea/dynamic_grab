// Everything at one address:
//
//   /            the driver app (frontend/driver-mobile-app, web build)
//   /partner     the partner portal for Grab staff, banks and EV makers (frontend/partner-web-portal, with the Grab staff screens in frontend/partner-management)
//   /v1/...      the partner API (backend/api), which banks and EV makers call with their key. Docs at /v1/docs
//   /api/...     what the app and the portal use. Every call needs a sign-in; each account sees only its own data
//
// All data is in Postgres. Settings are in backend/README.md.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const PORT = Number(process.env.PORT ?? 8080)
const API_PORT = Number((process.env.API_PORT ??= '3000'))
if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL to a Postgres database.')
  process.exit(1)
}
process.env.PUBLIC_URL ??= process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${PORT}`

const { prepareDatabase, withCertificate } = await import('../database/prepare.mjs')
try {
  process.env.DATABASE_URL = withCertificate(process.env.DATABASE_URL)
} catch {
  console.error('DATABASE_URL is not a correct link. If the password has signs like @ or #, use one with only letters and numbers.')
  process.exit(1)
}
await prepareDatabase(process.env.DATABASE_URL)
const { Problem, q } = await import('./db.mjs')
const accounts = await import('./accounts.mjs')
const { createKeyTable, newTestKey, partnerCall, partnerView, savePartners } = await import('./partners.mjs')
const portal = await import('./portal.mjs')
const drivers = await import('./drivers.mjs')
const payments = await import('./payments.mjs')
const files = await import('./offer-files.mjs')
const papers = await import('./papers.mjs')
const activity = await import('./activity.mjs')
const records = await import('./records.mjs')
const onboarding = await import('./onboarding.mjs')
const seed = await import('./seed.mjs')
const { createAgent } = await import('./agent.mjs')
const { chooseAI } = await import('./ai.mjs')
const agent = createAgent({ ai: chooseAI(), load: drivers.driverView })

/* ---------------- first start ---------------- */
await accounts.createAccountTables()
await onboarding.createOnboardingTables()
await records.createRecordTable()
await createKeyTable()
await files.createFileTable()
await papers.createPaperTable()
await activity.createActivityTable()
await seed.ensureStaff()
await portal.createPortalTable(seed.firstPortal())
await q(readFileSync(new URL('../database/ev_pathway_lock.sql', import.meta.url), 'utf8')) // our own tables are closed too
await savePartners((await portal.readPortal()).db.partners)
if (!(await accounts.anyGrabAccount())) {
  const { GRAB_ADMIN_EMAIL: login, GRAB_ADMIN_PASSWORD: password } = process.env
  if (!login || !password) {
    console.error('First start: set GRAB_ADMIN_EMAIL and GRAB_ADMIN_PASSWORD for the first Grab staff account.')
    process.exit(1)
  }
  await accounts.createAccount({ role: 'grab', login: accounts.emailOf(login), name: 'Grab admin', password })
  console.log('Created the first Grab staff account: ' + login)
}

/* ---------------- /api ---------------- */
const partnersNow = async () => (await portal.readPortal()).db.partners
/** What the apps keep about the signed-in person. */
const session = (a) => ({ role: a.role, name: a.name, login: a.login, partnerId: a.role === 'grab' ? 'p-grab' : a.partner_id })
const viewOf = (me) => partnerView(me.role === 'grab' ? '' : me.partner_id)
const people = async () => {
  await records.approveDrivers() // for drivers who have not opened the app since they signed up
  return { accounts: await accounts.listAccounts(), drivers: await accounts.listDrivers() }
}

async function signOut({ req, res }) {
  await accounts.closeSession(req, res)
  return {}
}
async function newPassword({ me, body, req }) {
  await accounts.changePassword(me.id, body, accounts.refreshTokenOf(req))
  return {}
}

/** Route -> [who may call it, what it does, the biggest file it takes instead of JSON]. Nobody listed = no sign-in needed. */
const ROUTES = {
  // signing in
  'GET /api/me': [[], async ({ me }) => ({ me: me && session(me) })],
  'POST /api/driver/signup': [[], async ({ body, res }) => {
    const a = await accounts.signUpDriver(body)
    await accounts.openSession(a, res)
    return { me: session(a) }
  }],
  'POST /api/driver/register/start': [[], ({ body }) => onboarding.startRegistration(body)],
  'POST /api/driver/register/finish': [[], async ({ body, res }) => {
    const a = await onboarding.finishRegistration(body)
    await accounts.openSession(a, res)
    return { me: session(a) }
  }],
  'POST /api/driver/login/start': [[], ({ body }) => onboarding.startLogin(body)],
  'POST /api/driver/login/code': [[], async ({ body, res }) => {
    const a = await onboarding.finishLogin(body)
    await accounts.openSession(a, res)
    return { me: session(a) }
  }],
  'POST /api/driver/login': [[], async ({ body, res }) => {
    const a = await accounts.signIn(body, ['driver'])
    await accounts.openSession(a, res)
    return { me: session(a) }
  }],
  'POST /api/login': [[], async ({ body, res }) => {
    const a = await accounts.signIn(body, ['partner', 'grab'])
    await accounts.openSession(a, res)
    return { me: session(a) }
  }],
  'POST /api/logout': [[], signOut],
  'POST /api/driver/logout': [[], signOut],
  'POST /api/password': [['partner', 'grab'], newPassword],
  'POST /api/driver/password': [['driver'], newPassword],
  'GET /api/invite': [[], ({ query }) => portal.readInvite(query.get('token'))],
  'POST /api/invite': [[], async ({ body, res }) => {
    const a = await portal.acceptInvite(body.token, (p) =>
      accounts.createAccount({ role: 'partner', login: accounts.emailOf(p.email), name: accounts.text(body.name, 'your name'), password: body.password, partnerId: p.id }),
    )
    await accounts.openSession(a, res)
    return { me: session(a) }
  }],

  // the driver app
  'GET /api/driver': [['driver'], ({ me }) => drivers.driverView(me)],
  'POST /api/driver/apply': [['driver'], ({ me, body }) => drivers.apply(me, body)],
  'POST /api/driver/cancel': [['driver'], ({ me, body }) => drivers.cancel(me, body)],
  'GET /api/driver/agent': [['driver'], ({ me }) => agent.read(me)],
  'POST /api/driver/agent': [['driver'], ({ me, body }) => agent.ask(me, body)],
  'POST /api/driver/agent/clear': [['driver'], ({ me }) => agent.clear(me)],

  'GET /api/driver/activity': [['driver'], ({ me }) => activity.readActivity(me)],
  'POST /api/driver/activity': [['driver'], ({ me, body }) => activity.saveActivity(me, body)],
  'POST /api/driver/paper': [['driver'], ({ me, body, query }) => papers.addPaper(me, query.get('request'), query.get('slot'), body), papers.BIGGEST_PHOTO],

  // the portal
  'GET /api/portal': [['partner', 'grab'], async ({ me }) => {
    const { rev, db } = await portal.readPortal()
    return { rev, db: portal.visible(db, me) }
  }],
  'POST /api/portal': [['partner', 'grab'], async ({ me, body, res }) => {
    const { late, ...now } = await portal.writePortal(me, body)
    if (late) res.statusCode = 409
    return now
  }],
  'GET /api/partner': [['partner', 'grab'], ({ me }) => viewOf(me)],
  'POST /api/partner/call': [['partner', 'grab'], async ({ me, body }) => {
    // Grab may look at what a partner offers, never act for it
    if (me.role === 'grab' && body.method !== 'GET') throw new Problem('Only the partner can do this.', { status: 403 })
    const result = await partnerCall(me.role === 'grab' ? body.as : me.partner_id, body)
    return body.method === 'GET' ? { result } : { ...(await viewOf(me)), result }
  }],
  'POST /api/partner/key': [['partner'], async ({ me }) => {
    await newTestKey(me.partner_id)
    return viewOf(me)
  }],

  'POST /api/partner/payment': [['partner'], async ({ me, body }) => {
    await payments.addPayment(me, body)
    return viewOf(me)
  }],
  'POST /api/partner/payment/remove': [['partner'], async ({ me, body }) => {
    await payments.removePayment(me, body)
    return viewOf(me)
  }],

  // images and PDFs on a partner's offers
  'GET /api/offer/files': [['partner', 'grab'], async ({ me }) => ({ files: await files.listFiles(me) })],
  'GET /api/offer/file': [['partner', 'grab'], ({ me, query, res }) => files.openFile(me, query.get('id'), res)],
  'POST /api/offer/files': [['partner'], ({ me, body, query, req }) => files.addFile(me, query.get('offer'), req.headers['x-file-name'], body), files.BIGGEST],
  'POST /api/offer/files/remove': [['partner'], async ({ me, body }) => {
    await files.removeFile(me, body.id)
    return {}
  }],

  // the driver's photos, for the bank of the loan
  'GET /api/papers': [['partner'], async ({ me, query }) => ({ papers: await papers.listPapers(me, query.get('application')) })],
  'GET /api/paper': [['partner'], ({ me, query, res }) => papers.openPaper(me, query.get('id'), res)],

  // Grab staff only: people
  'GET /api/people': [['grab'], people],
  'POST /api/people/add': [['grab'], async ({ body }) => ({ made: await accounts.addAccount(body, await partnersNow()), ...(await people()) })],
  'POST /api/people/reset': [['grab'], async ({ body }) => ({ made: await accounts.resetPassword(body), ...(await people()) })],
  'POST /api/people/switch': [['grab'], async ({ me, body }) => {
    await accounts.switchAccount(body, me)
    return people()
  }],
}

const readBytes = (req, most) =>
  new Promise((ok, no) => {
    const parts = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > most) {
        no(new Problem('Too much data.', { status: 413 }))
        req.destroy()
      } else parts.push(chunk)
    })
    req.on('end', () => ok(Buffer.concat(parts)))
    req.on('error', no)
  })
async function readBody(req) {
  const bytes = await readBytes(req, 1_000_000)
  try {
    const body = JSON.parse(bytes.toString() || '{}')
    if (typeof body !== 'object' || !body) throw 0
    return body
  } catch {
    throw new Problem('Not JSON.', { status: 400 })
  }
}

/** A change sent by another website's page is refused. The phone app itself sends no origin. */
function fromOurPage(req) {
  const { origin, host } = req.headers
  if (!origin) return true
  try {
    return new URL(origin).host === host || origin === new URL(process.env.PUBLIC_URL).origin
  } catch {
    return false
  }
}

/** The company an account works for, to show to people. */
const companyOf = async (me) => (me.role === 'grab' ? 'Grab staff' : (await partnersNow()).find((p) => p.id === me.partner_id)?.name ?? me.name)

/**
 * All tabs of a browser share one sign-in. The portal says which account each page was opened with (x-account),
 * so a page left open from another account can not read or change anything as the new one.
 */
async function sameAccount(req, me) {
  const page = req.headers['x-account']
  if (page && page !== encodeURIComponent(me.login)) throw new Problem(`You're now signed in as ${await companyOf(me)} in another tab.`, { status: 409, code: 'other_account' })
}

async function apiRoute(path, req, res) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  try {
    const route = ROUTES[`${req.method} ${path}`]
    if (!route) throw new Problem('Not found.', { status: 404 })
    if (req.method !== 'GET' && !fromOurPage(req)) throw new Problem('Open the page again and retry.', { status: 403 })
    const [roles, work, biggest] = route
    const me = await accounts.whoIs(req, res)
    if (roles.length && !me) throw new Problem('Sign in first.', { status: 401, code: 'signed_out' })
    if (roles.length && !roles.includes(me.role)) throw new Problem('Your account cannot do this.', { status: 403 })
    if (roles.length) await sameAccount(req, me)
    const body = req.method !== 'POST' ? null : biggest ? await readBytes(req, biggest) : await readBody(req)
    const answer = await work({ me, body, req, res, query: new URL(req.url, 'http://x').searchParams })
    res.end(Buffer.isBuffer(answer) ? answer : JSON.stringify(answer))
  } catch (e) {
    const known = e instanceof Problem
    if (!known) console.error(`${req.method} ${path}:`, e)
    res.statusCode = known ? e.status : 500
    res.end(JSON.stringify({ error: known ? e.message : 'Something went wrong. Try again.', code: e.code, status: known ? e.status : 500 }))
  }
}

/* ---------------- the built pages ---------------- */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webp': 'image/webp',
}
const PORTAL = join(ROOT, 'frontend', 'partner-web-portal', 'dist')
const APP = join(ROOT, 'frontend', 'driver-mobile-app', 'dist')

/** A built file. A page address without a file gets index.html, so the apps' own routes work after a reload. */
function serveFile(dir, path, req, res) {
  const file = join(dir, path)
  const found = file.startsWith(dir + sep) && existsSync(file) && statSync(file).isFile()
  // A missing picture or script is a 404, not a page
  if (!found && extname(path)) return res.writeHead(404).end()
  const send = found ? file : join(dir, 'index.html')
  // Only names with a hash in them may be kept for good
  const hashed = /[-.][\w-]{8,}\.\w+$/.test(send) && /\/(assets|_expo)\//.test(send.replaceAll(sep, '/'))
  res.writeHead(200, {
    'Content-Type': TYPES[extname(send).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  if (req.method === 'HEAD') return res.end()
  createReadStream(send).pipe(res)
}

/** The partner API runs in this process on its own port, which is not open to the outside. */
function toPartnerApi(req, res) {
  const onward = request({ host: '127.0.0.1', port: API_PORT, method: req.method, path: req.url, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers)
    r.pipe(res)
  })
  onward.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' })
    res.end('{"error":{"code":"unavailable","message":"The partner API is starting. Try again in a moment."}}')
  })
  req.pipe(onward)
}

const under = (path, base) => path === base || path.startsWith(base + '/')
const server = createServer((req, res) => {
  let path
  try {
    path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  } catch {
    return res.writeHead(400).end()
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (path === '/healthz') return q('select 1').then(() => res.end('ok'), () => res.writeHead(503).end())
  if (under(path, '/v1')) return toPartnerApi(req, res)
  if (under(path, '/api')) return apiRoute(path, req, res)
  if (path === '/partner') return serveFile(PORTAL, 'index.html', req, res)
  if (under(path, '/partner')) return serveFile(PORTAL, path.slice(9), req, res)
  serveFile(APP, path.slice(1), req, res)
})

const { createApp } = await import('../api/dist/main.js')
const api = await createApp()
await api.listen(API_PORT, '127.0.0.1')
server.listen(PORT, () => console.log(`GrabEV is running at ${process.env.PUBLIC_URL}`))

for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 3000).unref()
  })
