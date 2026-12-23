// Makes four sign-ins for the team to try the site: Grab staff, a bank, an EV maker and a driver.
// Run: node make-test-accounts.mjs          signs in as the Grab admin in .env
//      node make-test-accounts.mjs --ask    asks for the admin email and password instead
// The passwords are new each time and shown once, at the end. Nothing is saved on this computer.
import { randomBytes, randomInt } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const SITE = (process.env.SITE ?? 'https://grabev-latest.onrender.com').replace(/\/$/, '')
const run = randomBytes(3).toString('hex')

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

async function main() {
  const who = await admin()
  console.log(`Making the accounts on ${SITE}. If the site is asleep, this takes a minute.`)
  for (let i = 0; ; i++) {
    const up = await fetch(SITE + '/healthz', { signal: AbortSignal.timeout(90_000) }).then((r) => r.ok, () => false)
    if (up) break
    if (i === 4) throw new Error('The site does not answer. Open it in a browser, then try again.')
    await new Promise((done) => setTimeout(done, 5000))
  }

  const grab = browser()
  await grab('POST', '/login', who).catch((e) => {
    throw new Error(`The admin sign-in was refused: ${e.message}\nIf the password in Render is not the one in .env, run: node make-test-accounts.mjs --ask`)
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

  const staffEmail = `staff-${run}@example.com`
  const { made } = await grab('POST', '/people/add', { partnerId: 'p-grab', name: 'Test Staff', email: staffEmail })
  list.push({ role: 'Grab staff', page: '/partner/login', login: staffEmail, password: made.password })
  step('Grab staff')

  const partner = async (type, name, initials, role) => {
    const id = `p-test-${type}-${run}`
    const token = randomBytes(24).toString('hex')
    const email = `${type === 'bank' ? 'bank' : 'maker'}-${run}@example.com`
    const secret = password()
    const at = new Date()
    await change((all) => all.push({ id, name, type, initials, since: at.toISOString().slice(0, 10), contact: 'Test Team', email, status: 'invited', invite: { token, sentAt: at.toISOString(), expires: new Date(+at + 864e5).toISOString() } }))
    const me = browser()
    await me('POST', '/invite', { token, name: 'Test Team', password: secret })
    await change((all) => (all.find((p) => p.id === id).status = 'live'))
    list.push({ role, page: '/partner/login', login: email, password: secret })
    return me
  }
  const bank = await partner('bank', 'Test Bank', 'TB', 'Bank')
  await asPartner(bank, '/v1/loan-products', {
    name: 'E-tuk-tuk loan', rate_min_pct: 8, rate_max_pct: 8, term_months: [24, 36], max_amount_usd: 6000, down_payment_pct: 0, min_months_on_grab: 6, min_rating: 4.5, vehicle_types: ['tuktuk'],
  })
  step('Bank, with one loan')
  const maker = await partner('oem', 'Test EV Motors', 'TE', 'EV maker')
  await asPartner(maker, '/v1/ev-models', {
    model_name: 'Test e-tuk-tuk', vehicle_type: 'tuktuk', price_usd: 4800, rent_per_day_usd: 5, rtb_per_day_usd: 6.2, rtb_months: 30, stock: 10, battery_warranty_months: 60,
  })
  step('EV maker, with one e-tuk-tuk')

  const phone = '01200' + String(randomInt(10_000)).padStart(4, '0')
  const driverPassword = password()
  const grabDriverId = `KH-TEST-${run.toUpperCase()}`
  const newDriver = browser()
  await newDriver('POST', '/driver/signup', { name: 'Test Driver', phone, password: driverPassword, area: 'Toul Kork', vehicle: 'tuktuk', grabDriverId })
  await newDriver('POST', '/driver/ask', {}).catch(() => {}) // before version 7, signing up already asked
  const { drivers } = await grab('GET', '/people')
  const now = new Date()
  const monthly = [6, 5, 4, 3, 2, 1].map((back) => ({ month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1)).toISOString().slice(0, 7), earnings_usd: 720 }))
  await grab('POST', '/people/verify', { id: drivers.find((d) => d.phone === '+855' + phone.slice(1)).id, grabDriverId, months: 24, trips: 210, rating: 4.9, monthly })
  list.push({ role: 'Driver', page: '/', login: phone, password: driverPassword })
  step('Driver, already checked by Grab')

  // Sign in again to each one, the way the team will
  let seen
  for (const a of list) {
    const me = browser()
    const driver = a.role === 'Driver'
    await me('POST', driver ? '/driver/login' : '/login', { login: a.login, password: a.password })
    if (driver) seen = await me('GET', '/driver')
  }
  const loan = seen.products.some((p) => p.bank === 'Test Bank')
  const model = seen.models.some((m) => m.maker === 'Test EV Motors')
  if (!loan || !model) throw new Error('The accounts work, but the driver does not see the loan and the e-tuk-tuk.')
  step('All four sign-ins work, and the driver sees the loan and the e-tuk-tuk')

  console.log('\nSend these to your team:\n')
  for (const a of list) console.log(`${a.role}\n  Page:     ${SITE}${a.page}\n  Sign in:  ${a.login}\n  Password: ${a.password}\n`)
}

main().catch((e) => {
  console.error('\nStopped: ' + e.message)
  process.exitCode = 1
})
