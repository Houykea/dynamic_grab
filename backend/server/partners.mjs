// The partner portal's side of the partner API and its Postgres.
//
//   What a bank or EV maker does  → HTTP calls to the partner API, with that partner's own key
//   What Grab staff see           → every partner's applications, read the same way
//
// Keys stay on the server. Postgres has their hash for the API, and a sealed copy so the partner can read its own.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { Problem, q, transaction } from './db.mjs'

const API = `http://127.0.0.1:${process.env.API_PORT ?? 3000}`
const SECRET_FILE = process.env.SECRET_FILE ?? new URL('../.data/secret', import.meta.url).pathname

/** The licence number of a partner registered in the portal is "PORTAL-" and its portal id. */
const portalId = (licence) => licence.replace(/^PORTAL-/, '')
/** The calls a page may make, exactly the endpoints in backend/API.md. */
const CALLS = [
  ['GET', /^\/v1\/(me|loan-products|ev-models|webhooks)$/],
  ['GET', /^\/v1\/(applications|events|webhook-deliveries)(\?[\w=&]*)?$/],
  ['GET', /^\/v1\/applications\/[\w-]+(\/income-report)?$/],
  ['POST', /^\/v1\/(loan-products|ev-models|webhooks|sandbox\/reset)$/],
  ['PATCH', /^\/v1\/(loan-products|ev-models)\/[\w-]+$/],
  ['POST', /^\/v1\/applications\/[\w-]+\/(review|decision|progress|handover)$/],
  ['DELETE', /^\/v1\/webhooks\/[\w-]+$/],
]


/* ---------------- keys ---------------- */
export async function createKeyTable() {
  await q(`create table if not exists hosting.partner_keys (
    partner_id uuid not null references partners (id) on delete cascade,
    mode       text not null check (mode in ('test', 'live')),
    sealed     text not null,
    primary key (partner_id, mode)
  )`)
}
/** Kept outside the database, so a copy of the database alone opens no key. SECRET is for hosts that lose files on a restart. */
function secret() {
  if (process.env.SECRET) return createHash('sha256').update(process.env.SECRET).digest()
  if (!existsSync(SECRET_FILE)) {
    mkdirSync(dirname(SECRET_FILE), { recursive: true })
    writeFileSync(SECRET_FILE, randomBytes(32).toString('hex'), { mode: 0o600 })
  }
  return Buffer.from(readFileSync(SECRET_FILE, 'utf8').trim(), 'hex')
}
const SECRET = secret()
function seal(text) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', SECRET, iv)
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64')
}
function unseal(sealed) {
  const b = Buffer.from(sealed, 'base64')
  const d = createDecipheriv('aes-256-gcm', SECRET, b.subarray(0, 12))
  d.setAuthTag(b.subarray(12, 28))
  try {
    return d.update(b.subarray(28), undefined, 'utf8') + d.final('utf8')
  } catch {
    return null // sealed with another secret: a new key is made
  }
}
const sha = (s) => createHash('sha256').update(s).digest('hex')

/** This partner's key for one mode. Makes a new one when there is none, or when `fresh` (the old one stops working). */
async function keyFor(uuid, mode, fresh = false) {
  const [saved] = await q(`select sealed from hosting.partner_keys where partner_id = $1 and mode = $2`, [uuid, mode])
  const old = saved && unseal(saved.sealed)
  if (!fresh && old) {
    const [row] = await q(`select 1 from api_keys where key_hash = $1 and revoked_at is null`, [sha(old)])
    if (row) return old
  }
  const key = `evp_${mode}_` + randomBytes(32).toString('hex')
  await transaction(async (sql) => {
    await sql(`update api_keys set revoked_at = now() where partner_id = $1 and is_test = $2 and revoked_at is null`, [uuid, mode === 'test'])
    await sql(`insert into api_keys (partner_id, key_prefix, key_hash, is_test) values ($1, $2, $3, $4)`, [uuid, key.slice(0, 17), sha(key), mode === 'test'])
    await sql(`insert into hosting.partner_keys (partner_id, mode, sealed) values ($1, $2, $3) on conflict (partner_id, mode) do update set sealed = excluded.sealed`, [uuid, mode, seal(key)])
  })
  return key
}

