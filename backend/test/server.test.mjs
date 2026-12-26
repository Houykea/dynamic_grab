// The whole flow against a running server with a fresh database: sign-up, check, apply, approve, hand over.
// Run: BASE=http://localhost:8090 GRAB_ADMIN_EMAIL=... GRAB_ADMIN_PASSWORD=... node --test backend/test/server.test.mjs
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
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
const rival = browser()
const nobody = browser()
const call = (who, method, path, body, as) => who('POST', '/partner/call', { method, path, body, as })
const ok = (r) => {
  assert.equal(r.status, 200, JSON.stringify(r.json).slice(0, 300))
  return r.json
}
const signUp = (n) => ({ name: 'Test Driver ' + n, phone: `0${n}${run}`, password: 'driver-pass-1', area: 'Toul Kork', vehicle: 'tuktuk' })
const idOf = async (n) => ok(await grab('GET', '/people')).drivers.find((d) => d.phone === `+855${n}${run}`).id
/** What staff see about a driver: Grab's record, found by phone number. */
const recordOf = async (n) => ok(await grab('GET', '/people')).drivers.find((d) => d.phone === `+855${n}${run}`)
const averageOf = (d) => d.monthly_earnings.reduce((sum, m) => sum + m.earnings_usd, 0) / d.monthly_earnings.length

test('nothing is open without a sign-in', async () => {
  for (const [m, p] of [['GET', '/portal'], ['GET', '/partner'], ['GET', '/people'], ['GET', '/driver'], ['POST', '/people/add'], ['POST', '/driver/apply'], ['POST', '/partner/call']])
    assert.equal((await nobody(m, p, m === 'POST' ? {} : undefined)).status, 401, p)
  assert.equal((await nobody('POST', '/login', { login: 'x@y.zz', password: 'nope' })).status, 401)
  assert.equal((await nobody('POST', '/logout', {}, { origin: 'https://other.example' })).status, 403)
})

test('partners: a new database has none; each one brings its own offers', async () => {
  ok(await grab('POST', '/login', { login: process.env.GRAB_ADMIN_EMAIL, password: process.env.GRAB_ADMIN_PASSWORD }))
  const { rev, db } = ok(await grab('GET', '/portal'))
  assert.deepEqual(db.partners.map((p) => p.id), ['p-grab'])
  const add = (id, name, type) => db.partners.push({ id, name, type, initials: name.slice(0, 3), since: '2026-12-22', contact: 'Team', email: `${id}@test.example`, status: 'live' })
  add('p-aba', 'Test Bank', 'bank')
  add('p-other', 'Other Bank', 'bank')
  add('p-byd', 'Other Maker', 'oem')
  add('p-oinion', 'Test Maker', 'oem')
  ok(await grab('POST', '/portal', { baseRev: rev, db }))
})

test('accounts: Grab adds sign-ins for a bank and an EV maker', async () => {
  for (const [who, partnerId] of [[bank, 'p-aba'], [maker, 'p-oinion'], [rival, 'p-other']]) {
    const email = `${partnerId}-${run}@test.example`
    const { made } = ok(await grab('POST', '/people/add', { partnerId, name: 'Team', email }))
    ok(await who('POST', '/login', { login: email.toUpperCase(), password: made.password }))
    assert.equal((await who('GET', '/people')).status, 403)
    assert.equal((await who('GET', '/driver')).status, 401)
    assert.equal((await who('POST', '/people/add', { partnerId: 'p-grab', name: 'x', email: 'x@x.xx' })).status, 403)
  }
})

