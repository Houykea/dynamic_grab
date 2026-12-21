import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Connects the partner portal to the partner API and its Postgres (start them with `npm run api`).
 *
 *   What a bank or maker does   → HTTP calls to the partner API, with that partner's own test key
 *   What Grab staff do          → Postgres directly: the API has no calls for registering partners or sending drivers
 *
 * The portal talks to /api/partner on this dev server, so API keys never sit in the page's code.
 * Demo only: it signs nobody in, so it answers only this computer, and only writes to a local database.
 */
const ROOT = dirname(fileURLToPath(import.meta.url))
const NEST = join(ROOT, 'partner-api', 'nest')
const KEYS = join(ROOT, 'node_modules', '.cache', 'grab-partner-keys.json')
const API = process.env.PARTNER_API_URL ?? 'http://127.0.0.1:3000'
const DB_URL = process.env.PARTNER_DB_URL ?? 'postgres://postgres:postgres@localhost:5434/evp'
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

/** The portal's model ids and the ones demo-seed.mjs gives them in Postgres. */
const MODEL = Object.fromEntries(['m-dolphin', 'm-atto3', 'm-tuk', 'm-moto'].map((id, i) => [id, `52000000-0000-0000-0000-00000000000${i + 1}`]))
const PORTAL_MODEL = Object.fromEntries(Object.entries(MODEL).map(([a, b]) => [b, a]))
/** demo-seed.mjs writes "DEMO-p-aba" as the licence number; partners registered in the portal get "PORTAL-…". */
const portalId = (licence) => licence.replace(/^(DEMO|PORTAL)-/, '')
const FROM_PORTAL = "(licence_no like 'DEMO-%' or licence_no like 'PORTAL-%')"
/** The calls a page may make, exactly the endpoints in partner-api/API.md. */
const CALLS = [
  ['GET', /^\/v1\/(me|loan-products|ev-models|webhooks)$/],
  ['GET', /^\/v1\/(applications|events|webhook-deliveries)(\?[\w=&]*)?$/],
  ['GET', /^\/v1\/applications\/[\w-]+(\/income-report)?$/],
  ['POST', /^\/v1\/(loan-products|ev-models|webhooks|sandbox\/reset)$/],
  ['PATCH', /^\/v1\/(loan-products|ev-models)\/[\w-]+$/],
  ['POST', /^\/v1\/applications\/[\w-]+\/(review|decision|progress|handover)$/],
  ['DELETE', /^\/v1\/webhooks\/[\w-]+$/],
]

class Problem extends Error {
  constructor(message, code, status) {
    super(message)
    this.code = code // the API's own error code and HTTP status, when it answered
    this.status = status
  }
}

