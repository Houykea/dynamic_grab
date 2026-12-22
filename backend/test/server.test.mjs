// The whole flow against a running server with a fresh database: sign-up, check, apply, approve, hand over.
// Run: BASE=http://localhost:8090 GRAB_ADMIN_EMAIL=... GRAB_ADMIN_PASSWORD=... node --test backend/test/server.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

const BASE = process.env.BASE ?? 'http://localhost:8090'
const run = Date.now().toString().slice(-7)

/** One browser: keeps its own sign-in. */
function browser() {
  const jar = new Map()
  const send = async (method, path, body, headers = {}) => {
    const r = await fetch(BASE + '/api' + path, {
      method,
      headers: { cookie: [...jar].map((c) => c.join('=')).join('; '), origin: BASE, 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    })
    for (const set of r.headers.getSetCookie()) jar.set(...set.split(';')[0].split('='))
    return { status: r.status, json: await r.json() }
  }
  send.jar = jar
  return send
}
const grab = browser()
const bank = browser()
const maker = browser()
const driver = browser()
const driver2 = browser()
const nobody = browser()
const call = (who, method, path, body, as) => who('POST', '/partner/call', { method, path, body, as })
const ok = (r) => {
  assert.equal(r.status, 200, JSON.stringify(r.json).slice(0, 300))
  return r.json
}
const signUp = (n) => ({ name: 'Test Driver ' + n, phone: `0${n}${run}`, password: 'driver-pass-1', area: 'Toul Kork', vehicle: 'tuktuk', grabDriverId: `KH-${n}-${run}` })
const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((month) => ({ month, earnings_usd: 720 }))

test('nothing is open without a sign-in', async () => {
  for (const [m, p] of [['GET', '/portal'], ['GET', '/partner'], ['GET', '/people'], ['GET', '/driver'], ['POST', '/people/add'], ['POST', '/driver/apply'], ['POST', '/partner/call']])
    assert.equal((await nobody(m, p, m === 'POST' ? {} : undefined)).status, 401, p)
  assert.equal((await nobody('POST', '/login', { login: 'x@y.zz', password: 'nope' })).status, 401)
  assert.equal((await nobody('POST', '/logout', {}, { origin: 'https://other.example' })).status, 403)
})

test('accounts: Grab adds sign-ins for a bank and an EV maker', async () => {
  ok(await grab('POST', '/login', { login: process.env.GRAB_ADMIN_EMAIL, password: process.env.GRAB_ADMIN_PASSWORD }))
  for (const [who, partnerId] of [[bank, 'p-aba'], [maker, 'p-oinion']]) {
    const email = `${partnerId}-${run}@test.example`
    const { made } = ok(await grab('POST', '/people/add', { partnerId, name: 'Team', email }))
    ok(await who('POST', '/login', { login: email.toUpperCase(), password: made.password }))
    assert.equal((await who('GET', '/people')).status, 403)
    assert.equal((await who('GET', '/driver')).status, 401)
    assert.equal((await who('POST', '/people/add', { partnerId: 'p-grab', name: 'x', email: 'x@x.xx' })).status, 403)
  }
})

test('a new driver waits for Grab, then can apply', async () => {
  ok(await driver('POST', '/driver/signup', signUp(1)))
  assert.equal((await nobody('POST', '/driver/signup', { ...signUp(1), grabDriverId: 'KH-X' + run })).status, 422, 'same phone')
  assert.equal((await nobody('POST', '/driver/signup', { ...signUp(9), grabDriverId: signUp(1).grabDriverId })).status, 422, 'same driver ID')
  let v = ok(await driver('GET', '/driver'))
  assert.equal(v.profile.status, 'pending')
  const ask = { plan: 'loan', productId: v.products[0].id, modelId: v.models.find((m) => m.kind === 'tuk-tuk').id, term: 36, consent: true }
  assert.equal((await driver('POST', '/driver/apply', ask)).status, 422, 'not checked yet')
  const id = ok(await grab('GET', '/people')).drivers.find((d) => d.grab_driver_id === signUp(1).grabDriverId).id
  ok(await grab('POST', '/people/sendback', { id, note: 'Check your area' }))
  v = ok(await driver('GET', '/driver'))
  assert.equal(v.profile.note, 'Check your area')
  ok(await driver('POST', '/driver/profile', { ...signUp(1), area: 'Sen Sok' }))
  assert.equal((await driver('POST', '/people/verify', { id })).status, 401)
  ok(await grab('POST', '/people/verify', { id, months: 45, trips: 210, rating: 4.9, monthly: months }))
  v = ok(await driver('GET', '/driver'))
  assert.equal(v.profile.record.avgDaily, 24)
  assert.equal((await driver('POST', '/driver/apply', { ...ask, consent: false })).status, 422)
  assert.equal((await driver('POST', '/driver/apply', { ...ask, term: 7 })).status, 422)
  // Two quick taps make one request
  const twice = await Promise.all([driver('POST', '/driver/apply', ask), driver('POST', '/driver/apply', ask)])
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 422])
  assert.equal(ok(await driver('GET', '/driver')).requests.length, 1)
})

