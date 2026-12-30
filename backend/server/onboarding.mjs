// Registering the way Grab's own driver app does it: name and phone, an optional referral code, then a 6-digit SMS code.
// The same SMS code logs a returning driver in. Drivers made before this still sign in with their password.
//
// There is no text-message provider yet. With OTP_DEMO=1 the code is printed in the server log and sent back to the app,
// which shows it in its test panel. Without OTP_DEMO, asking for a code is refused, so a real server never gives codes away.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { Problem, q, transaction } from './db.mjs'
import { createAccount, phoneOf, text, vehicleOf } from './accounts.mjs'

const CODE_MINUTES = 5
const RESEND_SECONDS = 30
const TRIES = 5

/** Easy to read out: no 0/O or 1/I. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newReferralCode = () => 'GRAB-' + Array.from(randomBytes(6), (b) => LETTERS[b % LETTERS.length]).join('')

export async function createOnboardingTables() {
  await q(`
    create table if not exists hosting.referral_codes (
      code       text primary key,
      note       text,
      max_uses   int not null default 100,
      uses       int not null default 0,
      created_at timestamptz not null default now()
    );
    alter table hosting.driver_profiles add column if not exists referral_code text;`)
  const [any] = await q(`select 1 from hosting.referral_codes limit 1`)
  if (!any) {
    const code = newReferralCode()
    await q(`insert into hosting.referral_codes (code, note) values ($1, 'Made at the first start')`, [code])
    console.log(`Referral code for new drivers: ${code}`)
  }
}

/* ---------------- SMS codes ---------------- */
const sent = new Map() // phone -> { code, at, expires, tries }
const demo = () => process.env.OTP_DEMO === '1'
const masked = (phone) => '*'.repeat(7) + phone.slice(-4)

function sendCode(phone) {
  const now = Date.now()
  for (const [k, v] of sent) if (v.expires < now) sent.delete(k)
  const before = sent.get(phone)
  if (before && now - before.at < RESEND_SECONDS * 1000)
    throw new Problem(`Wait ${Math.ceil((RESEND_SECONDS * 1000 - (now - before.at)) / 1000)} seconds before asking for a new code.`, { status: 429 })
  if (!demo()) throw new Problem('Text messages are not set up on this server yet.', { status: 503 })
  const code = String(randomInt(1_000_000)).padStart(6, '0')
  sent.set(phone, { code, at: now, expires: now + CODE_MINUTES * 60_000, tries: 0 })
  console.log(`[demo] SMS code for ${phone}: ${code}`)
  return { sentTo: masked(phone), resendIn: RESEND_SECONDS, demoCode: code }
}

function checkCode(phone, typed) {
  const c = sent.get(phone)
  if (!c || c.expires < Date.now()) throw new Problem('This code has expired. Ask for a new one.')
  if (++c.tries > TRIES) {
    sent.delete(phone)
    throw new Problem('Too many wrong codes. Ask for a new one.', { status: 429 })
  }
  const a = Buffer.from(String(typed ?? '').padEnd(6))
  const b = Buffer.from(c.code)
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Problem('That code is not right. Check it and try again.')
  sent.delete(phone)
}

/* ---------------- registering ---------------- */
async function referralOf(value) {
  const code = String(value ?? '').trim().toUpperCase()
  if (!code) return null
  const [r] = await q(`select code from hosting.referral_codes where code = $1 and uses < max_uses`, [code])
  if (!r) throw new Problem('This referral code is not valid.')
  return r.code
}

/** What the form says, checked the same way when the code is asked for and when it is used. */
async function checkForm(m) {
  const phone = phoneOf(m.phone)
  const first = text(m.firstName, 'your first name', 60)
  const last = typeof m.lastName === 'string' ? m.lastName.trim().slice(0, 60) : ''
  const city = text(m.city, 'your city', 60)
  const vehicle = vehicleOf(m.vehicle ?? 'tuktuk') // an older app does not ask
  if (m.agreed !== true) throw new Problem('Agree to the Privacy Notice and the Terms to continue.')
  const [taken] = await q(`select 1 from hosting.accounts where login = $1`, [phone])
  if (taken) throw new Problem('This phone number already has an account. Log in instead.', { status: 409 }) // the app logs them in instead
  return { phone, name: `${first} ${last}`.trim(), city, vehicle, referral: await referralOf(m.referralCode) }
}

export async function startRegistration(m) {
  return sendCode((await checkForm(m)).phone)
}

export async function finishRegistration(m) {
  const f = await checkForm(m)
  checkCode(f.phone, m.code)
  return transaction(async (sql) => {
    // Nobody types this password: the driver signs in with a code from now on
    const a = await createAccount({ role: 'driver', login: f.phone, name: f.name, password: randomBytes(24).toString('hex') }, sql)
    if (f.referral) {
      const [used] = await sql(`update hosting.referral_codes set uses = uses + 1 where code = $1 and uses < max_uses returning code`, [f.referral])
      if (!used) throw new Problem('This referral code is not valid.')
    }
    await sql(`insert into hosting.driver_profiles (account_id, area, vehicle, referral_code) values ($1, $2, $3, $4)`, [a.id, f.city, f.vehicle, f.referral])
    return a
  })
}

/* ---------------- logging in with a code ---------------- */
export async function startLogin(m) {
  const phone = phoneOf(m.phone)
  const [a] = await q(`select 1 from hosting.accounts where login = $1 and role = 'driver' and disabled_at is null`, [phone])
  if (!a) {
    // A real server answers the same either way, so nobody can find out who has an account
    if (demo()) throw new Problem('No driver account has this phone number. Register first.')
    return { sentTo: masked(phone), resendIn: RESEND_SECONDS }
  }
  return sendCode(phone)
}

export async function finishLogin(m) {
  const phone = phoneOf(m.phone)
  checkCode(phone, m.code)
  const [a] = await q(`select * from hosting.accounts where login = $1 and role = 'driver'`, [phone])
  if (!a) throw new Problem('That code is not right. Check it and try again.')
  if (a.disabled_at) throw new Problem('This account is switched off. Contact Grab.', { status: 403 })
  await q(`update hosting.accounts set last_sign_in = now() where id = $1`, [a.id])
  return a
}
