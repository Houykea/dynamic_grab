import { useState } from 'react'
import { logEvent, usePortal } from '../store'
import { APP_DIRECTORY, APP_STATUS, CHARGE, DEFAULT_SETTINGS, EV_TYPE_LABEL, LEGS, kindOf, ONBOARD_STEPS, PLAN_LABEL, TYPE_LABEL, ago, day, fileSize, initialsOf, makerOf, modelOf, partnerName, stepOf, usd } from '../data'
import type { AppStatus, Application, Driver, EvType, Stage } from '../data'
import { Badge, Drawer, DriverCell, Empty, Icon, PageHead, Panel, Relay, StageBadge, Stat, Timeline } from '../ui'
import { linkTo, navigate } from '../router'
import { PartnerPage, RegisterPage, StatusPill } from './Onboard'
import { apiAccess, statusOf } from '../onboard'
import type { PartnerStatus } from '../onboard'
import { usePath } from '../router'

/** Days a driver can wait at one step before Grab follows up */
export const STUCK_DAYS = 3
const WAITING: Stage[] = ['lead', 'bank_review', 'ordered', 'prep', 'ready', 'active']
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400_000)
// eslint-disable-next-line react-refresh/only-export-components
export const isStuck = (d: Driver) => WAITING.includes(d.stage) && daysSince(d.updatedAt) >= STUCK_DAYS

const APP_TONE: Record<AppStatus, 'amber' | 'blue' | 'red' | 'green'> = { pending: 'amber', qualified: 'blue', not_qualified: 'red', active: 'green' }

/* ---------------- overview ---------------- */
const WEEKS = 8
const KHR = (n: number) => '៛' + Math.round(n).toLocaleString('en-US')