async function api(partner, method, path, body) {
  // A live partner works on real applications. The sandbox always needs the test key.
  const mode = partner.live_enabled_at && !path.startsWith('/v1/sandbox/') ? 'live' : 'test'
  let r
  try {
    r = await fetch(API + path, {
      method,
      headers: { Authorization: 'Bearer ' + (await keyFor(partner.id, mode)), 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
  } catch (e) {
    if (e instanceof TypeError || e.name === 'TimeoutError') throw new Problem('The partner API is not answering. Try again in a moment.', { status: 503 })
    throw e
  }
  const answer = await r.json().catch(() => null)
  if (!r.ok) throw new Problem(answer?.error?.message ?? `The partner API answered ${r.status}.`, { code: answer?.error?.code, status: r.status })
  return answer
}

const partners = () => q(`select id, type, legal_name, licence_no, status, live_enabled_at from partners where licence_no like 'PORTAL-%' order by created_at`)
async function partnerOf(id) {
  const p = (await partners()).find((x) => portalId(x.licence_no) === id)
  if (!p) throw new Problem('This partner is not in the database yet.')
  return p
}

/* ---------------- reading applications, through the API, so its rules decide who sees what ---------------- */
const snaps = new Map() // portal id, or "" for Grab -> { stamp, applications }
async function applicationsFor(as, list) {
  // The API logs every call, so ask it again only when something changed
  const [{ stamp }] = await q(
    `select concat_ws('|', (select count(*) from applications), (select max(updated_at) from applications), (select max(id) from events),
       (select string_agg(id::text || status || coalesce(live_enabled_at::text, ''), ',' order by id) from partners)) as stamp`,
  )
  const saved = snaps.get(as)
  if (saved?.stamp === stamp) return saved.applications
  const apps = new Map()
  // For Grab, banks first: they see a loan's earnings, the EV maker doesn't
  const mine = list.filter((x) => x.status === 'approved' && (!as || portalId(x.licence_no) === as)).sort((a, b) => a.type.localeCompare(b.type))
  for (const p of mine) {
    for (let offset = 0, more = true; more; offset += 100) {
      const page = await api(p, 'GET', `/v1/applications?limit=100&offset=${offset}`)
      for (const a of page.data) if (!apps.has(a.id)) apps.set(a.id, a)
      more = page.has_more
    }
  }
  const ids = [...apps.keys()]
  const nameOf = Object.fromEntries(list.map((p) => [p.id, portalId(p.licence_no)]))
  const extra = await q(`select a.id, d.grab_driver_id from applications a join drivers d on d.id = a.driver_id where a.id = any($1)`, [ids])
  const steps = await q(
    `select row_id as id, new_data ->> 'status' as status, at from audit_log
      where table_name = 'applications' and row_id = any($1) and new_data ->> 'status' is distinct from old_data ->> 'status' order by at`,
    [ids],
  )
  const applications = [...apps.values()].map((a) => ({
    ...a,
    portal: {
      driverId: extra.find((e) => e.id === a.id).grab_driver_id,
      bankId: a.loan ? nameOf[a.loan.bank_id] : undefined,
      makerId: nameOf[a.ev_model.maker_id],
      steps: steps.filter((s) => s.id === a.id).map(({ status, at }) => ({ status, at })),
    },
  }))
  snaps.set(as, { stamp, applications })
  return applications
}

/** What the portal shows this account. `as`: the partner's portal id, or "" for Grab staff. */
export async function partnerView(as) {
  const list = await partners()
  const p = as && list.find((x) => portalId(x.licence_no) === as)
  const shown = as ? list.filter((x) => x === p) : list
  return {
    connected: true,
    partners: Object.fromEntries(shown.map((x) => [portalId(x.licence_no), { approved: x.status === 'approved', live: !!x.live_enabled_at }])),
    applications: await applicationsFor(as, list),
    // Only the signed-in partner gets to see its own keys
    ...(p?.status === 'approved' && { keys: { sandbox: await keyFor(p.id, 'test'), ...(p.live_enabled_at && { production: await keyFor(p.id, 'live') }) } }),
  }
}

/* ---------------- changing ---------------- */
/** One documented call to the partner API, made as this partner. */
export async function partnerCall(as, { method, path, body }) {
  if (!CALLS.some(([m, p]) => m === method && p.test(path))) throw new Problem('This call is not in the partner API.')
  return api(await partnerOf(as), method, path, body)
}
export const newTestKey = async (as) => void (await keyFor((await partnerOf(as)).id, 'test', true))

/** Brings Postgres to where Grab has each partner in the portal: registered, in the sandbox, or live. Safe to repeat. */
export async function savePartners(list) {
  const [staff] = await q(`select user_id from profiles where role = 'grab_staff' order by created_at limit 1`)
  for (const p of list.filter((x) => x.type !== 'admin')) {
    const status = p.status ?? 'live'
    await q(
      `insert into partners (type, legal_name, licence_no, contact_name, contact_phone, contact_email, status, approved_by, approved_at, live_enabled_at)
       values ($1, $2, $3, $4, $5, $6, $7::partner_status, $8, case when $7 = 'approved' then now() end, case when $9::boolean then now() end)
       on conflict (type, licence_no) do update set
         status = case when partners.status = 'pending' then excluded.status else partners.status end,
         approved_at = coalesce(partners.approved_at, excluded.approved_at),
         live_enabled_at = coalesce(partners.live_enabled_at, excluded.live_enabled_at)
       where partners.status = 'pending' and excluded.status <> 'pending' or partners.live_enabled_at is null and excluded.live_enabled_at is not null`,
      [p.type === 'bank' ? 'bank' : 'ev_maker', p.name, 'PORTAL-' + p.id, p.contact || 'Partner team', p.phone || '-', p.email, status === 'invited' ? 'pending' : 'approved', staff.user_id, status === 'live'],
    )
  }
}
