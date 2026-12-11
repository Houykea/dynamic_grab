import { useState } from 'react'
import { logEvent, usePortal } from '../store'
import { APP_STATUS, LEGS, ONBOARD_STEPS, PLAN_LABEL, TYPE_LABEL, ago, day, fileSize, initialsOf, makerOf, modelOf, partnerName, stepOf, usd } from '../data'
import type { AppStatus, Application, Driver, Stage } from '../data'
import { Badge, Drawer, DriverCell, Empty, Icon, PageHead, Panel, Relay, StageBadge, Stat, Timeline } from '../ui'
import { linkTo, navigate } from '../../router'

const APP_TONE: Record<AppStatus, 'amber' | 'blue' | 'red' | 'green'> = { pending: 'amber', qualified: 'blue', not_qualified: 'red', active: 'green' }

/* ---------------- overview ---------------- */
export function AdminOverview() {
  const { db } = usePortal()
  const partners = db.partners.filter((p) => p.type !== 'admin')
  const leads = db.drivers.filter((d) => d.stage === 'lead')
  const pendingApps = db.applications.filter((a) => a.status === 'pending')
  const contracts = db.applications.filter((a) => a.status === 'qualified')
  const toReview = db.promotions.filter((p) => p.status === 'review')
  const toPay = db.settlements.filter((s) => s.status === 'confirmed')
  const onRoad = db.drivers.filter((d) => d.stage === 'active' || d.stage === 'linked')
  const todo = [
    { n: pendingApps.length, label: 'new partners to review', to: '/partner/app/partners?tab=new' },
    { n: contracts.length, label: 'qualified partners waiting for a contract', to: '/partner/app/partners?tab=new' },
    { n: toReview.length, label: 'promotions to review and roll out', to: '/partner/app/promotions' },
    { n: leads.length, label: 'drivers to pre-qualify', to: '/partner/app/drivers?leg=grab' },
    { n: toPay.length, label: 'confirmed statements to pay', to: '/partner/app/settlements' },
  ]
  return (
    <>
      <PageHead title="EV partnerships" sub="Banks, manufacturers and charging stations working with Grab, and the drivers they serve." />
      <div className="gp-stats">
        <Stat label="Active partners" value={partners.length} note={`${pendingApps.length + contracts.length} new partners in progress`} />
        <Stat label="Promotions live" value={db.promotions.filter((p) => p.status === 'live').length} note={`${toReview.length} waiting for review`} tone={toReview.length ? 'warn' : undefined} />
        <Stat label="Drivers in the programme" value={db.drivers.length} />
        <Stat label="EVs on the road" value={onRoad.length} tone="up" note={`${db.drivers.filter((d) => d.stage === 'linked').length} charging at the Grab price`} />
      </div>
      <div className="gp-cols">
        <Panel title="Waiting for Grab" flush>
          <ul className="gp-list">
            {todo.map((t) => (
              <li key={t.label}>
                <a className="gp-todo" {...linkTo(t.to)}>
                  <b>{t.n}</b> {t.label}
                  <Icon name="arrow" size={16} />
                </a>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Partners" action={<a className="gp-link" {...linkTo('/partner/app/partners')}>Manage partners</a>} flush>
          <ul className="gp-list">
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
                  {db.promotions.filter((x) => x.partnerId === p.id && x.status === 'live').length} live promotions
                  <small>since {day(p.since)}</small>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="The driver relay" action={<span className="gp-fine">Select a leg to see its drivers</span>}>
        <Relay drivers={db.drivers} mine="admin" onLeg={(leg) => navigate('/partner/app/drivers?leg=' + leg)} />
      </Panel>
    </>
  )
}

/* ---------------- partners: existing + new ---------------- */
export function AdminPartners() {
  const { db } = usePortal()
  const [tab, setTab] = useState<'existing' | 'new'>(() => (new URLSearchParams(location.search).get('tab') === 'new' ? 'new' : 'existing'))
  const [openRef, setOpenRef] = useState<string | null>(null)
  const existing = db.partners.filter((p) => p.type !== 'admin')
  const fresh = db.applications.filter((a) => a.status !== 'active').sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  const open = db.applications.find((a) => a.ref === openRef)

  return (
    <>
      <PageHead title="Partners" sub="Existing partners, and companies that reached out to partner with Grab." />
      <div className="gp-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'existing'} onClick={() => setTab('existing')}>
          Existing partners <Badge tone="green">{existing.length}</Badge>
        </button>
        <button role="tab" aria-selected={tab === 'new'} onClick={() => setTab('new')}>
          New partners <Badge tone="amber">{fresh.filter((a) => a.status !== 'not_qualified').length}</Badge>
        </button>
      </div>

      {tab === 'existing' ? (
        <Panel flush>
          <div className="gp-tablewrap">
            <table className="gp-table">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Type</th>
                  <th>Contact</th>
                  <th>Partner since</th>
                  <th>Contract</th>
                  <th className="num">Live promotions</th>
                </tr>
              </thead>
              <tbody>
                {existing.map((p) => (
                  <tr key={p.id} className="static">
                    <td>
                      <span className="gp-person">
                        <span className={'gp-org ' + p.type}>{p.initials}</span>
                        <b>{p.name}</b>
                      </span>
                    </td>
                    <td>{TYPE_LABEL[p.type]}</td>
                    <td>
                      {p.contact}
                      <small>{p.email}</small>
                    </td>
                    <td>{day(p.since)}</td>
                    <td>{p.contract ? <span className="gp-file"><Icon name="file" size={15} /> {p.contract.name}</span> : <span className="gp-fine">Signed offline</span>}</td>
                    <td className="num">{db.promotions.filter((x) => x.partnerId === p.id && x.status === 'live').length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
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
const FILTERS = [{ id: 'all', label: 'All' }, ...LEGS.map((l) => ({ id: l.id, label: l.label })), { id: 'declined', label: 'Declined' }]

export function AdminDrivers() {
  const { db } = usePortal()
  const [leg, setLeg] = useState(() => new URLSearchParams(location.search).get('leg') ?? 'all')
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const stagesOf = (id: string): Stage[] | null => (id === 'all' ? null : id === 'declined' ? ['declined'] : [...LEGS.find((l) => l.id === id)!.stages])
  const st = stagesOf(leg)
  const rows = db.drivers
    .filter((d) => !st || st.includes(d.stage))
    .filter((d) => !q || (d.name + d.id).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const open = db.drivers.find((d) => d.id === openId)

  return (
    <>
      <PageHead title="Drivers" sub="Everyone who asked for an EV in the driver app, and where they are now." />
      <div className="gp-filterbar">
        <div className="gp-chips" role="group" aria-label="Filter by leg">
          {FILTERS.map((f) => {
            const s = stagesOf(f.id)
            return (
              <button key={f.id} aria-pressed={leg === f.id} onClick={() => setLeg(f.id)}>
                {f.label} <span>{db.drivers.filter((d) => !s || s.includes(d.stage)).length}</span>
              </button>
            )
          })}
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
                  <th>Where</th>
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
                      <small>{d.plan === 'rent' ? 'Grab fleet' : partnerName(db, d.bankId)}</small>
                    </td>
                    <td>
                      {modelOf(d.modelId).name}
                      <small>{makerOf(db, d.modelId)}</small>
                    </td>
                    <td>
                      <StageBadge stage={d.stage} />
                    </td>
                    <td>{ago(d.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No drivers match">Try another leg or clear the search.</Empty>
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