test('a bank and an EV maker add their offers, and rivals do not see them', async () => {
  const loan = { rate_min_pct: 7, rate_max_pct: 9, term_months: [24, 36, 48], max_amount_usd: 6000, min_months_on_grab: 6, min_rating: 4.5, vehicle_types: ['tuktuk'] }
  ok(await call(bank, 'POST', '/v1/loan-products', { name: 'Test loan', ...loan }))
  ok(await call(rival, 'POST', '/v1/loan-products', { name: 'Rival loan', ...loan, min_months_on_grab: 200 }))
  ok(await call(maker, 'POST', '/v1/ev-models', { model_name: 'Test tuk-tuk', vehicle_type: 'tuktuk', price_usd: 4800, rent_per_day_usd: 5, rtb_per_day_usd: 6.2, rtb_months: 30, stock: 14, battery_warranty_months: 96 }))
  const names = async (who, path, key) => ok(await call(who, 'GET', path)).result.data.map((x) => x[key])
  assert.deepEqual(await names(bank, '/v1/loan-products', 'name'), ['Test loan'])
  assert.deepEqual(await names(maker, '/v1/loan-products', 'name'), ['Rival loan', 'Test loan'])
  assert.deepEqual(await names(bank, '/v1/ev-models', 'model_name'), ['Test tuk-tuk'])
  assert.deepEqual(ok(await bank('GET', '/portal')).db.partners.map((p) => p.id), ['p-grab', 'p-aba', 'p-byd', 'p-oinion'])
})

test('files on an offer: only its owner changes them, only the owner and Grab open them', async () => {
  const offers = async (who, path) => ok(await call(who, 'GET', path)).result.data
  const loan = (await offers(bank, '/v1/loan-products'))[0].id
  const ev = (await offers(maker, '/v1/ev-models'))[0].id
  const cookies = (who) => ({ cookie: [...who.jar].map((c) => c.join('=')).join('; ') })
  const upload = async (who, offer, name, bytes) => {
    const r = await fetch(`${BASE}/api/offer/files?offer=${offer}`, { method: 'POST', headers: { ...cookies(who), origin: BASE, 'x-file-name': encodeURIComponent(name) }, body: bytes })
    return { status: r.status, json: await r.json() }
  }
  const list = async (who) => ok(await who('GET', '/offer/files')).files.map((f) => f.name)
  const open = (who, id) => fetch(`${BASE}/api/offer/file?id=${id}`, { headers: cookies(who) })
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(3_000_000, 7)])
  const png = Buffer.from('89504e470d0a1a0a00', 'hex')

  const name = "លក្ខខណ្ឌ (2026)'s.pdf"
  const file = ok(await upload(bank, loan, name, pdf))
  assert.deepEqual([file.offer_id, file.name, file.type, file.size], [loan, name, 'application/pdf', pdf.length])
  assert.equal(ok(await upload(maker, ev, 'ev.png', png)).type, 'image/png')

  assert.deepEqual(await list(bank), [name])
  assert.deepEqual(await list(maker), ['ev.png'])
  assert.deepEqual(await list(rival), [])
  assert.deepEqual((await list(grab)).sort(), [name, 'ev.png'].sort())
  for (const who of [bank, grab]) {
    const r = await open(who, file.id)
    assert.equal(r.headers.get('content-type'), 'application/pdf')
    assert.equal(r.headers.get('content-disposition').split("''")[1], encodeURIComponent(name).replace(/['()]/g, (c) => '%' + c.charCodeAt(0).toString(16)))
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(pdf))
  }
  assert.equal((await open(rival, file.id)).status, 404)
  assert.equal((await open(maker, file.id)).status, 404)
  assert.equal((await open(nobody, file.id)).status, 401)

  for (const who of [rival, maker]) assert.equal((await upload(who, loan, 'x.png', png)).status, 404)
  assert.equal((await upload(grab, loan, 'x.png', png)).status, 403)
  assert.equal((await upload(nobody, loan, 'x.png', png)).status, 401)
  assert.equal((await upload(bank, 'nonsense', 'x.png', png)).status, 404)
  assert.equal((await upload(bank, loan, 'page.pdf', Buffer.from('<script>alert(1)</script>'))).status, 422, 'the name does not make it a PDF')

  ok(await rival('POST', '/offer/files/remove', { id: file.id }))
  assert.deepEqual(await list(bank), [name], 'another bank cannot remove it')
  assert.equal((await grab('POST', '/offer/files/remove', { id: file.id })).status, 403)
  ok(await bank('POST', '/offer/files/remove', { id: file.id }))
  assert.deepEqual(await list(bank), [])
  // Sent at the same moment, still at most 10
  const many = await Promise.all(Array.from({ length: 12 }, (_, i) => upload(bank, loan, i + '.png', png)))
  assert.equal(many.filter((r) => r.status === 200).length, 10)
})

