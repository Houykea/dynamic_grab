// Accounts and sign-in, for drivers, banks, EV makers and Grab staff.
//
// Drivers sign in with their phone number, everyone else with their work email.
// A sign-in is a short-lived JWT plus a refresh token. Passwords are kept as scrypt hashes and refresh tokens as SHA-256 hashes, so the database never has a usable secret.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { createRequire } from 'node:module'
import { promisify } from 'node:util'
import { Problem, q, transaction } from './db.mjs'
import { JWT_KEY } from './secret.mjs'

const jwt = createRequire(new URL('../api/package.json', import.meta.url))('jsonwebtoken')

const hashOf = promisify(scrypt)
const sha = (s) => createHash('sha256').update(s).digest('hex')
const DAYS = { driver: 60, partner: 7, grab: 1 } // how long a sign-in lasts
// The driver app and the portal share an address, so each keeps its own sign-in in the same browser
const cookieOf = (role) => (role === 'driver' ? 'grabev_driver' : 'grabev_session')
const cookieFor = (req) => cookieOf(/^\/api\/driver\b/.test(req.url) ? 'driver' : 'portal')

export async function createAccountTables() {
  await q(`
    create schema if not exists hosting;
    create table if not exists hosting.accounts (
      id            uuid primary key default gen_random_uuid(),
      role          text not null check (role in ('driver', 'partner', 'grab')),
      login         text not null unique,       -- phone (+855...) or email in lower case
      name          text not null,
      password_hash text not null,
      partner_id    text,                       -- the portal's partner id, for a bank or EV maker
      disabled_at   timestamptz,
      last_sign_in  timestamptz,
      created_at    timestamptz not null default now(),
      check ((role = 'partner') = (partner_id is not null))
    );
    create table if not exists hosting.sessions (
      token_hash text primary key,
      account_id uuid not null references hosting.accounts (id) on delete cascade,
      expires_at timestamptz not null
    );
    -- What the driver typed at sign-up, and the Grab record that Grab staff add when they check it
    create table if not exists hosting.driver_profiles (
      account_id       uuid primary key references hosting.accounts (id) on delete cascade,
      grab_driver_id   text unique,             -- Grab staff fill it in when they approve the driver
      area             text not null,
      vehicle          text not null check (vehicle in ('tuktuk', 'moto', 'car')),
      status           text not null default 'new' check (status in ('new', 'pending', 'verified', 'sent_back')), -- new: has not asked Grab for the check yet
      note             text,                    -- why Grab sent it back
      months_on_grab   int,
      trips_per_month  int,
      rating           numeric(2,1),
      monthly_earnings jsonb,                   -- [{"month": "2026-07", "earnings_usd": 560}, ...]
      checked_by       text,
      checked_at       timestamptz,
      created_at       timestamptz not null default now()
    );
    -- Databases from before staff filled it in: drivers used to type it at sign-up. Safe to repeat, and saved IDs stay
    alter table hosting.driver_profiles alter column grab_driver_id drop not null;
    -- Databases from when a sign-up went straight to Grab: 'new' is allowed now, and new sign-ups start with it. Drivers already there keep their status
    alter table hosting.driver_profiles alter column status set default 'new';
    do $$ begin
      if not exists (select 1 from pg_constraint where conrelid = 'hosting.driver_profiles'::regclass and conname = 'driver_profiles_status_check' and pg_get_constraintdef(oid) like '%''new''%') then
        alter table hosting.driver_profiles drop constraint if exists driver_profiles_status_check;
        alter table hosting.driver_profiles add constraint driver_profiles_status_check check (status in ('new', 'pending', 'verified', 'sent_back'));
      end if;
    end $$;`)
  await q(`delete from hosting.sessions where expires_at < now()`)
}

/* ---------------- passwords ---------------- */
async function hashPassword(password) {
  const salt = randomBytes(16)
  return salt.toString('hex') + ':' + (await hashOf(password, salt, 64)).toString('hex')
}
async function samePassword(password, saved) {
  const [salt, hash] = saved.split(':')
  return timingSafeEqual(await hashOf(password, Buffer.from(salt, 'hex'), 64), Buffer.from(hash, 'hex'))
}
// Checked when the account does not exist, so the answer takes the same time
const NOBODY = await hashPassword(randomBytes(16).toString('hex'))

