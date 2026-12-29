// Adds two banks and two EV makers with their offers, so drivers have something to choose.
// Run once: node add-partners.mjs --ask      asks for the Grab admin email and password
//           node add-partners.mjs            uses the admin in .env
// The names and prices are made up. The partner passwords are shown once, at the end.
import { randomBytes, randomInt } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const SITE = (process.env.SITE ?? 'https://grabev-latest.onrender.com').replace(/\/$/, '')

/** One browser: keeps its own sign-in. */
function browser() {
  const jar = new Map()
  return async (method, path, body) => {
    const r = await fetch(SITE + '/api' + path, {
      method,
      headers: { cookie: [...jar].map((c) => c.join('=')).join('; '), origin: SITE, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    })
    for (const set of r.headers.getSetCookie()) {
      const pair = set.split(';')[0]
      jar.set(pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1))
    }
    const answer = await r.json().catch(() => null)
    if (!r.ok) throw new Error(answer?.error ?? `The site answered ${r.status}.`)
    return answer
  }
}

const LETTERS = 'abcdefghjkmnpqrstuvwxyz'
const DIGITS = '23456789'
/** 16 letters and digits, without the ones that look alike. */
const password = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, (_, i) => (i < 3 ? LETTERS[randomInt(LETTERS.length)] : DIGITS[randomInt(DIGITS.length)])).join('')).join('-')

async function admin() {
  if (!process.argv.includes('--ask')) {
    const env = Object.fromEntries(
      readFileSync(new URL('.env', import.meta.url), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.match(/^\s*(\w+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^(["'])(.*)\1$/, '$2')]),
    )
    return { login: env.GRAB_ADMIN_EMAIL, password: env.GRAB_ADMIN_PASSWORD }
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
  const ask = (text) => new Promise((done) => rl.question(text, done))
  const login = (await ask('Grab admin email: ')).trim()
  const typed = ask('Password (not shown while you type): ')
  rl._writeToOutput = () => {}
  const secret = await typed
  rl.close()
  console.log()
  return { login, password: secret }
}

const asPartner = (who, path, body) => who('POST', '/partner/call', { method: 'POST', path, body })

const step = (text) => console.log('- ' + text)

const PARTNERS = [
  {
    type: 'bank', name: 'Lotus Road Bank', initials: 'LR', path: '/v1/loan-products',
    offers: [
      { name: 'E-tuk-tuk loan', rate_min_pct: 10, rate_max_pct: 12, term_months: [24, 36], max_amount_usd: 6000, down_payment_pct: 10, min_months_on_grab: 6, min_rating: 4.5, vehicle_types: ['tuktuk'] },
      { name: 'E-moto loan', rate_min_pct: 12, rate_max_pct: 14, term_months: [12, 24], max_amount_usd: 2500, down_payment_pct: 10, min_months_on_grab: 3, min_rating: 4.3, vehicle_types: ['moto'] },
    ],
  },
  {
    type: 'bank', name: 'Blue Heron Finance', initials: 'BH', path: '/v1/loan-products',
    offers: [{ name: 'Driver EV loan', rate_min_pct: 14, rate_max_pct: 16, term_months: [18, 30, 42], max_amount_usd: 7000, down_payment_pct: 0, min_months_on_grab: 6, min_rating: 4.4, vehicle_types: ['tuktuk', 'moto', 'car'] }],
  },
  {
    type: 'oem', name: 'Sunbird EV', initials: 'SE', path: '/v1/ev-models',
    offers: [
      { model_name: 'Sunbird Cargo Tuk', vehicle_type: 'tuktuk', price_usd: 4800, rent_per_day_usd: 5, rtb_per_day_usd: 6.2, rtb_months: 30, stock: 10, battery_warranty_months: 60, range_km: 120, battery_kwh: 9 },
      { model_name: 'Sunbird City Moto', vehicle_type: 'moto', price_usd: 1900, rent_per_day_usd: 2.5, rtb_per_day_usd: 3.2, rtb_months: 24, stock: 15, battery_warranty_months: 36, range_km: 90, battery_kwh: 3 },
    ],
  },
  {
    type: 'oem', name: 'Riverline Motors', initials: 'RM', path: '/v1/ev-models',
    offers: [
      { model_name: 'Riverline T3', vehicle_type: 'tuktuk', price_usd: 5500, rent_per_day_usd: 6, rtb_per_day_usd: 7, rtb_months: 30, stock: 8, battery_warranty_months: 60, range_km: 150, battery_kwh: 11 },
      { model_name: 'Riverline Compact Car', vehicle_type: 'car', price_usd: 14500, rent_per_day_usd: 16, rtb_per_day_usd: 19, rtb_months: 48, stock: 4, battery_warranty_months: 96, range_km: 300, battery_kwh: 40 },
    ],
  },
]

async function main() {
  const who = await admin()
  console.log(`Adding partners on ${SITE}. If the site is asleep, this takes a minute.`)
  for (let i = 0; ; i++) {
    const up = await fetch(SITE + '/healthz', { signal: AbortSignal.timeout(90_000) }).then((r) => r.ok, () => false)
    if (up) break
    if (i === 4) throw new Error('The site does not answer. Open it in a browser, then try again.')
    await new Promise((done) => setTimeout(done, 5000))
  }

  const grab = browser()
  await grab('POST', '/login', who).catch((e) => {
    throw new Error(`The admin sign-in was refused: ${e.message}\nIf the password in Render is not the one in .env, run: node add-partners.mjs --ask`)
  })
  step('Signed in as the Grab admin')

  /** Changes the partners the way the portal does, and tries again if somebody else saved first. */
  const change = async (work) => {
    for (let i = 0; ; i++) {
      const { rev, db } = await grab('GET', '/portal')
      work(db.partners)
      try {
        return await grab('POST', '/portal', { baseRev: rev, db })
      } catch (e) {
        if (i === 2) throw e
      }
    }
  }
  const list = []
  for (const p of PARTNERS) {
    const { db } = await grab('GET', '/portal')
    if (db.partners.some((x) => x.name === p.name)) {
      step(`${p.name} is already there`)
      continue
    }
    const run = randomBytes(3).toString('hex')
    const id = `p-${p.initials.toLowerCase()}-${run}`
    const token = randomBytes(24).toString('hex')
    const email = `${p.initials.toLowerCase()}-${run}@example.com`
    const secret = password()
    const at = new Date()
    await change((all) => all.push({ id, name: p.name, type: p.type, initials: p.initials, since: at.toISOString().slice(0, 10), contact: 'Partner Team', email, status: 'invited', invite: { token, sentAt: at.toISOString(), expires: new Date(+at + 864e5).toISOString() } }))
    const me = browser()
    await me('POST', '/invite', { token, name: 'Partner Team', password: secret })
    await change((all) => (all.find((x) => x.id === id).status = 'live'))
    for (const offer of p.offers) await asPartner(me, p.path, offer)
    list.push({ name: p.name, email, secret })
    step(`${p.name}, with ${p.offers.length} offer(s)`)
  }
  if (!list.length) return console.log('Nothing to add.')
  console.log('\nPartner sign-ins (keep them, they are shown once):\n')
  for (const a of list) console.log(`${a.name}\n  Page:     ${SITE}/partner/login\n  Sign in:  ${a.email}\n  Password: ${a.secret}\n`)
}

main().catch((e) => {
  console.error('\nStopped: ' + e.message)
  process.exitCode = 1
})
