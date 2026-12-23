/**
 * Grab staff: the pages under Partners (the list itself is in Admin.tsx).
 *   /partner/app/partners/new   register a partner and get the invite link (one step)
 *   /partner/app/partners/:id   one partner; go-live review when they asked for it
 */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { linkTo, navigate } from '../../partner-web-portal/src/router'
import { usePortal } from '../../partner-web-portal/src/store'
import { TYPE_LABEL, day, initialsOf } from '../../partner-web-portal/src/data'
import type { Partner } from '../../partner-web-portal/src/data'
import {
  REG_DOCS, STATUS_LABEL, STATUS_TONE, allPassed, checksOf, inviteLink, logTo, newInvite, passedCount, statusOf,
} from '../../partner-web-portal/src/onboard'
import type { ApiPartnerType } from '../../partner-web-portal/src/onboard'
import { Badge, Icon } from '../../partner-web-portal/src/ui'
import { useApi } from '../../partner-web-portal/src/useApi'
import type { ApiMe, EvModel, List, LoanProduct } from '../../partner-web-portal/src/api'
import { EvModelsTable, LoanProductsTable } from '../../partner-web-portal/src/sections/Catalog'
import { ErrorLine } from '../../partner-web-portal/src/sections/ApiUi'
import { TableSkeleton } from '../../partner-web-portal/src/sections/Skeleton'

const BASE = '/partner/app/partners'

export const StatusPill = ({ p }: { p: Partner }) => {
  const s = statusOf(p)
  return <Badge tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Badge>
}

export const Progress = ({ p }: { p: Partner }) => {
  const n = passedCount(p)
  const all = checksOf(p).length
  return (
    <div className="ob-bar" role="img" aria-label={`${n} of ${all} tests passed`}>
      <span style={{ width: `${all ? Math.round((100 * n) / all) : 0}%` }} />
    </div>
  )
}

const Back = () => (
  <a className="ob-back" {...linkTo(BASE)}>
    ← Partners
  </a>
)