function goodPassword(password) {
  if (typeof password !== 'string' || password.length < 8) throw new Problem('Use a password of 8 characters or more.')
  if (password.length > 200) throw new Problem('This password is too long.')
  return password
}
/** Easy to read out on the phone: no 0/O or 1/l. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'
const temporaryPassword = () => Array.from(randomBytes(12), (b) => LETTERS[b % LETTERS.length]).join('').replace(/(.{4})(?=.)/g, '$1-')

/* ---------------- what people type ---------------- */
export function text(value, what, max = 120) {
  const s = typeof value === 'string' ? value.trim() : ''
  if (!s) throw new Problem(`Fill in ${what}.`)
  if (s.length > max) throw new Problem(`Use at most ${max} characters for ${what}.`)
  return s
}
/** "012 345 678" and "+855 12 345 678" are the same phone. */
export function phoneOf(value) {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^855/, '').replace(/^0/, '')
  if (!/^[1-9]\d{7,8}$/.test(digits)) throw new Problem('Enter a Cambodian phone number, for example 012 345 678.')
  return '+855' + digits
}
export function emailOf(value) {
  const s = String(value ?? '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || s.length > 200) throw new Problem('Enter a correct email.')
  return s
}

/* ---------------- too many wrong passwords ---------------- */
const MINUTES = 15
const wrong = new Map() // login -> times of the wrong passwords
function mayTry(login) {
  const now = Date.now()
  for (const [k, times] of wrong) if (now - times.at(-1) > MINUTES * 60_000) wrong.delete(k)
  if ((wrong.get(login) ?? []).filter((t) => now - t < MINUTES * 60_000).length >= 8)
    throw new Problem(`Too many wrong passwords. Try again in ${MINUTES} minutes.`, { status: 429 })
}

/* ---------------- accounts ---------------- */
const taken = (e, message) => {
  throw e.code === '23505' ? new Problem(message) : e
}
export async function createAccount({ role, login, name, password, partnerId = null }, sql = q) {
  const [a] = await sql(
    `insert into hosting.accounts (role, login, name, password_hash, partner_id) values ($1, $2, $3, $4, $5) returning id, role, login, name, partner_id`,
    [role, login, name, await hashPassword(goodPassword(password)), partnerId],
  ).catch((e) => taken(e, role === 'driver' ? 'This phone number already has an account. Sign in instead.' : 'This email already has an account.'))
  return a
}
export const anyGrabAccount = async () => (await q(`select 1 from hosting.accounts where role = 'grab' limit 1`)).length > 0

export async function signUpDriver(m) {
  const login = phoneOf(m.phone)
  const name = text(m.name, 'your name')
  const area = text(m.area, 'where you drive')
  const vehicle = vehicleOf(m.vehicle)
  return transaction(async (sql) => {
    const a = await createAccount({ role: 'driver', login, name, password: m.password }, sql)
    await sql(`insert into hosting.driver_profiles (account_id, area, vehicle) values ($1, $2, $3)`, [a.id, area, vehicle])
    return a
  })
}
function grabIdOf(value) {
  const id = text(value, 'the Grab driver ID', 40).toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9-]*$/.test(id) || id.startsWith('SANDBOX')) throw new Problem('Check the Grab driver ID: letters, numbers and dashes only.')
  return id
}
const vehicleOf = (v) => {
  if (!['tuktuk', 'moto', 'car'].includes(v)) throw new Problem('Choose your vehicle.')
  return v
}
/** The driver asks Grab to check them: from now on they are on the list Grab staff work through. Safe to repeat. */
export const askForCheck = (accountId) => q(`update hosting.driver_profiles set status = 'pending' where account_id = $1 and status = 'new'`, [accountId])

/** Grab sent the details back: the driver corrects them and they wait for Grab again. A driver who has not asked yet stays that way. */
export async function resendProfile(accountId, m) {
  const name = text(m.name, 'your name')
  await transaction(async (sql) => {
    const [row] = await sql(
      `update hosting.driver_profiles set area = $2, vehicle = $3, status = case when status = 'new' then 'new' else 'pending' end, note = null
        where account_id = $1 and status <> 'verified' returning account_id`,
      [accountId, text(m.area, 'where you drive'), vehicleOf(m.vehicle)],
    )
    if (!row) throw new Problem('Grab has already checked your account.')
    await sql(`update hosting.accounts set name = $2 where id = $1`, [accountId, name])
  })
  endJwts(accountId) // the name is in them
}

export async function signIn({ login: typed, password }, roles) {
  const login = roles.includes('driver') ? phoneOf(typed) : emailOf(typed)
  mayTry(login)
  // Noted before the password is checked, so many tries at the same time count too
  wrong.set(login, [...(wrong.get(login) ?? []), Date.now()].slice(-20))
  const [a] = await q(`select * from hosting.accounts where login = $1 and role = any($2)`, [login, roles])
  const ok = await samePassword(String(password ?? ''), a?.password_hash ?? NOBODY)
  if (!a || !ok) throw new Problem(roles.includes('driver') ? 'Wrong phone number or password.' : 'Wrong email or password.', { status: 401 })
  if (a.disabled_at) throw new Problem('This account is switched off. Contact Grab.', { status: 403 })
  wrong.delete(login)
  await q(`update hosting.accounts set last_sign_in = now() where id = $1`, [a.id])
  return a
}

