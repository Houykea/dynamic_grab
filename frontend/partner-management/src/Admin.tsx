import { useState } from 'react'
import { usePortal } from '../../partner-web-portal/src/store'
import { PLAN_LABEL, TYPE_LABEL, ago, day, partnerName } from '../../partner-web-portal/src/data'
import type { Driver } from '../../partner-web-portal/src/data'
import { Drawer, DriverCell, Empty, Icon, PageHead, Panel } from '../../partner-web-portal/src/ui'
import { linkTo, navigate, usePath } from '../../partner-web-portal/src/router'
import { PartnerReview, RegisterPartner, StatusPill } from './Onboard'
import { Journey } from './Dashboard'
import { ApplicationFacts } from '../../partner-web-portal/src/sections/Applications'
import { NeedsApi, Pill } from '../../partner-web-portal/src/sections/ApiUi'
import { DriversSkeleton } from '../../partner-web-portal/src/sections/Skeleton'
import { API_STATUSES, API_STATUS_LABEL } from '../../partner-web-portal/src/api'
import type { ApiStatus } from '../../partner-web-portal/src/api'
import { apiAccess, statusOf } from '../../partner-web-portal/src/onboard'
import type { PartnerStatus } from '../../partner-web-portal/src/onboard'

/* ---------------- partners ---------------- */
const PARTNER_FILTERS: { id: string; label: string; match: (t: string, s: PartnerStatus) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'bank', label: 'Banks', match: (t) => t === 'bank' },
  { id: 'oem', label: 'EV makers', match: (t) => t === 'oem' },
  { id: 'invited', label: 'Invited', match: (_, s) => s === 'invited' },
  { id: 'sandbox', label: 'Testing', match: (_, s) => s === 'sandbox' },
  { id: 'golive_requested', label: 'Ready for Grab to check', match: (_, s) => s === 'golive_requested' },
]

/** Every bank and EV maker, from invite to live. */
export function AdminPartners() {
  const { db } = usePortal()
  const sub = usePath().split('/')[4]
  if (sub === 'new') return <RegisterPartner />
  const p = sub && db.partners.find((x) => x.id === sub)
  return p ? <PartnerReview key={p.id} p={p} /> : <PartnerList />
}

function PartnerList() {
  const { db } = usePortal()
  const [filter, setFilter] = useState('all')
  const existing = db.partners.filter((p) => p.type !== 'admin')
  const f = PARTNER_FILTERS.find((x) => x.id === filter)!
  const shown = existing.filter((p) => f.match(p.type, statusOf(p))).sort((a, b) => Number(b.status === 'golive_requested') - Number(a.status === 'golive_requested'))
  const waiting = existing.filter((p) => p.status === 'golive_requested')
  const open1 = (id: string) => navigate('/partner/app/partners/' + id)

  return (
    <>
      <PageHead
        title="Partners"
        sub="Banks and EV makers that work with Grab."
        actions={
          <button className="gp-btn" onClick={() => navigate('/partner/app/partners/new')}>
            <Icon name="plus" size={17} /> Add partner
          </button>
        }
      />
        {waiting.length > 0 && (
          <div className="ob-alert" role="status">
            <span>
              <b>{waiting[0].name}</b> finished all tests and wants to start.
              {waiting.length > 1 && ` ${waiting.length - 1} more waiting.`}
            </span>
            <a className="gp-btn outline" {...linkTo('/partner/app/partners/' + waiting[0].id)}>
              Check
            </a>
          </div>
        )}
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
                  <th>Connection</th>
                  <th>Contact</th>
                  <th>Partner since</th>
                </tr>
              </thead>
              <tbody>
                {!shown.length && (
                  <tr>
                    <td colSpan={6}>{existing.length ? 'No partners here.' : 'No partners yet. Add a bank or an EV maker to start.'}</td>
                  </tr>
                )}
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
const FILTERS: ApiStatus[] = API_STATUSES
/** Links from other pages name a leg of the relay (?leg=grab); each leg is a few statuses. */
const LEG_STATUS: Record<string, ApiStatus[]> = {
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
    .filter((d) => !on.length || on.includes(d.status))
    .filter((d) => !q || (d.name + ' ' + d.driverId).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const open = db.drivers.find((d) => d.id === openId)

  return (
    <>
      <PageHead title="Applications" sub="Every request from drivers." />
      <NeedsApi skeleton={<DriversSkeleton />}>
      <div className="gp-filterbar">
        <div className="gp-chips" role="group" aria-label="Filter by status">
          <button aria-pressed={!on.length} onClick={() => setOn([])}>
            All <span>{db.drivers.length}</span>
          </button>
          {FILTERS.map((s) => (
            <button key={s} aria-pressed={on.includes(s)} onClick={() => setOn([s])}>
              {API_STATUS_LABEL[s]} <span>{db.drivers.filter((d) => d.status === s).length}</span>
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
                      {PLAN_LABEL[d.plan]}
                      {d.bankId && <small>{partnerName(db, d.bankId)}</small>}
                    </td>
                    <td>
                      {d.api.ev_model.model_name}
                      <small>{d.api.ev_model.maker_name}</small>
                    </td>
                    <td>
                      <Pill s={d.status} />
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
  return (
    <Drawer title={d.name} sub={[d.driverId, d.area, d.phone].filter(Boolean).join(', ')} onClose={onClose}>
      <p>
        <Pill s={d.status} /> {PLAN_LABEL[d.plan]}, {d.api.ev_model.model_name} from {d.api.ev_model.maker_name}
      </p>
      <Journey d={d} />
      <ApplicationFacts d={d} a={d.api} />
    </Drawer>
  )
}
