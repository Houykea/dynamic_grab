// Runs the partner API and its Postgres on this computer, without Docker:  npm run api
//
//   Postgres  localhost:5434, database "evp"  (its own server; any other Postgres is left alone)
//   API       http://localhost:3000/v1/docs
//
// The first run creates the database and its demo data. Settings (all optional):
//   PARTNER_DB_DIR   where the database files live (default: ../partner-db/data, next to this project)
//   PARTNER_DB_PORT  the port of that Postgres (default: 5434)
//   PG_BIN           the folder with initdb and pg_ctl (default: the newest installed Postgres)
//   DATABASE_URL     use a database that is already running instead
//   PORTAL_URL       where the driver app's requests are (default: http://localhost:5180/api/db)
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = dirname(fileURLToPath(import.meta.url))
const NEST = join(ROOT, 'partner-api', 'nest')
const DATA = resolve(process.env.PARTNER_DB_DIR ?? join(ROOT, '..', 'partner-db', 'data'))
const DB_PORT = Number(process.env.PARTNER_DB_PORT ?? 5434)
const server = 'postgres://postgres:postgres@localhost:' + DB_PORT
const DB_URL = process.env.DATABASE_URL ?? server + '/evp'
const PORT = Number(process.env.PORT ?? 3000)

const fail = (msg) => {
  console.error(msg)
  process.exit(1)
}
if (!existsSync(join(NEST, 'node_modules'))) fail('Install the API first:  cd partner-api/nest && npm ci && npm run build')
if (!existsSync(join(NEST, 'dist', 'main.js'))) fail('Build the API first:  cd partner-api/nest && npm run build')
const pg = createRequire(join(NEST, 'package.json'))('pg')

async function withDb(url, work) {
  const db = new pg.Client({ connectionString: url })
  await db.connect()
  try {
    return await work(db)
  } finally {
    await db.end()
  }
}
const reachable = (url) => withDb(url, () => true).catch(() => false)

function pgTool(name) {
  let bin = process.env.PG_BIN
  if (!bin && process.platform === 'win32') {
    const base = 'C:/Program Files/PostgreSQL'
    const newest = existsSync(base) && readdirSync(base).sort((a, b) => Number(b) - Number(a))[0]
    if (newest) bin = join(base, newest, 'bin')
  }
  return bin ? join(bin, name) : name
}
function run(name, args) {
  const r = spawnSync(pgTool(name), args, { stdio: ['ignore', 'ignore', 'inherit'] })
  if (r.error || r.status) fail(`${name} failed. Is Postgres installed? Set PG_BIN to its bin folder.`)
}

if (!process.env.DATABASE_URL) {
  if (!existsSync(DATA)) {
    console.log('Creating a Postgres server in ' + DATA)
    mkdirSync(dirname(DATA), { recursive: true })
    const pw = join(dirname(DATA), 'pw.tmp')
    writeFileSync(pw, 'postgres')
    run('initdb', ['-D', DATA, '-U', 'postgres', '--pwfile=' + pw, '-A', 'scram-sha-256', '-E', 'UTF8', '--locale=C'])
    rmSync(pw)
    appendFileSync(join(DATA, 'postgresql.conf'), `\nport = ${DB_PORT}\nlisten_addresses = 'localhost'\n`)
  }
  if (!(await reachable(server + '/postgres'))) run('pg_ctl', ['-D', DATA, '-l', join(dirname(DATA), 'server.log'), '-w', 'start'])
  await withDb(server + '/postgres', async (db) => {
    const { rowCount } = await db.query("select 1 from pg_database where datname = 'evp'")
    if (rowCount) return
    console.log('Creating the database "evp" with its demo data')
    await db.query('create database evp')
    await withDb(DB_URL, async (evp) => {
      for (const f of ['local_test_1_supabase_stubs', 'ev_pathway_schema']) await evp.query(readFileSync(join(ROOT, 'partner-api/database', f + '.sql'), 'utf8'))
      // New enum values must be saved before the rest of this file uses them, so those lines run one by one
      const steps = readFileSync(join(ROOT, 'partner-api/database/ev_pathway_rent_and_steps.sql'), 'utf8')
      const at = steps.search(/^begin;/m)
      for (const line of steps.slice(0, at).match(/^alter type.*;/gm)) await evp.query(line)
      await evp.query(steps.slice(at))
    })
    const seeded = spawnSync(process.execPath, [join(NEST, 'scripts/demo-seed.mjs')], { env: { ...process.env, DATABASE_URL: DB_URL }, stdio: ['ignore', 'ignore', 'inherit'] })
    if (seeded.status) fail('The demo data could not be added.')
  })
  // The driver app's tables (rent to buy, trade-in, payments). Safe to run again, so older databases get them too.
  await withDb(DB_URL, (evp) => evp.query(readFileSync(join(ROOT, 'partner-api/database/ev_pathway_driver_side.sql'), 'utf8')))
}

process.env.DATABASE_URL = DB_URL
// Picks up loan and rent requests from the driver app, through the website's /api/db
process.env.PORTAL_URL ??= 'http://localhost:5180/api/db'
const { createApp } = await import(pathToFileURL(join(NEST, 'dist', 'main.js')).href)
const app = await createApp()
await app.listen(PORT, '127.0.0.1')
const { host, pathname } = new URL(DB_URL)
console.log(`Partner API  http://localhost:${PORT}/v1/docs\nPostgres     ${host}, database ${pathname.slice(1)}\nCtrl+C stops the API. The database keeps running.`)