test('each side sees only its own', async () => {
  const seen = ok(await bank('GET', '/partner'))
  const mine = seen.applications.find((a) => a.portal.driverId === signUp(1).grabDriverId)
  assert.equal(mine.is_test, false)
  assert.equal(mine.income_report.avg_monthly_earnings_usd, 720)
  assert.deepEqual(Object.keys(seen.partners), ['p-aba'])
  assert.ok(!ok(await maker('GET', '/partner')).applications.some((a) => a.id === mine.id), 'the maker sees no loan before the bank approves')
  const { db } = ok(await bank('GET', '/portal'))
  assert.equal(db.partners.find((p) => p.id === 'p-byd').email, '')
  ok(await driver2('POST', '/driver/signup', signUp(8)))
  const other = ok(await driver2('GET', '/driver'))
  assert.equal(other.requests.length, 0)
  assert.equal((await driver2('POST', '/driver/cancel', { id: mine.id })).status, 422)
  // A partner cannot switch company or change another partner
  assert.equal((await call(maker, 'GET', '/v1/applications/' + mine.id, undefined, 'p-aba')).status, 404)
  assert.equal((await call(grab, 'POST', `/v1/applications/${mine.id}/decision`, { decision: 'rejected' }, 'p-aba')).status, 403)
  const { rev, db: before } = ok(await bank('GET', '/portal'))
  const hacked = before.partners.map((p) => ({ ...p, name: 'Changed', status: 'sandbox' }))
  ok(await bank('POST', '/portal', { baseRev: rev, db: { partners: hacked } }))
  assert.ok(ok(await grab('GET', '/portal')).db.partners.every((p) => p.name !== 'Changed' && !p.status))
})

test('approval to handover, and the driver sees every step', async () => {
  const { id, loan } = ok(await bank('GET', '/partner')).applications.find((a) => a.portal.driverId === signUp(1).grabDriverId)
  assert.equal(loan.amount_usd, 4320)
  ok(await call(bank, 'POST', `/v1/applications/${id}/review`))
  assert.equal(ok(await driver('GET', '/driver')).requests[0].stage, 'bank_review')
  ok(await call(bank, 'POST', `/v1/applications/${id}/decision`, { decision: 'approved', offered_rate_pct: 8, payout_date: '2026-12-30' }))
  assert.equal((await driver('POST', '/driver/cancel', { id })).status, 422, 'too late to cancel')
  const forMaker = ok(await maker('GET', '/partner')).applications.find((a) => a.id === id)
  assert.equal(forMaker.income_report.avg_monthly_earnings_usd, undefined, 'no earnings for the maker on a loan')
  for (const step of ['ordered', 'preparing', 'ready']) ok(await call(maker, 'POST', `/v1/applications/${id}/progress`, { step }))
  assert.equal(ok(await driver('GET', '/driver')).requests[0].stage, 'ready')
  const stock = async () => (ok(await call(maker, 'GET', '/v1/ev-models')).result.data.find((m) => m.id === forMaker.ev_model.id).stock)
  const had = await stock()
  ok(await call(maker, 'POST', `/v1/applications/${id}/handover`, { handover_date: '2026-12-22', plate_number: '2AB-1234' }))
  const [r] = ok(await driver('GET', '/driver')).requests
  assert.equal(r.stage, 'active')
  assert.equal(r.loan.rate, 8)
  assert.equal(r.handover.plate, '2AB-1234')
  assert.equal(r.events.at(-1).status, 'handed_over')
  assert.equal(await stock(), had - 1)
})

test('rent to buy goes to the maker, and the driver can cancel', async () => {
  const v = ok(await driver('GET', '/driver'))
  const modelId = v.offers.find((o) => o.makerId === 'p-oinion').modelId
  const { requests } = ok(await driver('POST', '/driver/apply', { plan: 'rtb', modelId, consent: true }))
  assert.equal(requests[0].stage, 'maker_review')
  assert.ok(ok(await maker('GET', '/partner')).applications.some((a) => a.id === requests[0].id && a.plan === 'rtb'))
  assert.ok(!ok(await bank('GET', '/partner')).applications.some((a) => a.id === requests[0].id))
  assert.equal(ok(await driver('POST', '/driver/cancel', { id: requests[0].id })).requests[0].stage, 'cancelled')
})