let pool = null
function db() {
  if (pool) return pool
  if (!existsSync(join(NEST, 'node_modules', 'pg'))) throw new Problem('The partner API is not installed.')
  if (!LOCAL_HOST.test(new URL(DB_URL).hostname)) throw new Problem('The portal only writes to a database on this computer.')
  const pg = createRequire(join(NEST, 'package.json'))('pg')
  pool = new pg.Pool({ connectionString: DB_URL, max: 4, connectionTimeoutMillis: 1500 })
  pool.on('error', () => {}) // the database was stopped: the next query says so
  return pool
}
const q = async (text, values) => (await db().query(text, values)).rows
async function transaction(work) {
  const c = await db().connect()
  try {
    await c.query('begin')
    const out = await work(async (text, values) => (await c.query(text, values)).rows)
    await c.query('commit')
    return out
  } catch (e) {
    await c.query('rollback').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}

/* ---------------- keys: Postgres has only the hash, so this server remembers its own ---------------- */
const readKeys = () => {
  try {
    return JSON.parse(readFileSync(KEYS, 'utf8'))
  } catch {
    return {}
  }
}
const sha = (s) => createHash('sha256').update(s).digest('hex')
const staffId = async (sql = q) => (await sql(`select user_id from profiles where role = 'grab_staff' order by created_at limit 1`))[0].user_id

/** This partner's key for one mode. Makes a new one when there is none, or when `fresh` (the old one stops working). */
async function keyFor(uuid, mode, fresh = false) {
  const keys = readKeys()
  const id = uuid + ':' + mode
  if (!fresh && keys[id]) {
    const [row] = await q(`select 1 from api_keys where key_hash = $1 and revoked_at is null`, [sha(keys[id])])
    if (row) return keys[id]
  }
  const key = `evp_${mode}_` + randomBytes(32).toString('hex')
  await transaction(async (sql) => {
    const staff = await staffId(sql)
    // Only keys made here (created_by): the test keys of demo-seed.mjs keep working
    await sql(`update api_keys set revoked_at = now() where partner_id = $1 and is_test = $2 and created_by = $3 and revoked_at is null`, [uuid, mode === 'test', staff])
    await sql(`insert into api_keys (partner_id, key_prefix, key_hash, is_test, created_by) values ($1, $2, $3, $4, $5)`, [uuid, key.slice(0, 17), sha(key), mode === 'test', staff])
  })
  mkdirSync(dirname(KEYS), { recursive: true })
  writeFileSync(KEYS, JSON.stringify({ ...readKeys(), [id]: key }))
  return key
}

async function api(uuid, method, path, body) {
  let r
  try {
    r = await fetch(API + path, {
      method,
      headers: { Authorization: 'Bearer ' + (await keyFor(uuid, 'test')), 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
  } catch (e) {
    if (e instanceof TypeError || e.name === 'TimeoutError') throw new Problem('The partner API is not answering. Start it with: npm run api')
    throw e
  }
  const answer = await r.json().catch(() => null)
  if (!r.ok) throw new Problem(answer?.error?.message ?? `The partner API answered ${r.status}.`, answer?.error?.code, r.status)
  return answer
}

const partners = () => q(`select id, type, legal_name, licence_no, status, live_enabled_at from partners where ${FROM_PORTAL} order by created_at`)
async function partnerOf(id) {
  const p = (await partners()).find((x) => portalId(x.licence_no) === id)
  if (!p) throw new Problem('This partner is not in the database yet.')
  return p
}

/* ---------------- reading: every partner's applications, through the API ---------------- */
let snap = null
let stamp = ''
async function snapshot() {
  // The API logs every call, so ask it again only when something changed
  const [now] = await q(
    `select concat_ws('|', (select count(*) from applications), (select max(updated_at) from applications), (select max(id) from events),
       (select string_agg(id::text || status || coalesce(live_enabled_at::text, ''), ',' order by id) from partners)) as s`,
  )
  if (snap && now.s === stamp) {
    // Nothing new to read, but still notice when the API has stopped (its docs page isn't logged)
    await fetch(API + '/v1/docs', { method: 'HEAD' }).catch(() => {
      throw new Problem('The partner API is not running. Start it with: npm run api')
    })
    return snap
  }
  const list = await partners()
  const apps = new Map()
  // Banks first: they see a loan's earnings, the maker doesn't
  for (const p of list.filter((x) => x.status === 'approved').sort((a, b) => a.type.localeCompare(b.type))) {
    for (let offset = 0, more = true; more; offset += 100) {
      const page = await api(p.id, 'GET', `/v1/applications?limit=100&offset=${offset}`)
      for (const a of page.data) if (!apps.has(a.id)) apps.set(a.id, a)
      more = page.has_more
    }
  }
  const ids = [...apps.keys()]
  const nameOf = Object.fromEntries(list.map((p) => [p.id, portalId(p.licence_no)]))
  const extra = await q(`select a.id, d.grab_driver_id, a.created_by is not null as by_grab from applications a join drivers d on d.id = a.driver_id where a.id = any($1)`, [ids])
  // History: the events partners got, plus each step taken through the API
  const steps = await q(
    `select application_id as id, replace(type, 'application.', '') as status, created_at as at from events where application_id = any($1)
     union all
     select row_id, new_data ->> 'status', at from audit_log
      where table_name = 'applications' and via = 'api' and row_id = any($1) and new_data ->> 'status' is distinct from old_data ->> 'status'
     order by at`,
    [ids],
  )
  snap = {
    connected: true,
    partners: Object.fromEntries(list.map((p) => [portalId(p.licence_no), { approved: p.status === 'approved', live: !!p.live_enabled_at }])),
    applications: [...apps.values()].map((a) => {
      const x = extra.find((e) => e.id === a.id)
      return {
        ...a,
        portal: {
          driverId: x.grab_driver_id,
          byGrab: x.by_grab,
          bankId: a.loan ? nameOf[a.loan.bank_id] : undefined,
          makerId: nameOf[a.ev_model.maker_id],
          modelId: PORTAL_MODEL[a.ev_model.id],
          steps: steps.filter((s) => s.id === a.id).map(({ status, at }) => ({ status, at })),
        },
      }
    }),
  }
  stamp = now.s
  return snap
}

/* ---------------- writing ---------------- */
const today = (plus = 0) => {
  const d = new Date(Date.now() + plus * 864e5)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

const ACTIONS = {
  /** One call to the partner API, made as this partner with its own test key. */
  async call({ as, method, path, body }) {
    if (!CALLS.some(([m, p]) => m === method && p.test(path))) throw new Problem('This call is not in the partner API.')
    return api((await partnerOf(as)).id, method, path, body)
  },
  /** Grab registers a partner, lets it in the sandbox, or turns on live access. Safe to repeat. */
  async partner({ id, name, type, contact, email, phone, approved, live }) {
    await transaction(async (sql) => {
      const staff = await staffId(sql)
      const [p] = await sql(
        `insert into partners (type, legal_name, licence_no, contact_name, contact_phone, contact_email, status, approved_by, approved_at, live_enabled_at)
         values ($1, $2, $3, $4, $5, $6, $7::partner_status, $8, case when $7 = 'approved' then now() end, case when $9::boolean then now() end)
         on conflict (type, licence_no) do update set
           status = case when partners.status = 'pending' then excluded.status else partners.status end,
           approved_at = coalesce(partners.approved_at, excluded.approved_at),
           live_enabled_at = coalesce(partners.live_enabled_at, excluded.live_enabled_at)
         returning id`,
        [type === 'bank' ? 'bank' : 'ev_maker', name, 'PORTAL-' + id, contact || 'Partner team', phone || '-', email, approved ? 'approved' : 'pending', staff, !!live],
      )
      if (type === 'bank' && approved)
        await sql(
          `insert into loan_products (bank_id, name, rate_min_pct, rate_max_pct, term_months, max_amount_usd, min_months_on_grab)
           select $1, $2, 5, 10, '{24,36,48,60}', 40000, 6 where not exists (select 1 from loan_products where bank_id = $1)`,
          [p.id, name + ' EV loan'],
        )
    })
  },
  /** Grab sends a driver to a bank, or to the maker for a rental. The driver's consent is saved with it. */
  async send({ driver: d, bankId, amount, term, daily }) {
    const model = MODEL[d.modelId] ?? d.modelId // a model added through the API has only its API id
    const bank = bankId && (await partnerOf(bankId))
    await transaction(async (sql) => {
      const staff = await staffId(sql)
      const [m] = await sql(`select vehicle_type, rent_per_day_usd from ev_models where id = $1`, [model])
      if (!m) throw new Problem('This EV model is not in the database.')
      const [driver] = await sql(
        `insert into drivers (grab_driver_id, full_name, phone, vehicle_type, province, created_by, is_test)
         values ($1, $2, $3, $4, $5, $6, true) on conflict (grab_driver_id) do update set updated_at = now() returning id`,
        [d.id, d.name, d.phone, m.vehicle_type, d.area + ', Phnom Penh', staff],
      )
      const [busy] = await sql(`select 1 from applications where driver_id = $1 and status not in ('rejected', 'cancelled', 'handed_over')`, [driver.id])
      if (busy) throw new Problem(`${d.name} already has an application in progress.`)
      const [report] = await sql(
        `insert into income_reports (driver_id, months_on_grab, trips_per_month, avg_monthly_earnings_usd, rating) values ($1, $2, $3, $4, $5) returning id`,
        [driver.id, Math.round(d.tenure * 12), d.trips30, d.avgDaily * 30, Math.round(d.rating * 10) / 10],
      )
      const [product] = bank ? await sql(`select id from loan_products where bank_id = $1 and is_active order by created_at limit 1`, [bank.id]) : []
      if (bank && !product) throw new Problem('This bank has no loan product yet.')
      const [app] = await sql(
        `insert into applications (driver_id, plan, loan_product_id, ev_model_id, income_report_id, loan_amount_usd, term_months, daily_payment_usd, rent_per_day_usd, rent_days, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
        [driver.id, bank ? 'loan' : 'rent', product?.id ?? null, model, report.id, bank ? amount : null, bank ? term : null, bank ? daily : null, bank ? null : m.rent_per_day_usd, bank ? null : 365, staff],
      )
      await sql(`insert into consents (application_id, consent_text, given_via) values ($1, 'I agree to share my Grab income report with the partner I picked.', 'driver_app')`, [app.id])
      await sql(`update applications set status = $2::application_status where id = $1`, [app.id, bank ? 'sent_to_bank' : 'sent_to_maker'])
    })
  },
  async rotate({ as }) {
    await keyFor((await partnerOf(as)).id, 'test', true)
  },
  /** Back to the 26 demo applications. Only sandbox rows and partners registered in the portal go. */
  async reset() {
    await transaction(async (sql) => {
      await sql(`delete from applications a using loan_products l, partners p where a.is_test and l.id = a.loan_product_id and p.id = l.bank_id and p.licence_no like 'PORTAL-%'`)
      await sql(`delete from partners where licence_no like 'PORTAL-%'`)
    })
    await new Promise((ok, no) => {
      let err = ''
      const seed = spawn(process.execPath, [join(NEST, 'scripts', 'demo-seed.mjs')], { env: { ...process.env, DATABASE_URL: DB_URL }, stdio: ['ignore', 'ignore', 'pipe'] })
      seed.stderr.on('data', (x) => (err += x))
      seed.on('error', no)
      seed.on('close', (code) => (code ? no(new Problem('Demo data: ' + err.trim())) : ok()))
    })
  },
}

/* ---------------- /api/partner ---------------- */
let queue = Promise.resolve() // one at a time, so two open tabs can't do the same thing twice
const inTurn = (work) => {
  const p = queue.then(work)
  queue = p.catch(() => {})
  return p
}

export function partnerLink(req, res) {
  const { origin } = req.headers
  const reply = (status, body) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(body))
  }
  const here = /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress ?? '')
  // A change must come from one of our own pages
  if (!here || (origin && !LOCAL_ORIGIN.test(origin)) || (req.method === 'POST' && !origin)) return reply(403, { error: 'Only pages on this computer.' })

  const answer = async (as) => {
    const s = await snapshot()
    const p = as && s.partners[as]
    if (!p?.approved) return s
    // Only the signed-in partner gets to see its own keys
    const { id } = await partnerOf(as)
    return { ...s, keys: { sandbox: await keyFor(id, 'test'), ...(p.live ? { production: await keyFor(id, 'live') } : {}) } }
  }
  const failed = (e, status) => reply(status, { connected: false, code: e.code, status: e.status, error: e instanceof Problem ? e.message : e.code === 'ECONNREFUSED' ? 'Postgres is not running. Start it with: npm run api' : `Database: ${e.message}` })

  if (req.method !== 'POST') {
    const as = new URL(req.url, 'http://x').searchParams.get('as')
    return inTurn(() => answer(as)).then((s) => reply(200, s), (e) => failed(e, 200))
  }
  let body = ''
  req.on('data', (chunk) => {
    body += chunk
    if (body.length > 100_000) req.destroy()
  })
  req.on('end', () => {
    let msg
    try {
      msg = JSON.parse(body)
    } catch {
      return reply(400, { error: 'Not JSON.' })
    }
    if (!Object.hasOwn(ACTIONS, msg?.action)) return reply(400, { error: 'Unknown action.' })
    inTurn(async () => {
      const result = await ACTIONS[msg.action](msg)
      // Reading changes nothing, so the rest of the portal's data is not needed again
      if (msg.action === 'call' && msg.method === 'GET') return { result }
      return { ...(await answer(msg.as)), result }
    }).then((s) => reply(200, s), (e) => failed(e, 422))
  })
}
