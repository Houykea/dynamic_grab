// Images and PDFs that a bank or EV maker adds to its own offers. Only that partner and Grab staff can open them.
import { Problem, q, transaction } from './db.mjs'

export const BIGGEST = 10_000_000
const MOST = 10 // for each offer: the files are in the database

export async function createFileTable() {
  await q(`create table if not exists hosting.offer_files (
    id              uuid primary key default gen_random_uuid(),
    loan_product_id uuid references loan_products (id) on delete cascade,
    ev_model_id     uuid references ev_models (id) on delete cascade,
    name            text not null,
    type            text not null,
    size            int not null,
    bytes           bytea not null,
    added_by        text not null,
    added_at        timestamptz not null default now(),
    check (num_nonnulls(loan_product_id, ev_model_id) = 1)
  )`)
  await q(`create index if not exists offer_files_loan on hosting.offer_files (loan_product_id)`)
  await q(`create index if not exists offer_files_ev on hosting.offer_files (ev_model_id)`)
}

/** What a file really is, from its first bytes. Its name and the browser can say anything. */
export function typeOf(bytes) {
  const starts = (hex, at = 0) => bytes.subarray(at, at + hex.length / 2).toString('hex') === hex
  if (starts('ffd8ff')) return 'image/jpeg'
  if (starts('89504e470d0a1a0a')) return 'image/png'
  if (starts('52494646') && starts('57454250', 8)) return 'image/webp'
  if (bytes.subarray(0, 1024).includes('%PDF-')) return 'application/pdf'
  throw new Problem('Choose a PDF, JPG, PNG or WebP.')
}
/** The name comes in a header, so it is sent like a part of a web address. */
function nameOf(header) {
  let name = ''
  try {
    name = decodeURIComponent(header ?? '')
  } catch {
    // not a name we can read
  }
  return [...name.replace(/\p{Cc}/gu, '').trim()].slice(0, 200).join('') || 'File'
}

const FROM = `from hosting.offer_files f left join loan_products l on l.id = f.loan_product_id left join ev_models m on m.id = f.ev_model_id
  join partners p on p.id = coalesce(l.bank_id, m.maker_id)`
/** Grab staff see every partner's files, a partner only its own. */
const MAY_SEE = `($1::text is null or p.licence_no = $1)`
const licenceOf = (me) => (me.role === 'grab' ? null : 'PORTAL-' + me.partner_id)
const INFO = `f.id, coalesce(f.loan_product_id, f.ev_model_id) as offer_id, f.name, f.type, f.size`

export const listFiles = (me) => q(`select ${INFO} ${FROM} where ${MAY_SEE} order by f.added_at, f.id`, [licenceOf(me)])

export async function openFile(me, id, res) {
  const [f] = await q(`select f.name, f.type, f.bytes ${FROM} where ${MAY_SEE} and f.id::text = $2`, [licenceOf(me), id])
  if (!f) throw new Problem('This file is not here any more.', { status: 404 })
  res.setHeader('Content-Type', f.type)
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}`)
  return f.bytes
}

export const addFile = (me, offer, name, bytes) =>
  transaction(async (sql) => {
    const type = typeOf(bytes)
    const own = (table, owner) =>
      // Locked, so files sent at the same moment are counted one by one
      sql(`select o.id from ${table} o join partners p on p.id = o.${owner} where o.id::text = $1 and p.licence_no = $2 for update of o`, [offer, licenceOf(me)])
    const [loan] = await own('loan_products', 'bank_id')
    const [ev] = loan ? [] : await own('ev_models', 'maker_id')
    if (!loan && !ev) throw new Problem('This offer is not yours.', { status: 404 })
    const [{ n }] = await sql(`select count(*)::int as n from hosting.offer_files where coalesce(loan_product_id, ev_model_id) = $1`, [offer])
    if (n >= MOST) throw new Problem(`An offer can have ${MOST} files. Remove one first.`)
    const [f] = await sql(
      `insert into hosting.offer_files as f (loan_product_id, ev_model_id, name, type, size, bytes, added_by) values ($1, $2, $3, $4, $5, $6, $7) returning ${INFO}`,
      [loan?.id ?? null, ev?.id ?? null, nameOf(name), type, bytes.length, bytes, me.login],
    )
    return f
  })

/** Removing a file that is already gone is fine. */
export const removeFile = (me, id) => q(`delete from hosting.offer_files where id in (select f.id ${FROM} where ${MAY_SEE} and f.id::text = $2)`, [licenceOf(me), String(id)])
