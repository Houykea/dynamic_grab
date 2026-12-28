// Grab's driver records. Needs a running server and its database, both made for testing:
// BASE=http://localhost:8080 DATABASE_URL=postgres://... GRAB_ADMIN_EMAIL=... GRAB_ADMIN_PASSWORD=... node --test backend/test/records.test.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { after, before, test } from 'node:test'

const pg = createRequire(new URL('../api/package.json', import.meta.url))('pg')
const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
const BASE = process.env.BASE
const run = String(Date.now()).slice(-7)

function browser() {
  const jar = new Map()
  return async (method, path, body) => {
    const r = await fetch(BASE + '/api' + path, { method, headers: { cookie: [...jar].map((c) => c.join('=')).join('; '), origin: BASE, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
    for (const set of r.headers.getSetCookie()) jar.set(...set.split(';')[0].split('='))
    const json = await r.json()
    assert.equal(r.status, 200, JSON.stringify(json).slice(0, 300))
    return json
  }
}
const grab = browser()
const signUp = (n) => ({ name: 'Record Driver ' + n, phone: `0${n}${run}`, password: 'driver-pass-1', area: 'Toul Kork', vehicle: 'tuktuk' })
const phone = (n) => `+855${n}${run}`
const seen = async (n) => (await grab('GET', '/people')).drivers.find((d) => d.phone === phone(n))
const saved = async (n) => (await db.query('select * from hosting.grab_driver_records where phone = $1', [phone(n)])).rows

before(async () => {
  await db.connect()
  await grab('POST', '/login', { login: process.env.GRAB_ADMIN_EMAIL, password: process.env.GRAB_ADMIN_PASSWORD })
})
after(() => db.end())

test('opening the app after signing up makes one practice record', async () => {
  const driver = browser()
  await driver('POST', '/driver/signup', signUp(1))
  await Promise.all([driver('GET', '/driver'), driver('GET', '/driver')])
  const [made] = await saved(1)
  assert.equal(made.is_practice, true)
  await driver('GET', '/driver')
  await seen(1)
  assert.deepEqual(await saved(1), [made])
})

test("Grab's own record is never overwritten, and the driver gets it", async () => {
  const months = [{ month: '2026-11', earnings_usd: 777 }]
  await db.query(`insert into hosting.grab_driver_records (phone, grab_driver_id, months_on_grab, trips_per_month, rating, monthly_earnings) values ($1, $2, 33, 205, 4.7, $3)`, [phone(7), 'REAL-' + run, JSON.stringify(months)])
  const driver = browser()
  await driver('POST', '/driver/signup', signUp(7))
  const d = await seen(7)
  assert.deepEqual([d.grab_driver_id, d.months_on_grab, d.trips_per_month, d.rating, d.monthly_earnings, d.is_practice], ['REAL-' + run, 33, 205, 4.7, months, false])
  const { profile } = await driver('GET', '/driver')
  assert.equal(profile.grabDriverId, 'REAL-' + run)
  assert.deepEqual([profile.record.grabMonths, profile.record.rating, profile.record.avgMonthly], [33, 4.7, 777])
  // What partners get: a real record is not marked, a made-up one is
  const v = await driver('GET', '/driver')
  const offer = v.offers.find((o) => o.rent)
  if (!offer) return // an empty test database: run server.test.mjs on it first
  const practice = browser()
  await practice('POST', '/driver/login', { login: signUp(1).phone, password: 'driver-pass-1' })
  for (const who of [driver, practice]) await who('POST', '/driver/apply', { plan: 'rent', modelId: offer.modelId, consent: true })
  const { applications } = await grab('GET', '/partner')
  const of = (n) => applications.find((a) => a.driver.phone === phone(n)).income_report.practice
  assert.equal(of(7), false)
  assert.equal(of(1), true)
})

test('drivers from when staff checked them do not wait any more', async () => {
  for (const [n, status] of [[9, 'pending'], [6, 'sent_back']]) {
    const driver = browser()
    await driver('POST', '/driver/signup', signUp(n))
    await db.query(`update hosting.driver_profiles set status = $2, note = 'Fix it' where account_id = (select id from hosting.accounts where login = $1)`, [phone(n), status])
    const { profile } = await driver('GET', '/driver')
    assert.ok(profile.grabDriverId && profile.record, status)
    assert.equal((await seen(n)).grab_driver_id, profile.grabDriverId)
  }
})

test("a driver whose Grab ID is someone else's gets no record, and the others still do", async () => {
  await db.query(`with made as (insert into hosting.accounts (role, login, name, password_hash) values ('driver', $1, 'Old', 'x:x') returning id)
    insert into hosting.driver_profiles (account_id, area, vehicle, status, grab_driver_id) select id, 'x', 'moto', 'verified', $2 from made`, [phone(5), 'TAKEN-' + run])
  await db.query(`insert into hosting.grab_driver_records (phone, grab_driver_id, months_on_grab, trips_per_month, rating, monthly_earnings) values ($1, $2, 33, 205, 4.7, '[]')`, [phone(2), 'TAKEN-' + run])
  const [clash, fine] = [browser(), browser()]
  await clash('POST', '/driver/signup', signUp(2))
  await fine('POST', '/driver/signup', signUp(3))
  assert.equal((await clash('GET', '/driver')).profile.record, null)
  assert.ok((await fine('GET', '/driver')).profile.record)
})