export async function changePassword(accountId, { current, password }, keepToken) {
  const [a] = await q(`select login, password_hash from hosting.accounts where id = $1`, [accountId])
  mayTry(a.login)
  wrong.set(a.login, [...(wrong.get(a.login) ?? []), Date.now()].slice(-20))
  if (!(await samePassword(String(current ?? ''), a.password_hash))) throw new Problem('Your current password is wrong.')
  wrong.delete(a.login)
  await q(`update hosting.accounts set password_hash = $2 where id = $1`, [accountId, await hashPassword(goodPassword(password))])
  // Signs out every other device
  await q(`delete from hosting.sessions where account_id = $1 and token_hash <> $2`, [accountId, sha(keepToken ?? '')])
  endJwts(accountId)
}

/* ---------------- sign-in tokens ---------------- */
// Two HttpOnly cookies. The JWT says who is signed in and is checked without the database, for 15 minutes.
// The long-lived refresh token is in hosting.sessions. It gets the next JWT, and deleting it signs the device out.
const JWT_MINUTES = 15
const started = Date.now()
const renewAfter = new Map() // account id -> JWTs made before this time no longer count

/** Something about this account changed: its JWTs stop now, and each device needs its refresh token for a new one. */
function endJwts(accountId) {
  const now = Date.now()
  for (const [id, time] of renewAfter) if (now - time > JWT_MINUTES * 60_000) renewAfter.delete(id)
  renewAfter.set(accountId, now)
}
function cookieValue(req, name) {
  const found = (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(name + '='))
  return found?.slice(name.length + 1)
}
export const refreshTokenOf = (req) => cookieValue(req, cookieFor(req))
const jwtCookie = (name) => name + '_jwt'
const secure = () => (/^https:/.test(process.env.PUBLIC_URL ?? '') ? '; Secure' : '')
const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure()}`

function newJwt(a, madeAt) {
  const claims = { role: a.role, login: a.login, name: a.name, partner_id: a.partner_id, made_at: madeAt }
  return jwt.sign(claims, JWT_KEY, { algorithm: 'HS256', subject: a.id, expiresIn: JWT_MINUTES * 60 })
}
/** The account in a JWT that still counts, or null. */
function readJwt(token) {
  try {
    const { sub: id, role, login, name, partner_id, made_at } = jwt.verify(token, JWT_KEY, { algorithms: ['HS256'] })
    // JWTs from before a restart are renewed too, because renewAfter is only in memory
    return made_at > (renewAfter.get(id) ?? started) ? { id, role, login, name, partner_id } : null
  } catch {
    return null // expired, or not ours
  }
}

export async function openSession(account, res) {
  const madeAt = Date.now()
  const token = randomBytes(32).toString('hex')
  const days = DAYS[account.role]
  await q(`insert into hosting.sessions (token_hash, account_id, expires_at) values ($1, $2, now() + make_interval(days => $3))`, [sha(token), account.id, days])
  const name = cookieOf(account.role)
  res.setHeader('Set-Cookie', [cookie(name, token, days * 86400), cookie(jwtCookie(name), newJwt(account, madeAt), JWT_MINUTES * 60)])
}
export async function closeSession(req, res) {
  const token = refreshTokenOf(req)
  const [s] = token ? await q(`delete from hosting.sessions where token_hash = $1 returning account_id`, [sha(token)]) : []
  if (s) endJwts(s.account_id)
  const name = cookieFor(req)
  res.setHeader('Set-Cookie', [cookie(name, '', 0), cookie(jwtCookie(name), '', 0)])
}
/** Who is signed in on this request, or null. Without a JWT that counts, the refresh token gets a new one. */
export async function whoIs(req, res) {
  const name = cookieFor(req)
  const signedIn = readJwt(cookieValue(req, jwtCookie(name)))
  if (signedIn) return signedIn
  const token = refreshTokenOf(req)
  if (!token) return null
  const madeAt = Date.now() // before the database is read, so a change made meanwhile still ends this JWT
  const [a] = await q(
    `select a.id, a.role, a.login, a.name, a.partner_id from hosting.sessions s join hosting.accounts a on a.id = s.account_id
      where s.token_hash = $1 and s.expires_at > now() and a.disabled_at is null`,
    [sha(token)],
  )
  if (!a) return null
  res.setHeader('Set-Cookie', cookie(jwtCookie(name), newJwt(a, madeAt), JWT_MINUTES * 60))
  return a
}

/* ---------------- what Grab staff do ---------------- */
export const listAccounts = () =>
  q(`select id, role, login, name, partner_id, disabled_at, last_sign_in, created_at from hosting.accounts where role <> 'driver' order by role, created_at`)

export const listDrivers = () =>
  q(`select a.id, a.name, a.login as phone, a.disabled_at, a.created_at, p.grab_driver_id, p.area, p.vehicle, p.status, p.note, p.months_on_grab, p.trips_per_month,
       p.rating::float8 as rating, p.monthly_earnings, p.checked_by, p.checked_at
     from hosting.accounts a join hosting.driver_profiles p on p.account_id = a.id order by (p.status = 'pending') desc, a.created_at desc`)
export const pendingDrivers = async () => (await q(`select count(*)::int as n from hosting.driver_profiles where status = 'pending'`))[0].n

/** A sign-in for a partner's team or for Grab staff. The password is shown once, to pass on. */
export async function addAccount({ partnerId, name, email }, partners) {
  const p = partners.find((x) => x.id === partnerId)
  if (!p) throw new Problem('Choose a company.')
  const password = temporaryPassword()
  const grab = p.type === 'admin'
  const a = await createAccount({ role: grab ? 'grab' : 'partner', login: emailOf(email), name: text(name, 'the name'), password, partnerId: grab ? null : p.id })
  return { login: a.login, password }
}
export async function resetPassword({ id }) {
  const password = temporaryPassword()
  const [a] = await q(`update hosting.accounts set password_hash = $2 where id = $1 returning login`, [id, await hashPassword(password)])
  if (!a) throw new Problem('This account does not exist.')
  await q(`delete from hosting.sessions where account_id = $1`, [id])
  endJwts(id)
  wrong.delete(a.login)
  return { login: a.login, password }
}
export async function switchAccount({ id, off }, me) {
  if (id === me.id) throw new Problem('You cannot switch off your own account.')
  await q(`update hosting.accounts set disabled_at = case when $2 then now() end where id = $1`, [id, !!off])
  if (off) await q(`delete from hosting.sessions where account_id = $1`, [id])
  endJwts(id)
}

/**
 * Grab found the driver in its records, by phone number: from now on they can apply. Safe to repeat, to update the record.
 * The driver ID is set with the first approval and then stays, because the driver's requests are saved under it.
 */
export async function verifyDriver(m, me) {
  const whole = (v, what, max) => {
    const n = v === '' || v === null ? NaN : Number(v)
    if (!Number.isInteger(n) || n < 0 || n > max) throw new Problem(`Enter ${what} as a whole number.`)
    return n
  }
  const [driver] = await q(`select status, grab_driver_id from hosting.driver_profiles where account_id = $1`, [m.id])
  if (!driver) throw new Problem('This driver does not exist.')
  if (driver.status === 'new') throw new Problem('This driver has not asked for the check yet.')
  const grabId = driver.status === 'verified' ? driver.grab_driver_id : grabIdOf(m.grabDriverId ?? driver.grab_driver_id)
  const months = whole(m.months, 'the months on Grab', 600)
  const trips = whole(m.trips, 'the trips a month', 5000)
  const rating = m.rating === '' || m.rating === null ? NaN : Number(m.rating)
  if (!(rating >= 0 && rating <= 5)) throw new Problem('Enter a rating from 0 to 5.')
  const earnings = Array.isArray(m.monthly) ? m.monthly : []
  if (!earnings.length || earnings.length > 6) throw new Problem('Enter the earnings of at least one month.')
  for (const x of earnings) if (!/^\d{4}-\d{2}$/.test(x?.month) || !(Number(x.earnings_usd) > 0 && Number(x.earnings_usd) < 100_000)) throw new Problem('Enter the earnings of each month in USD.')
  const [row] = await q(
    `update hosting.driver_profiles set status = 'verified', note = null, months_on_grab = $2, trips_per_month = $3, rating = $4, monthly_earnings = $5, checked_by = $6, checked_at = now(),
       grab_driver_id = case when status = 'verified' then grab_driver_id else $7 end
      where account_id = $1 returning account_id`,
    [m.id, months, trips, Math.floor(rating * 10) / 10, JSON.stringify(earnings.map((x) => ({ month: x.month, earnings_usd: Number(x.earnings_usd) }))), me.name, grabId],
  ).catch((e) => taken(e, 'Another driver already has this Grab driver ID.'))
  if (!row) throw new Problem('This driver does not exist.')
}
export async function sendBackDriver({ id, note }, me) {
  const [row] = await q(
    `update hosting.driver_profiles set status = 'sent_back', note = $2, checked_by = $3, checked_at = now() where account_id = $1 and status = 'pending' returning account_id`,
    [id, text(note, 'a note for the driver', 300), me.name],
  )
  if (!row) throw new Problem('This driver was already checked.')
}
