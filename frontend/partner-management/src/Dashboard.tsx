/** Grab's own dashboard, and the journey of one driver. The bank and EV maker pages are in Applications.tsx. */
import type { ReactNode } from 'react'
import { usePortal } from '../../partner-web-portal/src/store'
import { API_STATUS_LABEL, API_STATUSES } from '../../partner-web-portal/src/api'
import type { Driver, Stage } from '../../partner-web-portal/src/data'
import { linkTo, navigate } from '../../partner-web-portal/src/router'
import { NeedsApi } from '../../partner-web-portal/src/sections/ApiUi'
import { DashboardSkeleton } from '../../partner-web-portal/src/sections/Skeleton'

const AFTER_ORDER: Stage[] = ['ordered', 'prep', 'ready', 'active']
const HANDED: Stage[] = ['active']
const within = (iso: string | undefined, days: number) => !!iso && Date.now() - new Date(iso).getTime() < days * 86400_000
const handoverAt = (d: Driver) => [...d.events].reverse().find((e) => e.text.startsWith('Given to driver'))?.at

type Tone = 'blue' | 'green' | 'grey'
const Pill = ({ tone, children }: { tone: Tone | 'amber'; children: ReactNode }) => <span className={'px-pill ' + tone}>{children}</span>

/** Where one driver is in the whole story, so each account sees the steps before and after its own. */
const JOURNEY: { label: string; done: Stage[]; now: Stage[] }[] = [
  { label: 'Asked', done: ['bank_review', 'maker_review', 'declined', 'ordered', 'prep', 'ready', 'active'], now: [] },
  { label: 'Approved', done: ['ordered', 'prep', 'ready', 'active'], now: ['bank_review', 'maker_review', 'declined'] },
  { label: 'Gets the EV', done: ['active'], now: ['ordered', 'prep', 'ready'] },
  { label: 'Driving', done: ['active'], now: [] },
]
export function Journey({ d }: { d: Driver }) {
  return (
    <ol className="jr" aria-label="Where this driver is">
      {JOURNEY.map((j) => {
        const st = j.done.includes(d.stage) ? 'done' : j.now.includes(d.stage) ? (d.stage === 'declined' ? 'stop' : 'now') : 'next'
        return (
          <li key={j.label} className={st}>
            <i aria-hidden>{st === 'done' ? '✓' : st === 'stop' ? '×' : ''}</i>
            <span>{j.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------------- Grab ---------------- */
const LEG_OF: Record<string, Stage[]> = {
  bank: ['bank_review'],
  maker: ['maker_review', 'ordered', 'prep', 'ready'],
  charge: ['active'],
}
const STATUS_PILL: Record<string, { label: string; tone: Tone | 'amber' }> = {
  invited: { label: 'Invited', tone: 'grey' },
  sandbox: { label: 'Testing', tone: 'blue' },
  golive_requested: { label: 'Ready for Grab to check', tone: 'amber' },
  live: { label: 'Live', tone: 'green' },
}

/** Grab's own dashboard: what needs Grab today, where drivers are, and how each partner is doing. */
export function GrabDashboard() {
  const { db, signups } = usePortal()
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
    { n: goLive.length, label: goLive.length === 1 ? 'partner to check' : 'partners to check', to: '/partner/app/partners' + (goLive.length === 1 ? '/' + goLive[0].id : ''), act: 'Check' },
    { n: signups, label: pl(signups, 'new driver to check', 'new drivers to check'), to: '/partner/app/signups', act: 'Check' },
  ].filter((t) => t.n > 0)
  const count = (s: (typeof API_STATUSES)[number]) => db.drivers.filter((d) => d.status === s).length
  const max = Math.max(1, ...API_STATUSES.map(count))

  const rowsOf = (p: (typeof partners)[number]) => {
    if (p.type === 'bank') {
      const mine = db.drivers.filter((d) => d.bankId === p.id)
      return { a: mine.filter((d) => d.stage === 'bank_review').length, b: mine.filter((d) => AFTER_ORDER.includes(d.stage)).length, aL: 'waiting', bL: 'approved' }
    }
    const mine = db.drivers.filter((d) => d.makerId === p.id)
    return { a: mine.filter((d) => LEG_OF.maker.includes(d.stage)).length, b: mine.filter((d) => HANDED.includes(d.stage)).length, aL: 'in progress', bL: 'given to drivers' }
  }

  return (
    <>
      <div className="ob-head">
        <div>
          <h1>Dashboard</h1>
          <p>What is happening today.</p>
        </div>
        <a className="gp-btn" {...linkTo('/partner/app/partners/new')}>
          + Add partner
        </a>
      </div>

      <NeedsApi skeleton={<DashboardSkeleton />}>
      <div className="gd-tiles">
        <a className="gd-tile" {...linkTo('/partner/app/partners')}>
          <span>Partners working</span>
          <b>{live.length}</b>
          <small>{onboarding ? `${onboarding} not started yet` : 'all have started'}</small>
        </a>
        <a className={'gd-tile' + (signups ? ' warn' : '')} {...linkTo('/partner/app/signups')}>
          <span>New drivers</span>
          <b>{signups}</b>
          <small>waiting for you to check</small>
        </a>
        <a className="gd-tile" {...linkTo('/partner/app/drivers')}>
          <span>Waiting for an answer or EV</span>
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
          <h2>To do</h2>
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
            <p className="gd-muted">Nothing to do right now.</p>
          )}
        </section>

        <section className="gd-card">
          <h2>Applications by status</h2>
          <ul className="gd-pipe">
            {API_STATUSES.map((s) => {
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
                const open = () => navigate('/partner/app/partners/' + p.id)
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
