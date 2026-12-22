// The first start of an empty database: only the Grab team. Banks and EV makers join by invite and enter their own offers.
import { q, transaction } from './db.mjs'

export const firstPortal = () => ({
  version: 7,
  partners: [{ id: 'p-grab', name: 'Grab EV Partnerships', type: 'admin', initials: 'G', contact: 'Partnership team', email: '', since: new Date().toISOString().slice(0, 10) }],
})

/** The Grab team is recorded as the one who registers drivers and approves partners. */
export async function ensureStaff() {
  await transaction(async (sql) => {
    if ((await sql(`select 1 from profiles where role = 'grab_staff' limit 1`)).length) return
    const [user] = await sql(`insert into auth.users (id) values (gen_random_uuid()) returning id`)
    await sql(`insert into profiles (user_id, role, full_name) values ($1, 'grab_staff', 'Grab EV team')`, [user.id])
  })
}
