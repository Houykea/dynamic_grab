/**
 * Grab staff: partner onboarding.
 *   /partner/app/onboarding       board: Invited → In sandbox → Go-live requested → Live
 *   /partner/app/onboarding/new   register a partner and get the invite link (one step)
 *   /partner/app/onboarding/:id   one partner; go-live review when they asked for it
 */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { linkTo, navigate, usePath } from '../../router'
import { usePortal } from '../store'
import { TYPE_LABEL, day, initialsOf } from '../data'
import type { Partner } from '../data'
import {
  REG_DOCS, STATUS_LABEL, STATUS_TONE, allPassed, checksOf, inviteLink, isApiType, logTo, newInvite, newKey, passedCount, statusOf,
} from '../onboard'
import type { ApiPartnerType, PartnerStatus } from '../onboard'
import { Badge, Icon, SampleButton } from '../ui'
import { useApi } from '../useApi'
import type { ApiMe, EvModel, List, LoanProduct } from '../api'
import { EvModelsTable, LoanProductsTable } from './Catalog'
import { ErrorLine } from './ApiUi'
import { TableSkeleton } from './Skeleton'

const BASE = '/partner/app/onboarding'

export function AdminOnboarding() {
  const { db } = usePortal()
  const sub = usePath().split('/')[4]
  if (sub === 'new') return <RegisterPartner />
  const p = sub && db.partners.find((x) => x.id === sub)
  if (p) return <PartnerReview p={p} />
  return <OnboardingBoard />
}

export const StatusPill = ({ p }: { p: Partner }) => {
  const s = statusOf(p)
  return <Badge tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Badge>
}

export const Progress = ({ p }: { p: Partner }) => {
  const n = passedCount(p)
  const all = checksOf(p).length
  return (
    <div className="ob-bar" role="img" aria-label={`${n} of ${all} checks passed`}>
      <span style={{ width: `${all ? Math.round((100 * n) / all) : 0}%` }} />
    </div>
  )
}

const Back = () => (
  <a className="ob-back" {...linkTo(BASE)}>
    ← Onboarding
  </a>
)

/* ---------------- board ---------------- */
const COLUMNS: { id: PartnerStatus; title: string; sub: string }[] = [
  { id: 'invited', title: 'Invited', sub: 'Waiting for the partner to sign in' },
  { id: 'sandbox', title: 'In sandbox', sub: 'Testing with a test key' },
  { id: 'golive_requested', title: 'Go-live requested', sub: 'Needs your review' },
  { id: 'live', title: 'Live', sub: 'Production key issued' },
]

function OnboardingBoard() {
  const { db } = usePortal()
  const partners = db.partners.filter((p) => isApiType(p.type))
  const waiting = partners.filter((p) => statusOf(p) === 'golive_requested')

  const line = (p: Partner) => {
    const s = statusOf(p)
    if (s === 'invited') return `Invited ${day(p.invite?.sentAt ?? p.since)}, not accepted yet`
    if (s === 'sandbox') return `${passedCount(p)} of ${checksOf(p).length} checks passed`
    if (s === 'golive_requested') return `${passedCount(p)} of ${checksOf(p).length} checks passed · asked ${day(p.goLive?.requestedAt ?? p.since)}`
    return `Live since ${day(p.goLive?.decidedAt ?? p.since)}`
  }

  return (
    <>
      <div className="ob-head">
        <div>
          <h1>Partner onboarding</h1>
          <p>Grab registers each bank and EV maker. They connect through the API.</p>
        </div>
        <a className="gp-btn" {...linkTo(BASE + '/new')}>
          <Icon name="plus" size={17} /> Register partner
        </a>
      </div>

      {waiting.length > 0 && (
        <div className="ob-alert" role="status">
          <span>
            <b>{waiting[0].name}</b> passed all sandbox checks and wants to go live.
            {waiting.length > 1 && ` ${waiting.length - 1} more waiting.`}
          </span>
          <a className="gp-btn outline" {...linkTo(BASE + '/' + waiting[0].id)}>
            Review request
          </a>
        </div>
      )}

      <div className="ob-board">
        {COLUMNS.map((c) => {
          const list = partners.filter((p) => statusOf(p) === c.id)
          return (
            <section key={c.id} className={'ob-col' + (c.id === 'golive_requested' ? ' hot' : '')} aria-label={c.title}>
              <header>
                <h2>
                  {c.title} <span>{list.length}</span>
                </h2>
                <p>{c.sub}</p>
              </header>
              {list.map((p) => (
                <a key={p.id} className="ob-card" {...linkTo(BASE + '/' + p.id)}>
                  <span className="ob-card-top">
                    <b>{p.name}</b>
                    <small>{TYPE_LABEL[p.type]}</small>
                  </span>
                  <span className="ob-card-line">{line(p)}</span>
                  {(c.id === 'sandbox' || c.id === 'golive_requested') && <Progress p={p} />}
                  {c.id === 'golive_requested' && <span className="gp-btn small ob-card-btn">Review</span>}
                </a>
              ))}
              {!list.length && <p className="ob-empty">None</p>}
            </section>
          )
        })}
      </div>
    </>
  )
}

/* ---------------- register (one step) ---------------- */
const SAMPLE: Record<ApiPartnerType, { company: string; contact: string; email: string; phone: string }> = {
  bank: { company: 'Mekong Sample Bank', contact: 'Sreyneang Lim', email: 'sreyneang@mekongbank.example', phone: '+855 23 555 010' },
  oem: { company: 'Angkor Sample Motors', contact: 'Rithy Keo', email: 'rithy@angkormotors.example', phone: '+855 23 555 020' },
}

