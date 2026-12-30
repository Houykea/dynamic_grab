// Photos of the driver's papers for a loan. The driver sends them; only the bank of that loan can open them.
import { Problem, q, transaction } from './db.mjs'
import { typeOf } from './offer-files.mjs'

export const BIGGEST_PHOTO = 8_000_000
const MOST = 12

export async function createPaperTable() {
  await q(`create table if not exists hosting.driver_papers (
    id             uuid primary key default gen_random_uuid(),
    application_id uuid not null references applications (id) on delete cascade,
    slot           text not null,               -- for example id-front
    type           text not null,
    bytes          bytea not null,
    added_at       timestamptz not null default now(),
    unique (application_id, slot)
  )`)
}

/** A new photo for the same place replaces the old one. */
export const addPaper = (account, request, slot, bytes) =>
  transaction(async (sql) => {
    if (!/^[a-z-]{1,30}$/.test(slot ?? '')) throw new Problem('This photo has no place.')
    const type = typeOf(bytes)
    if (!type.startsWith('image/')) throw new Problem('Choose a photo.')
    const [a] = await sql(
      `select a.id from applications a join drivers d on d.id = a.driver_id join hosting.driver_profiles p on p.grab_driver_id = d.grab_driver_id
        where a.id::text = $1 and p.account_id = $2 and a.plan = 'loan' and not a.is_test
          and a.status in ('sent_to_bank', 'bank_review', 'approved', 'ordered') for update of a`,
      [request, account.id],
    )
    if (!a) throw new Problem('You cannot add photos to this request.')
    const [{ n }] = await sql(`select count(*)::int as n from hosting.driver_papers where application_id = $1 and slot <> $2`, [a.id, slot])
    if (n >= MOST) throw new Problem('There are too many photos.')
    await sql(
      `insert into hosting.driver_papers (application_id, slot, type, bytes) values ($1, $2, $3, $4)
       on conflict (application_id, slot) do update set type = excluded.type, bytes = excluded.bytes, added_at = now()`,
      [a.id, slot, type, bytes],
    )
    return {}
  })

// The bank of the loan, while the driver's consent stands and the request is not rejected or cancelled
const FOR_BANK = `from hosting.driver_papers f join applications a on a.id = f.application_id join loan_products l on l.id = a.loan_product_id
  join partners p on p.id = l.bank_id
  where p.licence_no = 'PORTAL-' || $1 and a.status not in ('rejected', 'cancelled') and exists (select 1 from consents c where c.application_id = a.id and c.revoked_at is null)`

export const listPapers = (me, application) => q(`select f.id, f.slot ${FOR_BANK} and a.id::text = $2 order by f.slot`, [me.partner_id, application])

export async function openPaper(me, id, res) {
  const [f] = await q(`select f.type, f.bytes ${FOR_BANK} and f.id::text = $2`, [me.partner_id, id])
  if (!f) throw new Problem('This photo is not here any more.', { status: 404 })
  res.setHeader('Content-Type', f.type)
  res.setHeader('Content-Disposition', 'inline')
  return f.bytes
}
