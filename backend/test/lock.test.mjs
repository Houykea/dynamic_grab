// The database is closed to everyone but the server.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { after, before, test } from 'node:test'

const pg = createRequire(new URL('../api/package.json', import.meta.url))('pg')
const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
const rows = async (sql) => (await db.query(sql)).rows
before(() => db.connect())
after(() => db.end())

test('Supabase web API: no table, view, sequence or function of ours is open', async () => {
  const tables = await rows(`select schemaname || '.' || tablename as name, rowsecurity from pg_tables where schemaname in ('public', 'hosting')`)
  assert.ok(tables.some((t) => t.name === 'hosting.accounts') && tables.some((t) => t.name === 'public.applications'))
  assert.deepEqual(tables.filter((t) => !t.rowsecurity), [], 'row level security is on everywhere')
  assert.deepEqual(await rows(`select table_schema, table_name, grantee, privilege_type from information_schema.role_table_grants
    where table_schema in ('public', 'hosting') and grantee in ('anon', 'authenticated', 'PUBLIC')`), [])
  assert.deepEqual(await rows(`select c.relname from pg_class c, unnest(array['anon', 'authenticated']) r
    where c.relkind = 'S' and c.relnamespace in ('public'::regnamespace, 'hosting'::regnamespace) and has_sequence_privilege(r, c.oid, 'usage, select, update')`), [])
  // Functions that come with a Postgres extension only make ids; they are not ours
  assert.deepEqual(await rows(`select p.proname from pg_proc p, unnest(array['anon', 'authenticated']) r
    where p.pronamespace in ('public'::regnamespace, 'hosting'::regnamespace) and has_function_privilege(r, p.oid, 'execute')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`), [])
  for (const role of ['anon', 'authenticated']) assert.equal((await rows(`select has_schema_privilege('${role}', 'hosting', 'usage') as open`))[0].open, false)
})

test('a table made later starts closed', async () => {
  await db.query('begin')
  try {
    await db.query('create table public.later (id serial primary key); create table hosting.later (id serial primary key)')
    assert.deepEqual(await rows(`select table_schema from information_schema.role_table_grants where table_name = 'later' and grantee in ('anon', 'authenticated')`), [])
  } finally {
    await db.query('rollback')
  }
})
