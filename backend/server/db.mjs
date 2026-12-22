// One Postgres connection pool for everything in hosting/.
import { createRequire } from 'node:module'

const pg = createRequire(new URL('../api/package.json', import.meta.url))('pg')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 8 })
pool.on('error', (e) => console.error('Database:', e.message)) // the next query connects again

export const q = async (text, values) => (await pool.query(text, values)).rows

export async function transaction(work) {
  const c = await pool.connect()
  try {
    await c.query('begin')
    const out = await work(async (text, values) => (await c.query(text, values)).rows)
    await c.query('commit')
    return out
  } catch (e) {
    await c.query('rollback').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}

/** Something the person can fix: `message` is shown to them. */
export class Problem extends Error {
  constructor(message, { status = 422, code } = {}) {
    super(message)
    this.status = status
    this.code = code
  }
}
