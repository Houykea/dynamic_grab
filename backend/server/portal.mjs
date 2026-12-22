// What the partner portal keeps about partners: who Grab registered, invites, sandbox checks and go-live.
// (Applications, loan products and EV models are in the partner API's own tables.)
//
// The portal sends its whole copy with the version it started from. The server takes only what that account may change.
import { Problem, q, transaction } from './db.mjs'
import { mailReady, sendInvite } from './mail.mjs'
import { savePartners } from './partners.mjs'

const now = () => new Date().toISOString()

export async function createPortalTable(first) {
  await q(`create table if not exists hosting.portal_state (id int primary key check (id = 1), rev int not null, db jsonb not null, saved_at timestamptz not null default now())`)
  await q(`insert into hosting.portal_state (id, rev, db) values (1, 1, $1) on conflict do nothing`, [JSON.stringify(first)])
}
export const readPortal = async (sql = q, lock = '') => (await sql(`select rev, db from hosting.portal_state where id = 1 ${lock}`))[0]

/** Changes the saved data while nobody else can. `change` returns the new data, or null to leave it. */
async function change(work) {
  const after = await transaction(async (sql) => {
    const { rev, db } = await readPortal(sql, 'for update')
    const next = await work(db, rev)
    if (!next) return { rev, db }
    await sql(`update hosting.portal_state set rev = rev + 1, db = $1, saved_at = now() where id = 1`, [JSON.stringify(next)])
    return { rev: rev + 1, db: next }
  })
  await savePartners(after.db.partners)
  return after
}

/** The data this account may see: Grab everything, a partner its own record and the names of those it works with, not its rivals. */
export function visible(db, account) {
  if (account.role === 'grab') return db
  const type = db.partners.find((p) => p.id === account.partner_id)?.type
  return {
    ...db,
    partners: db.partners.filter((p) => p.id === account.partner_id || p.type !== type).map((p) => (p.id === account.partner_id ? { ...p, invite: undefined } : { id: p.id, name: p.name, type: p.type, initials: p.initials, since: p.since, contact: '', email: '' })),
  }
}

/** The only parts of its own record a partner changes itself, in the portal's "API connection" page. */
function partnerChange(mine, sent, account) {
  const next = structuredClone(mine)
  if (typeof sent.webhookUrl === 'string' && /^https:\/\/\S{1,500}$/.test(sent.webhookUrl)) next.webhookUrl = sent.webhookUrl
  if ((mine.status ?? 'live') !== 'sandbox') return next
  const log = (text) => (next.log = [...(next.log ?? []), { at: now(), by: account.name, text }])
  for (const id of Object.keys(sent.checks ?? {}))
    if (/^[a-z_]{1,20}$/.test(id) && !next.checks?.[id]) {
      next.checks = { ...next.checks, [id]: now() }
      log(`Sandbox check passed: ${id}.`)
    }
  if (sent.status === 'golive_requested') {
    next.status = 'golive_requested'
    next.goLive = { requestedAt: now() }
    log('Asked for go-live.')
  }
  return next
}

/** Saves what the portal sent. Returns null when someone else changed the data first. */
export async function writePortal(account, { baseRev, db: sent }) {
  if (!Array.isArray(sent?.partners)) throw new Problem('Nothing to save.', { status: 400 })
  let late = false
  let invites = []
  let after = await change((db, rev) => {
    if (baseRev !== rev) {
      late = true
      return null
    }
    if (account.role === 'grab') {
      // Grab changes partners, but none can disappear this way
      const gone = db.partners.some((p) => !sent.partners.some((x) => x?.id === p.id))
      const odd = sent.partners.some((p) => !/^p-[a-z0-9-]{1,60}$/.test(p?.id) || !['bank', 'oem', 'admin'].includes(p.type) || !p.name)
      if (gone || odd) throw new Problem('This change is not allowed.', { status: 400 })
      const old = new Set(db.partners.map((p) => p.invite?.token))
      invites = sent.partners.filter((p) => p.status === 'invited' && p.invite?.token && !old.has(p.invite.token))
      return { ...db, partners: sent.partners }
    }
    const theirs = sent.partners.find((p) => p?.id === account.partner_id)
    if (!theirs) return null
    return { ...db, partners: db.partners.map((p) => (p.id === account.partner_id ? partnerChange(p, theirs, account) : p)) }
  })
  if (mailReady) for (const p of invites) after = await emailInvite(p)
  return { late, rev: after.rev, db: visible(after.db, account) }
}

/* ---------------- invites ---------------- */
const invited = (db, token) => (typeof token === 'string' && token.length >= 10 ? db.partners.find((p) => p.invite?.token === token) : undefined)
export async function readInvite(token) {
  const p = invited((await readPortal()).db, token)
  if (!p) return { state: 'unknown' }
  const state = p.invite.acceptedAt ? 'accepted' : new Date(p.invite.expires) < new Date() ? 'expired' : 'open'
  return state === 'open' ? { state, name: p.name, type: p.type, contact: p.contact, email: p.email, expires: p.invite.expires } : { state }
}
/** Emails a new invite, and keeps whether it went out so Grab staff see it. */
async function emailInvite(p) {
  const sent = await sendInvite(p)
  return change((db) => {
    const now = db.partners.find((x) => x.invite?.token === p.invite.token)
    if (!now) return null // there is a newer invite already
    now.invite.email = sent ? 'sent' : 'failed'
    return db
  })
}
/** The partner opens its account: it joins the sandbox and gets a test key. `open` makes the account. */
export async function acceptInvite(token, open) {
  let account
  await change(async (db) => {
    const p = invited(db, token)
    if (!p || p.invite.acceptedAt || new Date(p.invite.expires) < new Date()) throw new Problem('This link does not work any more. Ask Grab for a new one.')
    account = await open(p)
    p.invite.acceptedAt = now()
    p.status = 'sandbox'
    p.log = [...(p.log ?? []), { at: now(), by: account.name, text: 'Accepted the invite and got a sandbox key.' }]
    return db
  })
  return account
}