test('a new bank: invite, password, sandbox, and live only after Grab says so', async () => {
  const { rev, db } = ok(await grab('GET', '/portal'))
  const id = 'p-new-' + run
  const token = 'token-' + run + '-abcdef'
  const email = `new-${run}@test.example`
  db.partners.push({ id, name: 'New Bank', type: 'bank', initials: 'NB', since: '2026-12-22', contact: 'Sokha', email, status: 'invited', invite: { token, sentAt: new Date().toISOString(), expires: new Date(Date.now() + 864e5).toISOString() } })
  ok(await grab('POST', '/portal', { baseRev: rev, db }))
  assert.equal((await grab('POST', '/portal', { baseRev: rev, db })).status, 409)
  const fresh = browser()
  assert.equal(ok(await nobody('GET', '/invite?token=' + token)).name, 'New Bank')
  ok(await fresh('POST', '/invite', { token, name: 'Sokha', password: 'bank-pass-1' }))
  assert.equal((await nobody('POST', '/invite', { token, name: 'Again', password: 'bank-pass-2' })).status, 422)
  let link = ok(await fresh('GET', '/partner'))
  assert.match(link.keys.sandbox, /^evp_test_/)
  assert.equal(link.keys.production, undefined)
  ok(await call(fresh, 'POST', '/v1/loan-products', { name: 'New loan', rate_min_pct: 6, rate_max_pct: 9, term_months: [24], max_amount_usd: 5000, vehicle_types: ['tuktuk'] }))
  assert.ok(!ok(await driver('GET', '/driver')).products.some((p) => p.name === 'New loan'), 'drivers do not see it before go-live')
  assert.equal(ok(await call(fresh, 'POST', '/v1/sandbox/reset')).result.created, 3)
  // The partner cannot make itself live
  let mine = ok(await fresh('GET', '/portal'))
  mine.db.partners.find((p) => p.id === id).status = 'live'
  ok(await fresh('POST', '/portal', { baseRev: mine.rev, db: mine.db }))
  assert.equal(ok(await grab('GET', '/portal')).db.partners.find((p) => p.id === id).status, 'sandbox')
  const now = ok(await grab('GET', '/portal'))
  now.db.partners.find((p) => p.id === id).status = 'live'
  ok(await grab('POST', '/portal', { baseRev: now.rev, db: now.db }))
  link = ok(await fresh('GET', '/partner'))
  assert.match(link.keys.production, /^evp_live_/)
  assert.equal(link.applications.length, 0, 'no practice applications once live')
  assert.ok(ok(await driver('GET', '/driver')).products.some((p) => p.name === 'New loan'))
})

test('sign-in: the refresh token gets a new JWT, and only our JWTs count', async () => {
  const { jar } = driver
  const [jwt, refresh] = [jar.get('grabev_driver_jwt'), jar.get('grabev_driver')]
  const as = (cookies) => nobody('GET', '/driver', undefined, { cookie: cookies })
  const encode = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const [head, claims, signature] = jwt.split('.')
  assert.equal((await as('grabev_driver_jwt=' + jwt)).status, 200)
  assert.equal((await as('grabev_driver_jwt=' + [head, encode({ ...JSON.parse(Buffer.from(claims, 'base64url')), name: 'Someone' }), signature].join('.'))).status, 401)
  assert.equal((await as('grabev_driver_jwt=' + [encode({ alg: 'none', typ: 'JWT' }), claims, ''].join('.'))).status, 401)
  jar.delete('grabev_driver_jwt') // as after 15 minutes
  ok(await driver('GET', '/driver'))
  assert.ok(jar.get('grabev_driver_jwt'), 'a new JWT')
  assert.equal(jar.get('grabev_driver'), refresh)
})

test('passwords: change, reset, switch off, and too many tries', async () => {
  assert.equal((await driver('POST', '/driver/password', { current: 'wrong', password: 'driver-pass-2' })).status, 422)
  ok(await driver('POST', '/driver/password', { current: 'driver-pass-1', password: 'driver-pass-2' }))
  ok(await driver('GET', '/driver'))
  const login = { login: signUp(8).phone, password: 'driver-pass-1' }
  const id = ok(await grab('GET', '/people')).drivers.find((d) => d.grab_driver_id === signUp(8).grabDriverId).id
  const { made } = ok(await grab('POST', '/people/reset', { id }))
  assert.equal((await driver2('GET', '/driver')).status, 401, 'signed out by the reset')
  assert.equal((await driver2('POST', '/driver/login', login)).status, 401)
  ok(await driver2('POST', '/driver/login', { ...login, password: made.password }))
  ok(await grab('POST', '/people/switch', { id, off: true }))
  assert.equal((await driver2('GET', '/driver')).status, 401)
  const tries = await Promise.all(Array.from({ length: 12 }, () => nobody('POST', '/driver/login', { login: '098' + run, password: 'guess' })))
  assert.ok(tries.some((r) => r.status === 429))
  const before = [...driver.jar].map((c) => c.join('=')).join('; ')
  ok(await driver('POST', '/driver/logout', {}))
  assert.equal((await nobody('GET', '/driver', undefined, { cookie: before })).status, 401, 'the old cookies are useless')
  assert.equal((await driver('GET', '/driver')).status, 401)
})