test('signing up asks Grab for nothing; the driver asks with the button', async () => {
  const waiting = async () => ok(await grab('GET', '/partner')).signups
  const before = await waiting()
  ok(await driver('POST', '/driver/signup', signUp(1)))
  const v = ok(await driver('GET', '/driver'))
  assert.equal(v.profile.status, 'new')
  assert.equal(v.profile.record, null)
  assert.equal(await waiting(), before, 'not on the list to check')
  const id = await idOf(1)
  const seen = async () => ok(await grab('GET', '/people')).drivers.find((d) => d.id === id).status
  assert.equal(await seen(), 'new', 'staff can still find the driver')
  // Nothing opens before the driver asks
  const loan = { plan: 'loan', productId: v.products.find((p) => p.name === 'Test loan').id, modelId: v.models.find((m) => m.kind === 'tuk-tuk').id, term: 36, consent: true }
  for (const plan of ['loan', 'rent', 'rtb']) {
    const no = await driver('POST', '/driver/apply', { ...loan, plan })
    assert.equal(no.status, 422, plan)
    assert.equal(no.json.error, 'Ask Grab to check your account first.')
  }
  assert.equal((await recordOf(1)).grab_driver_id, null, 'no record is looked up before the driver asks')
  const early = await grab('POST', '/people/verify', { id })
  assert.equal(early.json.error, 'This driver has not asked for the check yet.')
  assert.equal((await grab('POST', '/people/sendback', { id, note: 'x' })).status, 422)
  // Correcting the details is not asking
  assert.equal(ok(await driver('POST', '/driver/profile', signUp(1))).profile.status, 'new')
  // Only the driver can ask
  for (const who of [nobody, bank, grab]) assert.equal((await who('POST', '/driver/ask', {})).status, 401)
  assert.equal(ok(await driver('POST', '/driver/ask', {})).profile.status, 'pending')
  ok(await driver('POST', '/driver/ask', {}))
  assert.equal(await waiting(), before + 1, 'two taps are one driver to check')
  assert.equal(await seen(), 'pending')
})