/* ---------------- register (one step) ---------------- */
export function RegisterPartner() {
  const { mutate, me } = usePortal()
  const [type, setType] = useState<ApiPartnerType>('bank')
  const [f, setF] = useState({ company: '', contact: '', email: '', phone: '' })
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.company.trim() || !f.contact.trim() || !/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Fill in the company name, contact person and email.')
    const now = new Date()
    const invite = newInvite(now)
    const name = f.company.trim()
    const id = 'p-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + invite.token.slice(0, 4)
    mutate((db) => {
      const p: Partner = {
        id, name, type, initials: initialsOf(name), since: now.toISOString().slice(0, 10), contact: f.contact.trim(), email: f.email.trim(),
        phone: f.phone.trim() || undefined, status: 'invited', invite,
      }
      logTo(p, me!.name, `Registered ${name} and created an invite for ${p.email}.`)
      db.partners.push(p)
    }, `${name} added`)
    navigate(BASE + '/' + id)
  }

  return (
    <div className="ob-narrow">
      <Back />
      <form className="ob-card-lg" onSubmit={submit} noValidate>
        <div>
          <h1>Add a partner</h1>
          <p className="ob-sub">They get a link to join.</p>
        </div>
        <fieldset className="ob-seg">
          <legend>Partner type</legend>
          <div>
            {(['bank', 'oem'] as const).map((t) => (
              <label key={t} className={type === t ? 'on' : ''}>
                <input type="radio" name="ptype" checked={type === t} onChange={() => setType(t)} />
                {TYPE_LABEL[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="gp-field">
          <span>Company name</span>
          <input value={f.company} onChange={set('company')} placeholder="Company name" />
        </label>
        <label className="gp-field">
          <span>Contact person</span>
          <input value={f.contact} onChange={set('contact')} placeholder="Full name" />
        </label>
        <label className="gp-field">
          <span>Work email</span>
          <input type="email" value={f.email} onChange={set('email')} placeholder="name@company.com" />
          <small>The link is for this address. It works for 7 days.</small>
        </label>
        <label className="gp-field">
          <span>Phone (optional)</span>
          <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+855" />
        </label>
        <details className="ob-details">
          <summary>
            Papers needed <span>· needed before they start</span>
          </summary>
          <p>{REG_DOCS[type].join(', ')}.</p>
        </details>
        {err && <p className="gp-error">{err}</p>}
        <button className="gp-btn ob-wide">Add partner</button>
      </form>
    </div>
  )
}

/** The partner's own loan products or EV models, read from the API. */
function ApiOffer({ p }: { p: Partner }) {
  const bank = p.type === 'bank'
  const path = bank ? '/v1/loan-products' : '/v1/ev-models'
  const me = useApi<ApiMe>('/v1/me', p.id)
  const list = useApi<List<LoanProduct | EvModel>>(path, p.id)
  const id = me.data?.partner.id
  const own = list.data?.data.filter((r) => ('bank_id' in r ? r.bank_id : r.maker_id) === id)
  return (
    <div className="ax-stack">
      <ErrorLine>{list.error ?? me.error}</ErrorLine>
      {(list.loading || me.loading) && <TableSkeleton rows={1} />}
      {id && own && !own.length && <p className="ob-empty">{bank ? 'No loan offers yet.' : 'No EV models yet.'}</p>}
      {id && !!own?.length && (bank ? <LoanProductsTable rows={own as LoanProduct[]} /> : <EvModelsTable rows={own as EvModel[]} />)}
    </div>
  )
}

/* ---------------- one partner / go-live review ---------------- */
export function PartnerReview({ p }: { p: Partner }) {
  const { mutate, me, toast, api } = usePortal()
  const [note, setNote] = useState('')
  const s = statusOf(p)
  const upd = (fn: (x: Partner) => void, msg: string) => mutate((db) => fn(db.partners.find((x) => x.id === p.id)!), msg)

  const approve = () =>
    upd((x) => {
      x.status = 'live'
      x.goLive = { ...x.goLive, decidedAt: new Date().toISOString(), note: undefined }
      logTo(x, me!.name, 'Let them start.')
    }, `${p.name} can start now.`)

  const sendBack = () => {
    if (!note.trim()) return
    upd((x) => {
      x.status = 'sandbox'
      x.goLive = { decidedAt: new Date().toISOString(), note: note.trim() }
      logTo(x, me!.name, `Sent back: ${note.trim()}`)
    }, `Sent back to ${p.name}`)
    setNote('')
  }

  const resend = () =>
    upd((x) => {
      x.invite = newInvite()
      logTo(x, me!.name, `Created a new invite for ${x.email}.`)
    }, 'New link made. The old one stops working.')

  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast('Link copied'), () => toast(t))
  const title = s === 'golive_requested' ? `${p.name} wants to start` : s === 'invited' ? `${p.name} is invited` : s === 'live' ? `${p.name} is working with Grab` : `${p.name} is testing`

  return (
    <>
      <Back />
      <div className="ob-head">
        <div>
          <h1>{title}</h1>
          <p>
            {TYPE_LABEL[p.type]} · contact {p.contact}, {p.email}
          </p>
        </div>
        <StatusPill p={p} />
      </div>

      <div className="ob-split">
        <div className="ob-stack">
          {s === 'invited' && p.invite ? (
            <section className="ob-panel">
              <div className="ob-panel-head">
                <h2>Invite</h2>
                {p.invite.email && <Badge tone={p.invite.email === 'sent' ? 'green' : 'red'}>{p.invite.email === 'sent' ? 'Email sent' : 'Email not sent'}</Badge>}
              </div>
              <p className="ob-sub">
                {p.invite.email === 'sent' ? `We sent this link to ${p.email}.` : `Copy this link and send it to ${p.email}.`} It works until {day(p.invite.expires)}.
              </p>
              <code className="ob-code">{inviteLink(p.invite.token)}</code>
              <div className="ob-row">
                <button className="gp-btn small outline" onClick={() => copy(inviteLink(p.invite!.token))}>
                  <Icon name="copy" size={15} /> Copy link
                </button>
                <button className="gp-btn small outline" onClick={resend}>
                  {p.invite.email ? 'Send a new link' : 'New link'}
                </button>
                <a className="gp-btn small" href={'/partner/invite/' + p.invite.token} target="_blank" rel="noopener">
                  Open invite
                </a>
              </div>
            </section>
          ) : (
            <>
              <section className="ob-panel">
                <div className="ob-panel-head">
                  <h2>Tests</h2>
                  <Badge tone={allPassed(p) ? 'green' : 'grey'}>
                    {passedCount(p)} of {checksOf(p).length} passed
                  </Badge>
                </div>
                <ul className="ob-checks two">
                  {checksOf(p).map((c) => (
                    <li key={c.id} className={p.checks?.[c.id] ? 'ok' : ''}>
                      <span className="ob-tick">{p.checks?.[c.id] && <Icon name="check" size={13} />}</span>
                      {c.label}
                    </li>
                  ))}
                </ul>
              </section>
              <section className="ob-panel">
                <h2>What drivers will see</h2>
                {api.ready(p.id) ? (
                  <ApiOffer p={p} />
                ) : (
                  <p className="ob-empty">Not available right now.</p>
                )}
              </section>
            </>
          )}
        </div>

        <aside className="ob-stack">
          {s === 'golive_requested' && (
            <section className="ob-panel">
              <h2>Decision</h2>
              <button className="gp-btn ob-wide" disabled={!allPassed(p)} onClick={approve}>
                Let them start
              </button>
              <p className="ob-sub">Drivers will see {p.name} and can send requests.</p>
              <hr />
              <label className="gp-field">
                <span>Something to fix? Write it here</span>
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please add the fee for car loans" />
              </label>
              <button className="gp-btn outline ob-wide" disabled={!note.trim()} onClick={sendBack}>
                Send back
              </button>
            </section>
          )}
          {s === 'sandbox' && (
            <section className="ob-panel">
              <h2>Waiting for the partner</h2>
              <Progress p={p} />
              <p className="ob-sub">They ask you when all tests are done.</p>
              {p.goLive?.note && <p className="ob-sub">Last sent back: “{p.goLive.note}”</p>}
            </section>
          )}
          {s === 'live' && (
            <section className="ob-panel">
              <h2>Live</h2>
              <p className="ob-sub">Since {day(p.goLive?.decidedAt ?? p.since)}. Drivers can see their offers.</p>
              {p.type === 'bank' ? (
                <a className="gp-btn ob-wide" {...linkTo('/partner/app/drivers?leg=bank')}>
                  See {p.name}'s loan requests
                </a>
              ) : (
                <a className="gp-btn outline ob-wide" {...linkTo('/partner/app/drivers?leg=maker')}>
                  See drivers waiting for {p.name}'s EVs
                </a>
              )}
            </section>
          )}
          {s === 'invited' && (
            <section className="ob-panel">
              <h2>What happens next</h2>
              <ol className="ob-list">
                <li>They open the link</li>
                <li>They run the tests</li>
                <li>They ask to start, and you check</li>
              </ol>
            </section>
          )}
        </aside>
      </div>
    </>
  )
}
