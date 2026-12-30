// Gets a Postgres database ready: the tables, and the changes made since. Safe to run on every start.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const pg = createRequire(new URL('../api/package.json', import.meta.url))('pg')
const sql = (name) => readFileSync(new URL(name + '.sql', import.meta.url), 'utf8')

/** Supabase signs its databases with its own certificate, so the connection is checked against that one. */
export function withCertificate(url) {
  const u = new URL(url)
  if (!/\.supabase\.(com|co)$/.test(u.hostname) || u.searchParams.has('sslmode')) return url
  u.searchParams.set('sslmode', 'verify-full')
  u.searchParams.set('sslrootcert', fileURLToPath(new URL('supabase-ca.crt', import.meta.url)))
  return u.href
}

export async function prepareDatabase(url) {
  const db = new pg.Client({ connectionString: url })
  await db.connect()
  try {
    const { rows } = await db.query(`select to_regclass('public.applications') is null as empty, to_regclass('auth.users') is null as plain`)
    if (rows[0].empty) {
      console.log('Creating the tables')
      if (rows[0].plain) await db.query(sql('auth_stubs'))
      await db.query(sql('ev_pathway_schema'))
      // New enum values must be saved before the rest of this file uses them, so those lines run one by one
      const steps = sql('ev_pathway_rent_and_steps')
      const at = steps.search(/^begin;/m)
      for (const line of steps.slice(0, at).match(/^alter type.*;/gm)) await db.query(line)
      await db.query(steps.slice(at))
    }
    // Safe to run again, so older databases get them too
    await db.query(sql('ev_pathway_driver_side'))
    await db.query(sql('ev_pathway_catalog_terms'))
    await db.query(sql('ev_pathway_payments'))
    await db.query(sql('ev_pathway_ended'))
    await db.query(sql('ev_pathway_signed'))
    await db.query(sql('ev_pathway_bank_terms'))
    await db.query(sql('ev_pathway_lock'))
  } finally {
    await db.end()
  }
}

// node database/prepare.mjs --test: an empty database with the API tests' data (see backend/README.md)
if (process.argv[2] === '--test') {
  const url = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/evp_test'
  if (!/_test$/.test(new URL(url).pathname)) throw new Error('This empties the database, so its name must end in _test.')
  const db = new pg.Client({ connectionString: url })
  await db.connect()
  await db.query('drop schema if exists public cascade; create schema public; drop schema if exists auth cascade')
  await db.end()
  await prepareDatabase(url)
  const again = new pg.Client({ connectionString: url })
  await again.connect()
  await again.query(sql('test_seed'))
  await again.end()
}