function RegisterPartner() {
  const { mutate, me } = usePortal()
  const [type, setType] = useState<ApiPartnerType>('bank')
  const [f, setF] = useState({ company: '', contact: '', email: '', phone: '' })
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.company.trim() || !f.contact.trim() || !/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Fill in the company name, contact person and a valid work email.')
    const now = new Date()
    const invite = newInvite(now)
    const name = f.company.trim()
    const id = 'p-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + invite.token.slice(0, 4)
    mutate((db) => {
      const p: Partner = {
        id, name, type, initials: initialsOf(name), since: now.toISOString().slice(0, 10), contact: f.contact.trim(), email: f.email.trim(),
        phone: f.phone.trim() || undefined, docs: [], status: 'invited', invite,
      }
      logTo(p, me!.name, `Registered ${name} and created an invite for ${p.email}.`)
      db.partners.push(p)
      db.members.push({ id: 'u' + now.getTime(), partnerId: id, name: p.contact, email: p.email, role: 'Admin', last: '' })
    }, `${name} registered. Send them the invite link.`)
    navigate(BASE + '/' + id)
  }

  return (
    <div className="ob-narrow">
      <Back />
      <form className="ob-card-lg" onSubmit={submit} noValidate>
        <div>
          <h1>Register a partner</h1>
          <p className="ob-sub">You get an invite link to send. The partner does the rest in the portal.</p>
          <SampleButton onClick={() => setF(SAMPLE[type])} />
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
          <input value={f.company} onChange={set('company')} placeholder={type === 'bank' ? 'e.g. Prince Bank' : 'e.g. Thada'} />
        </label>
        <label className="gp-field">
          <span>Contact person</span>
          <input value={f.contact} onChange={set('contact')} placeholder="Full name" />
        </label>
        <label className="gp-field">
          <span>Work email</span>
          <input type="email" value={f.email} onChange={set('email')} placeholder="name@company.com" />
          <small>Send the invite link to this address. It works for 7 days.</small>
        </label>
        <label className="gp-field">
          <span>Phone (optional)</span>
          <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+855" />
        </label>
        <details className="ob-details">
          <summary>
            Documents and contract <span>· optional now, needed before go-live</span>
          </summary>
          <p>{REG_DOCS[type].join(', ')}.</p>
        </details>
        {err && <p className="gp-error">{err}</p>}
        <button className="gp-btn ob-wide">Register partner</button>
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
      {id && own && !own.length && <p className="ob-empty">{bank ? 'No loan products yet.' : 'No EV models yet.'}</p>}
      {id && !!own?.length && (bank ? <LoanProductsTable rows={own as LoanProduct[]} /> : <EvModelsTable rows={own as EvModel[]} />)}
    </div>
  )
}

/* ---------------- one partner / go-live review ---------------- */
function PartnerReview({ p }: { p: Partner }) {
  const { mutate, me, toast, api } = usePortal()
  const [note, setNote] = useState('')
  const s = statusOf(p)
  const upd = (fn: (x: Partner) => void, msg: string) => mutate((db) => fn(db.partners.find((x) => x.id === p.id)!), msg)

  const approve = () =>
    upd((x) => {
      x.status = 'live'
      x.keys = [...(x.keys ?? []).filter((k) => k.env !== 'production'), { env: 'production', key: newKey('production'), createdAt: new Date().toISOString() }]
      x.goLive = { ...x.goLive, decidedAt: new Date().toISOString(), note: undefined }
      logTo(x, me!.name, 'Approved go-live and issued a production key.')
    }, `${p.name} is live. Production key issued.`)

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
    }, 'New invite link ready. The old one stops working.')

  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast('Invite link copied'), () => toast(t))
  const title = s === 'golive_requested' ? `${p.name} wants to go live` : s === 'invited' ? `${p.name} is invited` : s === 'live' ? `${p.name} is live` : `${p.name} is testing`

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
              <h2>Invite</h2>
              <p className="ob-sub">
                Copy this link and send it to {p.email}. It works until {day(p.invite.expires)}.
              </p>
              <code className="ob-code">{inviteLink(p.invite.token)}</code>
              <div className="ob-row">
                <button className="gp-btn small outline" onClick={() => copy(inviteLink(p.invite!.token))}>
                  <Icon name="copy" size={15} /> Copy link
                </button>
                <button className="gp-btn small outline" onClick={resend}>
                  New link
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
                  <h2>Sandbox checks</h2>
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
                <h2>Offer drivers will see</h2>
                <p className="ob-sub">Sent through the API</p>
                {api.ready(p.id) ? (
                  <ApiOffer p={p} />
                ) : (
                  <p className="ob-empty">Shown when the partner API is answering.</p>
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
                Issue production key
              </button>
              <p className="ob-sub">Real drivers who give consent start reaching {p.name}'s system.</p>
              <hr />
              <label className="gp-field">
                <span>Not ready? Send back with a note</span>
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
              <p className="ob-sub">They ask for go-live when every check passes. You'll see it on the board.</p>
              {p.goLive?.note && <p className="ob-sub">Last sent back: “{p.goLive.note}”</p>}
            </section>
          )}
          {s === 'live' && (
            <section className="ob-panel">
              <h2>Live</h2>
              <p className="ob-sub">Production key issued {day(p.goLive?.decidedAt ?? p.since)}. The offer is in the driver app.</p>
              {p.type === 'bank' ? (
                <a className="gp-btn ob-wide" {...linkTo('/partner/app/drivers?leg=grab')}>
                  Next: send {p.name} a driver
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
                <li>Partner opens the link and accepts</li>
                <li>Partner gets a sandbox key and tests the API</li>
                <li>Partner asks for go-live; you review it here</li>
              </ol>
            </section>
          )}
        </aside>
      </div>
    </>
  )
}
