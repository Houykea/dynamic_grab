// The driver's day in the app: trips, wallet, charging, bookings and chats. Grab has no service behind these,
// so the app works them out and the server keeps them. The amounts are not real money.
import { Problem, q } from './db.mjs'

// What the app may keep, and the kind of each
const FIELDS = {
  online: 'boolean', auto: 'boolean', booked: 'array', txns: 'array', sent: 'object', charge: 'object', wallets: 'object',
  interest: 'array', trips: 'array', rideIdx: 'number', driverPos: 'array', lastRide: 'object', layers: 'object',
  chargePlace: 'string', repairAsked: 'boolean', added: 'object',
}
const kindOf = (v) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v)

export async function createActivityTable() {
  await q(`create table if not exists hosting.driver_activity (
    account_id uuid primary key references hosting.accounts (id) on delete cascade,
    state      jsonb not null,
    updated_at timestamptz not null default now()
  )`)
}

export async function readActivity(account) {
  const [row] = await q(`select state from hosting.driver_activity where account_id = $1`, [account.id])
  return { state: row?.state ?? null }
}

/** `state: null` starts the driver's day again. */
export async function saveActivity(account, { state }) {
  if (state === null) {
    await q(`delete from hosting.driver_activity where account_id = $1`, [account.id])
    return {}
  }
  if (kindOf(state) !== 'object') throw new Problem('This cannot be saved.')
  const known = Object.entries(state).filter(([key, value]) => Object.hasOwn(FIELDS, key) && kindOf(value) === FIELDS[key])
  const text = JSON.stringify(Object.fromEntries(known))
  if (text.length > 200_000) throw new Problem('There is too much to save.')
  await q(
    `insert into hosting.driver_activity (account_id, state) values ($1, $2)
     on conflict (account_id) do update set state = excluded.state, updated_at = now()`,
    [account.id, text],
  )
  return {}
}
