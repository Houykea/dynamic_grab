// What Grab knows about its drivers: months, trips, rating and earnings, found by phone number.
//
// hosting.grab_driver_records stands in for Grab's own system, which this site is not connected to. With a real
// connection, save what Grab answers here with is_practice = false. A record that is here is never overwritten.
import { createHash } from 'node:crypto'
import { q } from './db.mjs'

export const createRecordTable = () =>
  q(`create table if not exists hosting.grab_driver_records (
      phone            text primary key,        -- +855..., the same as the driver's sign-in
      grab_driver_id   text not null unique,
      months_on_grab   int not null check (months_on_grab >= 0),
      trips_per_month  int not null check (trips_per_month >= 0),
      rating           numeric(2,1) not null check (rating between 0 and 5),
      monthly_earnings jsonb not null,          -- the last 6 full months, oldest first: [{"month": "2026-07", "earnings_usd": 460}, ...]
      is_practice      boolean not null default false, -- made up here, not from Grab
      created_at       timestamptz not null default now()
    )`)

/** The last 6 full months, oldest first. */
const lastMonths = () => {
  const now = new Date()
  return Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6 + i, 1)).toISOString().slice(0, 7))
}

/** A made-up record that looks like a working driver's. The same phone number always gives the same numbers. */
export function practiceRecord(phone, attempt = 0) {
  const bytes = createHash('sha256').update(`grab-record:${phone}`).digest()
  const from = (i, low, high) => low + (bytes[i] % (high - low + 1))
  const id = createHash('sha256').update(`grab-id:${phone}:${attempt}`).digest().readUInt32BE(0)
  const usual = from(0, 410, 490)
  return {
    grabDriverId: `KH-${100_000 + (id % 900_000)}`,
    months: from(1, 12, 60),
    trips: from(2, 150, 230),
    rating: from(3, 45, 49) / 10,
    monthly: lastMonths().map((month, i) => ({ month, earnings_usd: usual + from(4 + i, -30, 30) })),
  }
}

/** Every new driver gets a practice record, unless Grab's record is already here. Safe to repeat. */
async function fillMissingRecords() {
  const missing = () =>
    q(`select a.login as phone from hosting.accounts a join hosting.driver_profiles p on p.account_id = a.id
        where p.status <> 'verified' and not exists (select 1 from hosting.grab_driver_records r where r.phone = a.login)`)
  // Another try only when a driver ID is already someone else's
  for (let attempt = 0, left = await missing(); left.length && attempt < 20; attempt++, left = await missing())
    for (const { phone } of left) {
      const r = practiceRecord(phone, attempt)
      await q(
        `insert into hosting.grab_driver_records (phone, grab_driver_id, months_on_grab, trips_per_month, rating, monthly_earnings, is_practice)
         select $1, $2, $3, $4, $5, $6, true
          where not exists (select 1 from hosting.driver_profiles where grab_driver_id = $2) and not exists (select 1 from drivers where grab_driver_id = $2)
         on conflict do nothing`,
        [phone, r.grabDriverId, r.months, r.trips, r.rating, JSON.stringify(r.monthly)],
      )
    }
}

/** Nobody checks new drivers by hand: each one gets their Grab record at once and can apply. Safe to repeat. */
export async function approveDrivers() {
  await fillMissingRecords()
  for (const { account_id } of await q(`select account_id from hosting.driver_profiles where status <> 'verified'`))
    await q(
      `update hosting.driver_profiles p set status = 'verified', note = null, grab_driver_id = r.grab_driver_id, months_on_grab = r.months_on_grab, trips_per_month = r.trips_per_month,
         rating = r.rating, monthly_earnings = r.monthly_earnings, is_practice = r.is_practice, checked_by = 'Automatic', checked_at = now()
        from hosting.accounts a join hosting.grab_driver_records r on r.phone = a.login
        where p.account_id = $1 and a.id = p.account_id and p.status <> 'verified'`,
      [account_id],
    ).catch((e) => {
      if (e.code !== '23505') throw e
      console.error(`Driver account ${account_id} has no record: another driver already has this Grab driver ID.`)
    })
}
