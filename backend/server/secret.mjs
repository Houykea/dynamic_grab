// The one secret of this server. It is kept outside the database, so a copy of the database alone opens nothing.
import { createHash, hkdfSync, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const SECRET_FILE = process.env.SECRET_FILE ?? new URL('../.data/secret', import.meta.url).pathname

/** Made once and kept in a file. SECRET is for hosts that lose files on a restart. */
function secret() {
  if (process.env.SECRET) return createHash('sha256').update(process.env.SECRET).digest()
  if (!existsSync(SECRET_FILE)) {
    mkdirSync(dirname(SECRET_FILE), { recursive: true })
    writeFileSync(SECRET_FILE, randomBytes(32).toString('hex'), { mode: 0o600 })
  }
  return Buffer.from(readFileSync(SECRET_FILE, 'utf8').trim(), 'hex')
}
/** Seals the partners' API keys. */
export const SECRET = secret()
/** Signs the sign-in tokens (JWT). */
export const JWT_KEY = Buffer.from(hkdfSync('sha256', SECRET, '', 'sign-in', 32))
