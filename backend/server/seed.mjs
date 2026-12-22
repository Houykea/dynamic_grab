// The first start of an empty database: the partners Grab starts with and what they offer. No drivers and no applications.
// Partners change their own products, prices and stock in the portal afterwards.
import { q, transaction } from './db.mjs'

const PARTNERS = [
  { id: 'p-grab', name: 'Grab EV Partnerships', type: 'admin', initials: 'G', contact: 'Partnership team', email: '' },
  { id: 'p-aba', name: 'ABA Bank', type: 'bank', initials: 'ABA', contact: 'EV loans desk', email: '' },
  { id: 'p-byd', name: 'BYD', type: 'oem', initials: 'BYD', contact: 'Fleet sales', email: '' },
  { id: 'p-oinion', name: 'Oinion', type: 'oem', initials: 'OI', contact: 'Partner team', email: '' },
]
const LOANS = [
  ['p-aba', 'EV Tuk-tuk Smart Loan', 7, 9, [24, 36, 48], 6000, 6, 4.6, 10, 2, ['tuktuk', 'moto']],
  ['p-aba', 'EV Car Loan', 7, 10, [36, 48, 60], 40000, 12, 4.7, 20, 5, ['car']],
]
const MODELS = [
  // name, type, price, range, battery, rent a day, rent to buy a day, months, trial days, deposit, stock
  ['p-oinion', 'Oinion EV tuk-tuk', 'tuktuk', 4800, 120, 7.2, 5, 6.2, 30, 7, 0, 14],
  ['p-oinion', 'Oinion EV moto', 'moto', 2100, 90, 3.6, 2.5, 3.1, 24, 7, 0, 22],
  ['p-byd', 'BYD Dolphin', 'car', 24900, 340, 44.9, 22, 17.5, 60, 3, 500, 5],
  ['p-byd', 'BYD Atto 3', 'car', 32900, 410, 60.5, null, null, null, 0, 0, 3],
]

export const firstPortal = () => {
  const since = new Date().toISOString().slice(0, 10)
  return { version: 7, partners: PARTNERS.map((p) => ({ ...p, since })) }
}

/** The Grab team is recorded as the one who registers drivers and approves partners. */
export async function ensureStaff() {
  await transaction(async (sql) => {
    if ((await sql(`select 1 from profiles where role = 'grab_staff' limit 1`)).length) return
    const [user] = await sql(`insert into auth.users (id) values (gen_random_uuid()) returning id`)
    await sql(`insert into profiles (user_id, role, full_name) values ($1, 'grab_staff', 'Grab EV team')`, [user.id])
  })
}

export async function seedCatalog() {
  const id = Object.fromEntries((await q(`select id, licence_no from partners`)).map((p) => [p.licence_no.replace('PORTAL-', ''), p.id]))
  await transaction(async (sql) => {
    if ((await sql(`select 1 from loan_products union all select 1 from ev_models limit 1`)).length) return
    for (const [bank, name, min, max, months, most, grab, rating, down, days, types] of LOANS)
      await sql(
        `insert into loan_products (bank_id, name, rate_min_pct, rate_max_pct, term_months, max_amount_usd, min_months_on_grab, min_rating, down_payment_pct, answer_days, vehicle_types, documents_needed)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, '{national_id,family_book,driver_licence}')`,
        [id[bank], name, min, max, months, most, grab, rating, down, days, types],
      )
    for (const [maker, name, type, price, range, battery, rent, rtb, months, trial, deposit, stock] of MODELS)
      await sql(
        `insert into ev_models (maker_id, model_name, vehicle_type, price_usd, range_km, battery_kwh, rent_per_day_usd, rtb_per_day_usd, rtb_months, trial_days, deposit_usd, stock, battery_warranty_months)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 96)`,
        [id[maker], name, type, price, range, battery, rent, rtb, months, trial, deposit, stock],
      )
  })
}