export function AdminOverview() {
  const { db } = usePortal()
  const s = db.settings ?? DEFAULT_SETTINGS
  const partners = db.partners.filter((p) => p.type !== 'admin')
  const leads = db.drivers.filter((d) => d.stage === 'lead')
  const stuck = db.drivers.filter(isStuck)
  const onRoad = db.drivers.filter((d) => d.stage === 'active' || d.stage === 'linked')
  const pendingApps = db.applications.filter((a) => a.status === 'pending' || a.status === 'qualified')

  // Drivers who need Grab: new requests first, then anyone waiting too long at a partner
  const needs = [...leads, ...stuck.filter((d) => d.stage !== 'lead')].slice(0, 6)

  // New EV requests a week, from each driver's first event
  const weekOf = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / (7 * 86400_000))
  const perWeek = Array.from({ length: WEEKS }, (_, w) => db.drivers.filter((d) => d.events[0] && weekOf(d.events[0].at) === WEEKS - 1 - w).length)
  const weekMax = Math.max(1, ...perWeek)

  // Drivers by EV type, and on the road
  const types = (Object.keys(EV_TYPE_LABEL) as EvType[]).map((t) => {
    const all = db.drivers.filter((d) => kindOf(d.modelId) === t)
    return { t, all: all.length, road: all.filter((d) => d.stage === 'active' || d.stage === 'linked').length }
  })
  const typeMax = Math.max(1, ...types.map((x) => x.all))

  // Charging at the Grab price, last 30 days
  const s30 = db.sessions.filter((x) => Date.now() - new Date(x.at).getTime() < 30 * 86400_000)
  const kwh = s30.reduce((a, x) => a + x.kwh, 0)
  const saved = kwh * CHARGE.publicPrice * (s.discount / 100)

  const hidden = APP_DIRECTORY.filter((p) => s.off.includes(p.id))

  return (
    <>
      <PageHead title="EV partnerships" sub="Every driver going electric, the partners serving them, and what drivers see in the app." />
      <div className="gp-stats">
        <Stat label="Drivers in the programme" value={db.drivers.length} note={`${leads.length} new requests`} />
        <Stat label="EVs on the road" value={onRoad.length} tone="up" note={`${db.drivers.filter((d) => d.stage === 'linked').length} charging at the Grab price`} />
        <Stat label="Waiting too long" value={stuck.length} note={`At one step for ${STUCK_DAYS}+ days`} tone={stuck.length ? 'warn' : undefined} />
        <Stat label="Drivers saved on charging" value={KHR(saved)} note={`${Math.round(kwh).toLocaleString()} kWh, last 30 days`} tone="up" />
      </div>

      <div className="gp-cols">
        <Panel title="Needs Grab now" action={<a className="gp-link" {...linkTo('/partner/app/drivers')}>All drivers</a>} flush>
          {needs.length ? (
            <ul className="gp-list">
              {needs.map((d) => (
                <li key={d.id}>
                  <a className="gp-todo" {...linkTo('/partner/app/drivers?leg=' + (d.stage === 'lead' ? 'grab' : 'stuck'))}>
                    <DriverCell d={d} />
                    <span className="gp-list-meta">
                      <StageBadge stage={d.stage} />
                      <small className={isStuck(d) ? 'gp-warn' : undefined}>{d.stage === 'lead' ? 'Pre-qualify' : 'Waiting'} · {ago(d.updatedAt)}</small>
                    </span>
                  </a>
                </li>
              ))}
              {pendingApps.length > 0 && (
                <li>
                  <a className="gp-todo" {...linkTo('/partner/app/partners?tab=new')}>
                    <b>{pendingApps.length}</b> companies want to partner with Grab
                    <Icon name="arrow" size={16} />
                  </a>
                </li>
              )}
            </ul>
          ) : (
            <Empty title="Nothing waiting for Grab" />
          )}
        </Panel>

        <Panel title="Live in the driver app" action={<a className="gp-link" {...linkTo('/partner/app/controls')}>Change</a>}>
          <dl className="gp-live">
            <div>
              <dt>Charging discount</dt>
              <dd>
                {s.discount}% off · {KHR((CHARGE.publicPrice * (100 - s.discount)) / 100)}/kWh
              </dd>
            </div>
            <div>
              <dt>Daily EV reward</dt>
              <dd>
                {KHR(s.dailyReward)} for {s.dailyGoal} trips
              </dd>
            </div>
            <div>
              <dt>Income report</dt>
              <dd>
                {s.minMonths}+ months, {s.minTrips.toLocaleString()}+ trips in 6 months, rating {s.minRating.toFixed(1)}+
              </dd>
            </div>
            <div>
              <dt>Partners shown</dt>
              <dd>
                {APP_DIRECTORY.length - hidden.length} of {APP_DIRECTORY.length}
                {hidden.length > 0 && <small> · hidden: {hidden.map((p) => `${p.name} (${p.role.toLowerCase()})`).join(', ')}</small>}
              </dd>
            </div>
          </dl>
        </Panel>
      </div>

      <div className="gp-cols">
        <Panel title="New EV requests a week" action={<span className="gp-fine">Last {WEEKS} weeks</span>}>
          <div className="gp-columns" role="img" aria-label={`New EV requests a week, oldest first: ${perWeek.join(', ')}`}>
            {perWeek.map((n, w) => (
              <div key={w} className="gp-column" title={`${w === WEEKS - 1 ? 'This week' : `${WEEKS - 1 - w} weeks ago`}: ${n} new requests`}>
                <b>{n || ''}</b>
                <i style={{ height: `${(n / weekMax) * 100}%` }} />
                <small>{w === WEEKS - 1 ? 'Now' : `-${WEEKS - 1 - w}w`}</small>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Drivers by EV type" action={<span className="gp-fine">Darker part: on the road</span>}>
          <ul className="gp-bars">
            {types.map((x) => (
              <li key={x.t} title={`${EV_TYPE_LABEL[x.t]}: ${x.all} drivers, ${x.road} on the road`}>
                <span>{EV_TYPE_LABEL[x.t]}</span>
                <span className="gp-bar gp-bar-split" style={{ width: (x.all / typeMax) * 100 + '%' }}>
                  <i style={{ width: x.all ? (x.road / x.all) * 100 + '%' : 0 }} />
                </span>
                <b>
                  {x.road}/{x.all}
                </b>
              </li>
            ))}
          </ul>
          <p className="gp-fine">On the road / all drivers who asked for this EV type.</p>
        </Panel>
      </div>

      <Panel title="The driver journey" action={<span className="gp-fine">Select a step to see its drivers</span>}>
        <Relay drivers={db.drivers} mine="admin" onLeg={(leg) => navigate('/partner/app/drivers?leg=' + leg)} />
      </Panel>

      <Panel title="Partners" action={<a className="gp-link" {...linkTo('/partner/app/partners')}>Manage partners</a>} flush>
        <ul className="gp-list gp-list-grid">
          {partners.map((p) => (
            <li key={p.id}>
              <span className="gp-person">
                <span className={'gp-org ' + p.type}>{p.initials}</span>
                <span>
                  <b>{p.name}</b>
                  <small>{TYPE_LABEL[p.type]}</small>
                </span>
              </span>
              <span className="gp-list-meta">
                {db.drivers.filter((d) => d.bankId === p.id || modelOf(d.modelId).maker === p.id || (d.stage === 'linked' && (d.chargeId ?? 'p-uc') === p.id)).length} drivers
                <small>since {day(p.since)}</small>
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  )
}

/* ---------------- partners: existing + new ---------------- */
/** /partner/app/partners, /partners/new (register) and /partners/:id (one partner, go-live review). */
export function AdminPartners() {
  const { db } = usePortal()
  const sub = usePath().split('/')[4]
  if (sub === 'new') return <RegisterPage />
  const one = sub && db.partners.find((p) => p.id === sub)
  if (one) return <PartnerPage p={one} />
  return <PartnerList />
}

const PARTNER_FILTERS: { id: string; label: string; match: (t: string, s: PartnerStatus) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'bank', label: 'Banks', match: (t) => t === 'bank' },
  { id: 'oem', label: 'Manufacturers', match: (t) => t === 'oem' },
  { id: 'invited', label: 'Invited', match: (_, s) => s === 'invited' },
  { id: 'sandbox', label: 'In sandbox', match: (_, s) => s === 'sandbox' },
  { id: 'golive_requested', label: 'Go-live requested', match: (_, s) => s === 'golive_requested' },
]

function PartnerList() {
  const { db } = usePortal()
  const [filter, setFilter] = useState('all')
  const [tab, setTab] = useState<'existing' | 'new'>(() => (new URLSearchParams(location.search).get('tab') === 'new' ? 'new' : 'existing'))
  const [openRef, setOpenRef] = useState<string | null>(null)
  const existing = db.partners.filter((p) => p.type !== 'admin')
  const f = PARTNER_FILTERS.find((x) => x.id === filter)!
  const shown = existing.filter((p) => f.match(p.type, statusOf(p))).sort((a, b) => Number(b.status === 'golive_requested') - Number(a.status === 'golive_requested'))
  const open1 = (id: string) => navigate('/partner/app/partners/' + id)
  const fresh = db.applications.filter((a) => a.status !== 'active').sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  const open = db.applications.find((a) => a.ref === openRef)

  return (
    <>
      <PageHead
        title="Partners"
        sub="Grab registers every bank and manufacturer. They connect through the API."
        actions={
          <button className="gp-btn" onClick={() => navigate('/partner/app/partners/new')}>
            <Icon name="plus" size={17} /> Register partner
          </button>
        }
      />
      <div className="gp-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'existing'} onClick={() => setTab('existing')}>
          Partners <Badge tone="green">{existing.length}</Badge>
        </button>
        <button role="tab" aria-selected={tab === 'new'} onClick={() => setTab('new')}>
          Website applications <Badge tone="amber">{fresh.filter((a) => a.status !== 'not_qualified').length}</Badge>
        </button>
      </div>

      {tab === 'existing' ? (
        <>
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
                  <th className="num">Live promotions</th>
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
                    <td className="num">{db.promotions.filter((x) => x.partnerId === p.id && x.status === 'live').length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        </>
      ) : (
        <Panel flush>
          {fresh.length ? (
            <div className="gp-tablewrap">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Type</th>
                    <th>Offer</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th>Reached out</th>
                  </tr>
                </thead>
                <tbody>
                  {fresh.map((a) => (
                    <tr key={a.ref} onClick={() => setOpenRef(a.ref)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenRef(a.ref)}>
                      <td>
                        <b>{a.company}</b>
                        <small>{a.ref}</small>
                      </td>
                      <td>{TYPE_LABEL[a.type]}</td>
                      <td className="gp-clip">{a.offer}</td>
                      <td>
                        <Badge tone={APP_TONE[a.status]}>{APP_STATUS[a.status]}</Badge>
                      </td>
                      <td>{a.notes.length ? `${a.notes.length} note${a.notes.length > 1 ? 's' : ''}` : <span className="gp-fine">None yet</span>}</td>
                      <td>{ago(a.submittedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No new partners">Companies that apply on the partner website appear here.</Empty>
          )}
        </Panel>
      )}
      {open && <NewPartnerDrawer a={open} onClose={() => setOpenRef(null)} />}

    </>
  )
}

function NewPartnerDrawer({ a, onClose }: { a: Application; onClose: () => void }) {
  const { mutate, me } = usePortal()
  const [note, setNote] = useState('')
  const at = stepOf(a.status)

  const update = (fn: (x: Application) => void, msg: string) =>
    mutate((db) => {
      fn(db.applications.find((y) => y.ref === a.ref)!)
    }, msg)

  const addNote = () => {
    if (!note.trim()) return
    update((x) => x.notes.push({ at: new Date().toISOString(), by: me!.name, text: note.trim() }), 'Note saved')
    setNote('')
  }

  const decide = (status: AppStatus) =>
    update(
      (x) => {
        x.status = status
        x.notes.push({ at: new Date().toISOString(), by: me!.name, text: status === 'qualified' ? 'Marked as qualified.' : status === 'not_qualified' ? 'Marked as not qualified.' : 'Reopened for review.' })
      },
      status === 'qualified' ? `${a.company} qualified. Upload the contract when it's signed.` : status === 'not_qualified' ? `${a.company} marked not qualified` : `${a.company} reopened`,
    )

  const uploadContract = (file?: File) => {
    if (!file) return
    const now = new Date().toISOString()
    const contract = { name: file.name, size: file.size, uploadedAt: now, by: me!.name }
    const partnerId = 'p-' + a.ref.toLowerCase()
    mutate((db) => {
      const x = db.applications.find((y) => y.ref === a.ref)!
      x.status = 'active'
      x.contract = contract
      x.partnerId = partnerId
      x.notes.push({ at: now, by: me!.name, text: `Uploaded contract ${file.name}. Now an active partner.` })
      db.partners.push({ id: partnerId, name: a.company, type: a.type, initials: initialsOf(a.company), since: now.slice(0, 10), contact: a.contact, email: a.email, contract })
      db.members.push({ id: 'u' + Date.now(), partnerId, name: a.contact, email: a.email, role: 'Admin', last: '' })
    }, `Contract uploaded. ${a.company} is now an existing partner and can sign in.`)
    onClose()
  }

  return (
    <Drawer title={a.company} sub={<>{TYPE_LABEL[a.type]}, {a.ref}, reached out {ago(a.submittedAt)}</>} onClose={onClose}>
      <ol className="gp-track small horizontal" aria-label="Progress">
        {ONBOARD_STEPS.map((s, i) => {
          const state = i < at ? 'done' : i === at ? (a.status === 'not_qualified' ? 'stopped' : 'now') : 'next'
          return (
            <li key={s.id} className={state}>
              <span className="gp-track-dot">{state === 'done' ? <Icon name="check" size={12} /> : state === 'stopped' ? <Icon name="close" size={12} /> : i + 1}</span>
              <b>{s.label}</b>
            </li>
          )
        })}
      </ol>

      <dl className="gp-facts">
        <div><dt>Contact</dt><dd>{a.contact}</dd></div>
        <div><dt>Phone</dt><dd>{a.phone}</dd></div>
        <div><dt>Email</dt><dd>{a.email}</dd></div>
        <div><dt>Capacity</dt><dd>{a.volume || '–'}</dd></div>
      </dl>
      <h3 className="gp-dh">What they offer</h3>
      <p>{a.offer}</p>

      <h3 className="gp-dh">Do they qualify?</h3>
      {a.status === 'pending' && (
        <>
          <p className="gp-fine">Talk with them directly first, and keep notes below.</p>
          <div className="gp-row-actions tight">
            <button className="gp-btn outline" onClick={() => decide('not_qualified')}>
              Not qualified
            </button>
            <button className="gp-btn" onClick={() => decide('qualified')}>
              Qualified
            </button>
          </div>
        </>
      )}
      {a.status === 'not_qualified' && (
        <div className="gp-row-actions tight">
          <Badge tone="red">Not qualified</Badge>
          <button className="gp-btn small outline" onClick={() => decide('pending')}>
            Reopen
          </button>
        </div>
      )}
      {a.status === 'qualified' && (
        <div className="gp-contract">
          <p>
            <Badge tone="blue">Qualified</Badge> Upload the signed contract to make {a.company} an existing partner. They can then sign in and submit promotions.
          </p>
          <label className="gp-upload wide">
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => uploadContract(e.target.files?.[0])} />
            <Icon name="file" size={20} />
            <span>Upload contract</span>
            <small>PDF or Word</small>
          </label>
        </div>
      )}

      <h3 className="gp-dh">Notes from discussions</h3>
      <form
        className="gp-form plain"
        onSubmit={(e) => {
          e.preventDefault()
          addNote()
        }}
      >
        <label className="gp-field">
          <span className="gp-sr">New note</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Met with their CEO. They can start with 20 stations in Phnom Penh." />
        </label>
        <button className="gp-btn outline" disabled={!note.trim()}>
          Save note
        </button>
      </form>
      {a.notes.length ? (
        <Timeline events={a.notes} />
      ) : (
        <p className="gp-fine">No notes yet. Only Grab sees these notes.</p>
      )}
      {a.contract && (
        <p className="gp-file">
          <Icon name="file" size={16} /> {a.contract.name} <small>{fileSize(a.contract.size)}</small>
        </p>
      )}
    </Drawer>
  )
}

/* ---------------- drivers ---------------- */
const FILTERS = [{ id: 'all', label: 'All' }, { id: 'stuck', label: `Waiting ${STUCK_DAYS}+ days` }, ...LEGS.map((l) => ({ id: l.id, label: l.label })), { id: 'declined', label: 'Declined' }]
const KIND_FILTERS: { id: 'all' | EvType; label: string }[] = [{ id: 'all', label: 'All EVs' }, ...(Object.entries(EV_TYPE_LABEL) as [EvType, string][]).map(([id, label]) => ({ id, label }))]

export function AdminDrivers() {
  const { db } = usePortal()
  const [leg, setLeg] = useState(() => new URLSearchParams(location.search).get('leg') ?? 'all')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<'all' | EvType>('all')
  const [partner, setPartner] = useState('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const stagesOf = (id: string): Stage[] | null => (id === 'all' || id === 'stuck' ? null : id === 'declined' ? ['declined'] : [...LEGS.find((l) => l.id === id)!.stages])
  const inLeg = (id: string, d: Driver) => (id === 'stuck' ? isStuck(d) : !stagesOf(id) || stagesOf(id)!.includes(d.stage))
  const withPartner = (d: Driver) =>
    partner === 'all' || d.bankId === partner || modelOf(d.modelId).maker === partner || (d.stage === 'linked' && (d.chargeId ?? 'p-uc') === partner)
  const base = db.drivers.filter((d) => (kind === 'all' || kindOf(d.modelId) === kind) && withPartner(d))
  const rows = base
    .filter((d) => inLeg(leg, d))
    .filter((d) => !q || (d.name + d.id).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const open = db.drivers.find((d) => d.id === openId)

  return (
    <>
      <PageHead title="Drivers" sub={`Everyone who asked for an EV in the driver app, and where they are now. Drivers at one step for ${STUCK_DAYS}+ days are marked.`} />
      <div className="gp-filterbar">
        <div className="gp-chips" role="group" aria-label="Filter by step">
          {FILTERS.map((f) => {
            return (
              <button key={f.id} aria-pressed={leg === f.id} onClick={() => setLeg(f.id)}>
                {f.label} <span>{base.filter((d) => inLeg(f.id, d)).length}</span>
              </button>
            )
          })}
        </div>
        <div className="gp-chips" role="group" aria-label="Filter by EV type">
          {KIND_FILTERS.map((f) => (
            <button key={f.id} aria-pressed={kind === f.id} onClick={() => setKind(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <label className="gp-field compact">
          <span className="gp-sr">Partner</span>
          <select value={partner} onChange={(e) => setPartner(e.target.value)}>
            <option value="all">All partners</option>
            {db.partners
              .filter((p) => p.type !== 'admin')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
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
                  <th>Where</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} className={isStuck(d) ? 'gp-stuck' : undefined} onClick={() => setOpenId(d.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(d.id)}>
                    <td>
                      <DriverCell d={d} />
                    </td>
                    <td>
                      {PLAN_LABEL[d.plan]}
                      <small>{d.plan === 'rent' ? 'Grab fleet' : partnerName(db, d.bankId)}</small>
                    </td>
                    <td>
                      {modelOf(d.modelId).name}
                      <small>{makerOf(db, d.modelId)}</small>
                    </td>
                    <td>
                      <StageBadge stage={d.stage} />
                    </td>
                    <td>
                      {ago(d.updatedAt)}
                      {isStuck(d) && <small className="gp-warn">Waiting {daysSince(d.updatedAt)} days</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No drivers match">Try another step or clear the search.</Empty>
        )}
      </Panel>
      {open && <DriverDrawer d={open} onClose={() => setOpenId(null)} />}
    </>
  )
}

function DriverDrawer({ d, onClose }: { d: Driver; onClose: () => void }) {
  const { db, mutate } = usePortal()
  const banks = db.partners.filter((p) => p.type === 'bank')
  const [bank, setBank] = useState(banks[0]?.id ?? '')
  const m = modelOf(d.modelId)
  const maker = makerOf(db, d.modelId)

  const sendToBank = () => {
    mutate((x) => {
      const y = x.drivers.find((z) => z.id === d.id)!
      y.stage = 'bank_review'
      y.bankId = bank
      y.loan = { amount: m.price, term: y.plan === 'own' ? 48 : m.kind === 'car' ? 60 : 36 }
      logEvent(y, 'Grab', `Pre-qualified, sent to ${partnerName(x, bank)}`)
    }, `${d.name} sent to ${partnerName(db, bank)}`)
    onClose()
  }
  const orderRental = () => {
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
        <button className="gp-btn" onClick={orderRental}>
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
          <button className="gp-btn" onClick={sendToBank} disabled={!bank}>
            Pre-qualify and send to bank
          </button>
        </>
      )
    ) : d.stage === 'declined' ? (
      <button className="gp-btn" onClick={orderRental}>
        Offer the rental plan instead
      </button>
    ) : undefined

  return (
    <Drawer title={d.name} sub={<>{d.id}, {d.area}, {d.phone}</>} onClose={onClose} footer={footer}>
      <p>
        <StageBadge stage={d.stage} /> {PLAN_LABEL[d.plan]}, {m.name} from {maker}
      </p>
      <dl className="gp-facts">
        <div><dt>Driving with Grab</dt><dd>{d.tenure} years</dd></div>
        <div><dt>Rating</dt><dd><Icon name="star" size={14} /> {d.rating.toFixed(2)}</dd></div>
        <div><dt>Trips, last 30 days</dt><dd>{d.trips30}</dd></div>
        <div><dt>Average earnings</dt><dd>{usd(d.avgDaily)} a day</dd></div>
      </dl>
      {d.stage === 'lead' && (
        <p className="gp-note">
          Pre-qualify when the driver has 2+ years with Grab and a rating of 4.7 or more.{' '}
          {d.tenure >= 2 && d.rating >= 4.7 ? 'This driver qualifies.' : 'This driver is below the bar; consider the rental plan.'}
        </p>
      )}
      <h3 className="gp-dh">History</h3>
      <Timeline events={d.events} />
    </Drawer>
  )
}
