import { useState } from 'react'
import { logEvent, usePortal } from '../store'
import { daily, suggestRate, PLAN_LABEL, TYPE_LABEL, ago, day, makerOf, modelOf, partnerName } from '../data'
import type { Driver } from '../data'
import { Drawer, DriverCell, Empty, Icon, PageHead, Panel } from '../ui'
import { navigate } from '../../router'
import { StatusPill } from './Onboard'
import { Journey } from './Dashboard'
import { ApplicationFacts } from './Applications'
import { NeedsApi, Pill } from './ApiUi'
import { DriversSkeleton } from './Skeleton'
import { API_STATUSES, API_STATUS_LABEL, apiStatusOf, asApplication } from '../api'
import type { ApiStatus } from '../api'
import { apiAccess, statusOf } from '../onboard'
import type { PartnerStatus } from '../onboard'

/* ---------------- partners ---------------- */
const PARTNER_FILTERS: { id: string; label: string; match: (t: string, s: PartnerStatus) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'bank', label: 'Banks', match: (t) => t === 'bank' },
  { id: 'oem', label: 'EV makers', match: (t) => t === 'oem' },
  { id: 'invited', label: 'Invited', match: (_, s) => s === 'invited' },
  { id: 'sandbox', label: 'In sandbox', match: (_, s) => s === 'sandbox' },
  { id: 'golive_requested', label: 'Go-live requested', match: (_, s) => s === 'golive_requested' },
]

