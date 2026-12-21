/** Grab's own dashboard, and the journey of one driver. The bank and EV maker pages are in Applications.tsx. */
import type { ReactNode } from 'react'
import { usePortal } from '../store'
import { API_STATUS_LABEL, API_STATUSES, apiStatusOf } from '../api'
import { modelOf } from '../data'
import type { Driver, Stage } from '../data'
import { linkTo, navigate } from '../../router'
import { NeedsApi } from './ApiUi'
import { DashboardSkeleton } from './Skeleton'

const AFTER_ORDER: Stage[] = ['ordered', 'prep', 'ready', 'active', 'linked']
const HANDED: Stage[] = ['active', 'linked']
const within = (iso: string | undefined, days: number) => !!iso && Date.now() - new Date(iso).getTime() < days * 86400_000
const handoverAt = (d: Driver) => [...d.events].reverse().find((e) => e.text.startsWith('Handed over'))?.at

type Tone = 'blue' | 'green' | 'grey'
const Pill = ({ tone, children }: { tone: Tone | 'amber'; children: ReactNode }) => <span className={'px-pill ' + tone}>{children}</span>

/** Where one driver is in the whole story, so each account sees the steps before and after its own. */
const JOURNEY: { label: string; done: Stage[]; now: Stage[] }[] = [
  { label: 'Grab pre-qualified', done: ['bank_review', 'maker_review', 'declined', 'ordered', 'prep', 'ready', 'active', 'linked'], now: ['lead'] },
  { label: 'Bank loan', done: ['ordered', 'prep', 'ready', 'active', 'linked'], now: ['bank_review', 'maker_review', 'declined'] },
  { label: 'Maker handover', done: ['active', 'linked'], now: ['ordered', 'prep', 'ready'] },
  { label: 'On the road', done: ['active', 'linked'], now: [] },
]
export function Journey({ d }: { d: Driver }) {
  return (
    <ol className="jr" aria-label="Where this driver is">
      {JOURNEY.map((j) => {
        const st = j.done.includes(d.stage) ? 'done' : j.now.includes(d.stage) ? (d.stage === 'declined' ? 'stop' : 'now') : 'next'
        return (
          <li key={j.label} className={st}>
            <i aria-hidden>{st === 'done' ? '✓' : st === 'stop' ? '×' : ''}</i>
            <span>{j.label === 'Bank loan' && d.plan === 'rent' ? 'Grab rental' : j.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------------- Grab ---------------- */
const LEG_OF: Record<string, Stage[]> = {
  grab: ['lead'],
  bank: ['bank_review'],
  maker: ['maker_review', 'ordered', 'prep', 'ready'],
  charge: ['active', 'linked'],
}
/** Every status an application can have in the partner API, after the one step before it: Grab's own check. */
const PIPE = ['draft', ...API_STATUSES] as const
const STATUS_PILL: Record<string, { label: string; tone: Tone | 'amber' }> = {
  invited: { label: 'Invited', tone: 'grey' },
  sandbox: { label: 'In sandbox', tone: 'blue' },
  golive_requested: { label: 'Go-live requested', tone: 'amber' },
  live: { label: 'Live', tone: 'green' },
}

/** Grab's own dashboard: what needs Grab today, where drivers are, and how each partner is doing. */
export function GrabDashboard() {
  const { db } = usePortal()
  const partners = db.partners.filter((p) => p.type !== 'admin')
  const statusOfP = (p: (typeof partners)[number]) => p.status ?? 'live'
  const live = partners.filter((p) => statusOfP(p) === 'live')
  const onboarding = partners.length - live.length
  const at = (leg: string) => db.drivers.filter((d) => LEG_OF[leg].includes(d.stage))
  const month = (d: Driver) => within(handoverAt(d) ?? d.updatedAt, 30)
  const onRoad = at('charge')
  const newOnRoad = onRoad.filter(month).length

  const goLive = partners.filter((p) => statusOfP(p) === 'golive_requested')
  const pl = (n: number, one: string, many: string) => (n === 1 ? one : many)
  const todo = [
    { n: goLive.length, label: goLive.length === 1 ? 'go-live request to review' : 'go-live requests to review', to: '/partner/app/onboarding' + (goLive.length === 1 ? '/' + goLive[0].id : ''), act: 'Review' },
    { n: at('grab').length, label: pl(at('grab').length, 'driver to pre-qualify', 'drivers to pre-qualify'), to: '/partner/app/drivers?leg=grab', act: 'Open' },
  ].filter((t) => t.n > 0)
  const count = (s: (typeof PIPE)[number]) => db.drivers.filter((d) => apiStatusOf(d) === s).length
  const max = Math.max(1, ...PIPE.map(count))

  const rowsOf = (p: (typeof partners)[number]) => {
    if (p.type === 'bank') {
      const mine = db.drivers.filter((d) => d.bankId === p.id && d.stage !== 'lead')
      return { a: mine.filter((d) => d.stage === 'bank_review').length, b: mine.filter((d) => AFTER_ORDER.includes(d.stage)).length, aL: 'waiting', bL: 'approved' }
    }
    const mine = db.drivers.filter((d) => modelOf(d.modelId).maker === p.id)
    return { a: mine.filter((d) => LEG_OF.maker.includes(d.stage)).length, b: mine.filter((d) => HANDED.includes(d.stage)).length, aL: 'in progress', bL: 'handed over' }
  }

  return (
    <>
      <div className="ob-head">
        <div>
          <h1>Grab EV partnerships</h1>
          <p>Banks and EV makers on the partner API, and the drivers moving to electric.</p>
        </div>
        <a className="gp-btn" {...linkTo('/partner/app/onboarding/new')}>
          + Register partner
        </a>
      </div>

      <NeedsApi sample skeleton={<DashboardSkeleton />}>
      <div className="gd-tiles">
        <a className="gd-tile" {...linkTo('/partner/app/partners')}>
          <span>Live partners</span>
          <b>{live.length}</b>
          <small>{onboarding ? `${onboarding} more onboarding` : 'none onboarding'}</small>
        </a>
        <a className={'gd-tile' + (at('grab').length ? ' warn' : '')} {...linkTo('/partner/app/drivers?leg=grab')}>
          <span>Drivers waiting for Grab</span>
          <b>{at('grab').length}</b>
          <small>to pre-qualify</small>
        </a>
        <a className="gd-tile" {...linkTo('/partner/app/drivers')}>
          <span>With banks and EV makers</span>
          <b>{at('bank').length + at('maker').length}</b>
          <small>{at('bank').length} at a bank, {at('maker').length} at a maker</small>
        </a>
        <a className="gd-tile" {...linkTo('/partner/app/drivers?leg=charge')}>
          <span>EVs on the road</span>
          <b>{onRoad.length}</b>
          <small>{newOnRoad} new this month</small>
        </a>
      </div>

      <div className="gd-cols">
        <section className="gd-card">
          <h2>Needs you</h2>
          {todo.length ? (
            <ul className="gd-todo">
              {todo.map((t) => (
                <li key={t.label}>
                  <b>{t.n}</b>
                  <span>{t.label}</span>
                  <a className="gp-btn small outline" {...linkTo(t.to)}>
                    {t.act}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="gd-muted">Nothing waiting. New requests from partners and drivers appear here.</p>
          )}
        </section>

        <section className="gd-card">
          <h2>Applications by status</h2>
          <ul className="gd-pipe">
            {PIPE.map((s) => {
              const n = count(s)
              return (
                <li key={s}>
                  <a {...linkTo('/partner/app/drivers?status=' + s)}>
                    <span className="gd-pipe-label">
                      <b>{API_STATUS_LABEL[s]}</b>
                    </span>
                    <span className="gd-pipe-bar" aria-hidden>
                      <i style={{ width: `${Math.round((100 * n) / max)}%` }} />
                    </span>
                    <span className="gd-pipe-n">{n}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <section className="gd-card">
        <div className="gd-card-head">
          <h2>Partners</h2>
          <a className="ob-link" {...linkTo('/partner/app/partners')}>
            All partners →
          </a>
        </div>
        <div className="px-scroll">
          <table className="px-table gd-table">
            <thead>
              <tr>
                <th scope="col">Partner</th>
                <th scope="col">Type</th>
                <th scope="col">Status</th>
                <th scope="col">Drivers now</th>
                <th scope="col">Done</th>
              </tr>
            </thead>
            <tbody>
              {partners.map((p) => {
                const r = rowsOf(p)
                const st = STATUS_PILL[statusOfP(p)]
                const isLive = statusOfP(p) === 'live'
                const open = () => navigate('/partner/app/onboarding/' + p.id)
                return (
                  <tr key={p.id} onClick={open} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()}>
                    <th scope="row">
                      <span className="gd-org">
                        <span className={'gp-org ' + p.type}>{p.initials}</span>
                        {p.name}
                      </span>
                    </th>
                    <td>{p.type === 'bank' ? 'Bank' : 'EV maker'}</td>
                    <td>
                      <Pill tone={st.tone}>{st.label}</Pill>
                    </td>
                    <td>{isLive ? `${r.a} ${r.aL}` : '—'}</td>
                    <td>{isLive ? `${r.b} ${r.bL}` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      </NeedsApi>
    </>
  )
}