test('a driver who asked waits for Grab, then can apply', async () => {
  assert.equal((await nobody('POST', '/driver/signup', signUp(1))).status, 422, 'same phone')
  let v = ok(await driver('GET', '/driver'))
  assert.equal(v.profile.status, 'pending')
  assert.equal(v.profile.grabDriverId, null, 'Grab staff fill it in')
  const ask = { plan: 'loan', productId: v.products.find((p) => p.name === 'Test loan').id, modelId: v.models.find((m) => m.kind === 'tuk-tuk').id, term: 36, consent: true }
  for (const x of [ask, { ...ask, plan: 'rent' }, { ...ask, plan: 'rtb' }]) {
    const no = await driver('POST', '/driver/apply', x)
    assert.equal(no.status, 422, `${x.plan}: not checked yet`)
    assert.equal(no.json.error, 'Grab is still checking your account.')
  }
  assert.equal(ok(await driver('GET', '/driver')).requests.length, 0)
  const id = await idOf(1)
  ok(await grab('POST', '/people/sendback', { id, note: 'Check your area' }))
  v = ok(await driver('GET', '/driver'))
  assert.equal(v.profile.note, 'Check your area')
  ok(await driver('POST', '/driver/profile', { ...signUp(1), area: 'Sen Sok' }))
  assert.equal((await driver('POST', '/people/verify', { id })).status, 401)
  // Staff see the whole record without typing anything, and it is the same each time
  const record = await recordOf(1)
  assert.match(record.grab_driver_id, /^KH-\d{6}$/)
  assert.ok(record.rating >= 4.5 && record.rating <= 4.9 && record.months_on_grab >= 12 && record.trips_per_month > 0)
  assert.equal(record.monthly_earnings.length, 6)
  assert.ok(record.monthly_earnings.every((m) => m.earnings_usd >= 380 && m.earnings_usd <= 520))
  assert.equal(record.is_practice, true)
  assert.deepEqual(await recordOf(1), record)
  assert.equal(ok(await driver('GET', '/driver')).profile.record, null, 'the driver sees it after the approval')
  // Numbers sent along are not used: only Grab's record counts
  ok(await grab('POST', '/people/verify', { id, grabDriverId: 'KH-OTHER', months: 600, trips: 5000, rating: 5, monthly: [{ month: '2026-11', earnings_usd: 9000 }] }))
  const again = await grab('POST', '/people/verify', { id })
  assert.equal(again.json.error, 'This driver was already checked.')
  const approved = await recordOf(1)
  for (const k of ['grab_driver_id', 'months_on_grab', 'trips_per_month', 'rating', 'monthly_earnings', 'is_practice']) assert.deepEqual(approved[k], record[k], k)
  assert.equal(ok(await driver('POST', '/driver/ask', {})).profile.status, 'verified', 'asking again changes nothing')
  assert.equal(ok(await driver('GET', '/driver')).profile.grabDriverId, record.grab_driver_id)
  v = ok(await driver('GET', '/driver'))
  assert.equal(v.profile.record.avgDaily, averageOf(record) / 30)
  assert.deepEqual(v.profile.record.monthly, record.monthly_earnings)
  assert.equal((await driver('POST', '/driver/apply', { ...ask, consent: false })).status, 422)
  assert.equal((await driver('POST', '/driver/apply', { ...ask, term: 7 })).status, 422)
  // Two quick taps make one request
  const twice = await Promise.all([driver('POST', '/driver/apply', ask), driver('POST', '/driver/apply', ask)])
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 422])
  assert.equal(ok(await driver('GET', '/driver')).requests.length, 1)
})

test('each side sees only its own', async () => {
  const seen = ok(await bank('GET', '/partner'))
  const record = await recordOf(1)
  const mine = seen.applications.find((a) => a.portal.driverId === record.grab_driver_id)
  assert.equal(mine.is_test, false)
  assert.equal(mine.income_report.avg_monthly_earnings_usd, Math.round(averageOf(record) * 100) / 100, 'the bank sees the numbers staff approved')
  assert.equal(mine.income_report.practice, true, 'and that they are made up')
  const report = ok(await call(bank, 'GET', `/v1/applications/${mine.id}/income-report`)).result
  assert.equal(report.practice, true)
  assert.deepEqual(Object.keys(seen.partners), ['p-aba'])
  assert.ok(!ok(await maker('GET', '/partner')).applications.some((a) => a.id === mine.id), 'the maker sees no loan before the bank approves')
  const { db } = ok(await bank('GET', '/portal'))
  assert.equal(db.partners.find((p) => p.id === 'p-byd').email, '')
  ok(await driver2('POST', '/driver/signup', signUp(8)))
  ok(await driver2('POST', '/driver/ask', {}))
  assert.notEqual((await recordOf(8)).grab_driver_id, record.grab_driver_id, 'each driver has their own ID')
  const other = ok(await driver2('GET', '/driver'))
  assert.equal(other.requests.length, 0)
  assert.equal((await driver2('POST', '/driver/cancel', { id: mine.id })).status, 422)
  // A partner cannot switch company or change another partner
  assert.equal((await call(maker, 'GET', '/v1/applications/' + mine.id, undefined, 'p-aba')).status, 404)
  assert.equal((await call(grab, 'POST', `/v1/applications/${mine.id}/decision`, { decision: 'rejected' }, 'p-aba')).status, 403)
  const { rev, db: before } = ok(await bank('GET', '/portal'))
  const hacked = before.partners.map((p) => ({ ...p, name: 'Changed', status: 'sandbox' }))
  ok(await bank('POST', '/portal', { baseRev: rev, db: { partners: hacked } }))
  assert.ok(ok(await grab('GET', '/portal')).db.partners.every((p) => p.name !== 'Changed' && p.status !== 'sandbox'))
})