/** Directory of every bank and EV maker. Onboarding itself lives on the Onboarding board. */
export function AdminPartners() {
  const { db } = usePortal()
  const [filter, setFilter] = useState('all')
  const existing = db.partners.filter((p) => p.type !== 'admin')
  const f = PARTNER_FILTERS.find((x) => x.id === filter)!
  const shown = existing.filter((p) => f.match(p.type, statusOf(p))).sort((a, b) => Number(b.status === 'golive_requested') - Number(a.status === 'golive_requested'))
  const open1 = (id: string) => navigate('/partner/app/onboarding/' + id)

  return (
    <>
      <PageHead
        title="Partners"
        sub="Grab registers every bank and EV maker. They connect through the API."
        actions={
          <button className="gp-btn" onClick={() => navigate('/partner/app/onboarding/new')}>
            <Icon name="plus" size={17} /> Register partner
          </button>
        }
      />
        <div className="gp-filterbar">
          <div className="gp-chips" role="group" aria-label="Filter partners">
            {PARTNER_FILTERS.map((x) => (
              <button key={x.id} aria-pressed={filter === x.id} onClick={() => setFilter(x.id)}>
                {x.label} <span>{existing.filter((p) => x.match(p.type, statusOf(p))).length}</span>
              </button>
            ))}
          </div>
        </div>
        <Panel flush>
          <div className="gp-tablewrap">
            <table className="gp-table">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>API access</th>
                  <th>Contact</th>
                  <th>Partner since</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id} onClick={() => open1(p.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open1(p.id)}>
                    <td>
                      <span className="gp-person">
                        <span className={'gp-org ' + p.type}>{p.initials}</span>
                        <b>{p.name}</b>
                      </span>
                    </td>
                    <td>{TYPE_LABEL[p.type]}</td>
                    <td>
                      <StatusPill p={p} />
                    </td>
                    <td>{apiAccess(p)}</td>
                    <td>
                      {p.contact}
                      <small>{p.email}</small>
                    </td>
                    <td>{day(p.since)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
    </>
  )
}

/* ---------------- drivers ---------------- */
const FILTERS: ApiStatus[] = ['draft', ...API_STATUSES]
/** Links from other pages name a leg of the relay (?leg=grab); each leg is a few statuses. */
const LEG_STATUS: Record<string, ApiStatus[]> = {
  grab: ['draft'],
  bank: ['sent_to_bank', 'bank_review'],
  maker: ['sent_to_maker', 'approved', 'ordered', 'preparing', 'ready'],
  charge: ['handed_over'],
}
function fromLink(): ApiStatus[] {
  const q = new URLSearchParams(location.search)
  return LEG_STATUS[q.get('leg') ?? ''] ?? FILTERS.filter((s) => s === q.get('status'))
}

export function AdminDrivers() {
  const { db } = usePortal()
  const [on, setOn] = useState<ApiStatus[]>(fromLink) // none = all
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const rows = db.drivers
    .filter((d) => !on.length || on.includes(apiStatusOf(d)))
    .filter((d) => !q || (d.name + d.id).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const open = db.drivers.find((d) => d.id === openId)

  return (
    <>
      <PageHead title="Drivers" sub="Everyone who asked for an EV in the driver app, with the status banks and EV makers see in the API." />
      <NeedsApi sample skeleton={<DriversSkeleton />}>
      <div className="gp-filterbar">
        <div className="gp-chips" role="group" aria-label="Filter by status">
          <button aria-pressed={!on.length} onClick={() => setOn([])}>
            All <span>{db.drivers.length}</span>
          </button>
          {FILTERS.map((s) => (
            <button key={s} aria-pressed={on.includes(s)} onClick={() => setOn([s])}>
              {API_STATUS_LABEL[s]} <span>{db.drivers.filter((d) => apiStatusOf(d) === s).length}</span>
            </button>
          ))}
        </div>
        <label className="gp-search">
          <Icon name="search" size={18} />
          <span className="gp-sr">Search drivers</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or driver ID" />
        </label>
      </div>
      <Panel flush>
        {rows.length ? (
          <div className="gp-tablewrap">
            <table className="gp-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Plan</th>
                  <th>Vehicle</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} onClick={() => setOpenId(d.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(d.id)}>
                    <td>
                      <DriverCell d={d} />
                    </td>
                    <td>
                      {d.plan === 'rent' ? 'Rental' : 'Loan'}
                      {d.bankId && <small>{partnerName(db, d.bankId)}</small>}
                    </td>
                    <td>
                      {modelOf(d.modelId).name}
                      <small>{makerOf(db, d.modelId)}</small>
                    </td>
                    <td>
                      <Pill s={apiStatusOf(d)} />
                    </td>
                    <td>{ago(d.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No drivers match">Try another status or clear the search.</Empty>
        )}
      </Panel>
      </NeedsApi>
      {open && <DriverDrawer d={open} onClose={() => setOpenId(null)} />}
    </>
  )
}

function DriverDrawer({ d, onClose }: { d: Driver; onClose: () => void }) {
  const { db, mutate, api } = usePortal()
  // The phone app reads its own driver from the portal's data, so that one stays there
  const viaApi = api.connected && d.id !== 'D-APP'
  // Only banks that are live: the others have no production key yet
  const banks = db.partners.filter((p) => p.type === 'bank' && statusOf(p) === 'live')
  const [bank, setBank] = useState(banks[0]?.id ?? '')
  const m = modelOf(d.modelId)
  const maker = makerOf(db, d.modelId)

  const sendToBank = async () => {
    if (viaApi) {
      const term = d.plan === 'own' ? 48 : m.kind === 'car' ? 60 : 36
      const pay = Math.round(daily(m.price, suggestRate(d), term) * 100) / 100
      if (await api.act({ action: 'send', driver: d, bankId: bank, amount: m.price, term, daily: pay }, `${d.name} sent to ${partnerName(db, bank)}`)) onClose()
      return
    }
    mutate((x) => {
      const y = x.drivers.find((z) => z.id === d.id)!
      y.stage = 'bank_review'
      y.bankId = bank
      y.loan = { amount: m.price, term: y.plan === 'own' ? 48 : m.kind === 'car' ? 60 : 36 }
      logEvent(y, 'Grab', `Pre-qualified, sent to ${partnerName(x, bank)}`)
    }, `${d.name} sent to ${partnerName(db, bank)}`)
    onClose()
  }
  const orderRental = async () => {
    if (viaApi) {
      if (await api.act({ action: 'send', driver: d }, `${d.name}'s rental request sent to ${maker}`)) onClose()
      return
    }
    mutate((x) => {
      const y = x.drivers.find((z) => z.id === d.id)!
      y.plan = 'rent'
      y.stage = 'ordered'
      logEvent(y, 'Grab', `Moved to the rental fleet, ordered ${m.name} from ${maker}`)
    }, `Rental EV ordered from ${maker} for ${d.name}`)
    onClose()
  }

  const footer =
    d.stage === 'lead' ? (
      d.plan === 'rent' ? (
        <button className="gp-btn" disabled={api.busy} onClick={orderRental}>
          Pre-qualify and order from {maker}
        </button>
      ) : (
        <>
          <label className="gp-field grow">
            <span>Bank</span>
            <select value={bank} onChange={(e) => setBank(e.target.value)}>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <button className="gp-btn" onClick={sendToBank} disabled={!bank || api.busy}>
            Pre-qualify and send to bank
          </button>
        </>
      )
    ) : d.stage === 'declined' ? (
      <button className="gp-btn" disabled={api.busy} onClick={orderRental}>
        Offer the rental plan instead
      </button>
    ) : undefined

  return (
    <Drawer title={d.name} sub={<>{d.id}, {d.area}, {d.phone}</>} onClose={onClose} footer={footer}>
      <p>
        <Pill s={apiStatusOf(d)} /> {PLAN_LABEL[d.plan]}, {m.name} from {maker}
      </p>
      <Journey d={d} />
      {d.stage === 'lead' && (
        <p className="gp-note">
          Pre-qualify when the driver has 2+ years with Grab and a rating of 4.7 or more.{' '}
          {d.tenure >= 2 && d.rating >= 4.7 ? 'This driver qualifies.' : 'This driver is below the bar; consider the rental plan.'}
        </p>
      )}
      <ApplicationFacts d={d} a={asApplication(d, db)} />
    </Drawer>
  )
}