test('approval to handover, and the driver sees every step', async () => {
  const { id, loan } = ok(await bank('GET', '/partner')).applications.find((a) => a.driver.phone === `+8551${run}`)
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
  const v = ok(await driver('GET', '/driver'))
  const [r] = v.requests
  assert.equal(r.stage, 'active')
  assert.equal(r.loan.rate, 8)
  assert.equal(r.loan.daily, 4.51)
  assert.equal(ok(await bank('GET', '/partner')).applications.find((a) => a.id === id).loan.daily_payment_usd, 4.51, 'the bank sees the same daily payment')
  assert.equal(v.models[0].warranty, 96)
  assert.equal(r.handover.plate, '2AB-1234')
  assert.equal(r.events.at(-1).status, 'handed_over')
  assert.equal(await stock(), had - 1)
})

test('payments: only the bank enters them, and both sides see the same', async () => {
  const view = async (who) => ok(await who('GET', '/partner')).applications.find((a) => a.driver.phone === `+8551${run}` && a.plan === 'loan')
  const { id, repayment } = await view(bank)
  assert.equal(repayment.total, 4870.8) // 4.51 a day, 36 months of 30 days
  assert.equal(repayment.paid, 0)
  const pay = (who, m) => who('POST', '/partner/payment', { id, amount: 4.51, date: repayment.today, ...m })
  assert.equal((await pay(driver)).status, 401)
  for (const who of [rival, maker]) assert.equal((await pay(who)).status, 422)
  assert.equal((await pay(grab)).status, 403)
  for (const wrong of [{ amount: 0 }, { amount: 'x' }, { amount: 5000 }, { date: '2099-01-01' }, { date: '2020-01-01' }, { date: 'today' }]) assert.equal((await pay(bank, wrong)).status, 422, JSON.stringify(wrong))
  ok(await pay(bank, { reference: 'TRX-1' }))
  ok(await pay(bank, { amount: 10 }))
  const mine = async () => ok(await driver('GET', '/driver')).requests.find((r) => r.id === id).repayment
  let seen = await mine()
  assert.equal(seen.paid, 14.51)
  assert.equal(seen.left, 4856.29)
  assert.deepEqual(seen, (await view(bank)).repayment)
  assert.equal((await view(maker)).repayment, null, 'the EV maker does not see the loan being paid')
  assert.equal((await view(grab)).repayment.paid, 14.51)
  const paymentId = seen.payments.find((p) => p.amount === 10).id
  assert.equal((await rival('POST', '/partner/payment/remove', { id, paymentId })).status, 422)
  ok(await bank('POST', '/partner/payment/remove', { id, paymentId }))
  assert.equal((await bank('POST', '/partner/payment/remove', { id, paymentId })).status, 422)
  seen = await mine()
  assert.equal(seen.paid, 4.51)
  assert.equal(seen.payments.length, 1)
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

test('one browser, two accounts: a page of the account before is told, and changes nothing', async () => {
  const login = process.env.GRAB_ADMIN_EMAIL.toLowerCase()
  const staffPage = { 'x-account': encodeURIComponent(login) }
  const tabs = browser()
  ok(await tabs('POST', '/login', { login, password: process.env.GRAB_ADMIN_PASSWORD }))
  const { rev, db } = ok(await tabs('GET', '/portal', undefined, staffPage))
  const invite = (id, type) => ({ id, name: id, type, initials: 'X', since: '2026-12-22', contact: 'Team', email: `${id}-${run}@test.example`, status: 'invited', invite: { token: `${id}-token-${run}`, expires: new Date(Date.now() + 1e8).toISOString() } })
  const first = invite('p-tabs-bank', 'bank')
  const saved = ok(await tabs('POST', '/portal', { baseRev: rev, db: { partners: [...db.partners, first] } }, staffPage))
  // Another tab opens the bank's invite: from now on this browser is the bank
  assert.equal(ok(await tabs('GET', '/invite?token=' + first.invite.token)).type, 'bank')
  assert.equal(ok(await tabs('POST', '/invite', { token: first.invite.token, name: 'Team', password: 'bank-pass-1' })).me.partnerId, first.id)
  // The staff tab adds an EV maker
  const second = invite('p-tabs-maker', 'oem')
  for (const no of [await tabs('POST', '/portal', { baseRev: saved.rev, db: { partners: [...saved.db.partners, second] } }, staffPage), await tabs('GET', '/portal', undefined, staffPage), await tabs('GET', '/partner', undefined, staffPage)]) {
    assert.equal(no.status, 409)
    assert.equal(no.json.code, 'other_account')
    assert.equal(no.json.error, "You're now signed in as p-tabs-bank in another tab.")
    assert.equal(no.json.db, undefined)
  }
  ok(await tabs('GET', '/portal'))
  // Signed in again as staff, the same page works and the EV maker keeps its type
  ok(await tabs('POST', '/login', { login, password: process.env.GRAB_ADMIN_PASSWORD }))
  const again = ok(await tabs('GET', '/portal', undefined, staffPage))
  assert.ok(!again.db.partners.some((p) => p.id === second.id))
  const done = ok(await tabs('POST', '/portal', { baseRev: again.rev, db: { partners: [...again.db.partners, second] } }, staffPage))
  assert.equal(done.db.partners.find((p) => p.id === second.id).type, 'oem')
})

test('invites are emailed, once each, and staff see if one failed', { skip: !process.env.MAIL_PORT }, async () => {
  const emails = []
  const brevo = createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    emails.push(JSON.parse(body))
    res.writeHead(emails.at(-1).to[0].email.startsWith('bad') ? 400 : 201).end('{}')
  }).listen(Number(process.env.MAIL_PORT))
  try {
    const add = async (id, email, token) => {
      const { rev, db } = ok(await grab('GET', '/portal'))
      const old = db.partners.find((p) => p.id === id)
      const invite = { token, sentAt: new Date().toISOString(), expires: new Date(Date.now() + 864e5).toISOString() }
      if (old) old.invite = invite
      else db.partners.push({ id, name: 'Mail & <b>Co', type: 'bank', initials: 'MC', since: '2026-12-22', contact: 'Dara', email, status: 'invited', invite })
      const saved = ok(await grab('POST', '/portal', { baseRev: rev, db }))
      return saved.db.partners.find((p) => p.id === id).invite
    }
    const id = 'p-mail-' + run
    assert.equal((await add(id, `mail-${run}@test.example`, 'mail1-' + run)).email, 'sent')
    assert.equal(emails[0].to[0].email, `mail-${run}@test.example`)
    assert.ok(emails[0].textContent.includes('/partner/invite/mail1-' + run))
    assert.ok(!emails[0].htmlContent.includes('<b>Co'), 'names are not read as HTML')
    // Any other save sends nothing; a new link sends again
    const { rev, db } = ok(await grab('GET', '/portal'))
    ok(await grab('POST', '/portal', { baseRev: rev, db }))
    assert.equal(emails.length, 1)
    assert.equal((await add(id, '', 'mail2-' + run)).email, 'sent')
    assert.equal(emails.length, 2)
    assert.equal((await add('p-bad-' + run, `bad-${run}@test.example`, 'mail3-' + run)).email, 'failed')
    assert.equal(ok(await nobody('GET', '/invite?token=mail3-' + run)).state, 'open', 'the link works anyway')
  } finally {
    brevo.close()
  }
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
  const id = await idOf(8)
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
