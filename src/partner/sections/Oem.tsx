import { useState } from 'react'
import { logEvent, usePortal } from '../store'
import { PLAN_LABEL, STAGE_LABEL, ago, modelOf, partnerName, usd } from '../data'
import type { DB } from '../data'
import type { Driver, Stage } from '../data'
import { Badge, Drawer, DriverCell, Empty, Icon, PageHead, Panel, Relay, Stat, StatusBadge, Timeline } from '../ui'
import { linkTo } from '../../router'

const COLS: { stage: Stage; next?: Stage; action?: string }[] = [
  { stage: 'ordered', next: 'prep', action: 'Start preparing' },
  { stage: 'prep', next: 'ready', action: 'Mark ready for pickup' },
  { stage: 'ready', next: 'active', action: 'Record handover' },
  { stage: 'active' },
]

const fundedBy = (db: DB, d: Driver) => (d.bankId ? partnerName(db, d.bankId) : 'Grab rental fleet')

/** Each manufacturer only sees drivers, stock and claims for its own vehicles. */
function useMaker() {
  const { db, me } = usePortal()
  const models = db.models.filter((m) => m.maker === me!.id)
  const ids = models.map((m) => m.id)
  const drivers = db.drivers.filter((d) => ids.includes(d.modelId))
  const claims = db.claims.filter((c) => drivers.some((d) => d.id === c.driverId))
  return { models, drivers, claims }
}

/* ---------------- overview ---------------- */
export function OemOverview() {
  const { me } = usePortal()
  const { models, drivers, claims } = useMaker()
  const queue = drivers.filter((d) => ['ordered', 'prep', 'ready'].includes(d.stage))
  const open = claims.filter((c) => c.status === 'open')
  const low = models.filter((m) => m.stock < 4)
  return (
    <>
      <PageHead title={`Good day, ${me!.name}`} sub="Every order here already has financing behind it." />
      <div className="gp-stats">
        <Stat label="Orders to deliver" value={queue.length} note={`${queue.filter((d) => d.stage === 'ready').length} ready for pickup`} />
        <Stat label="Models low on stock" value={low.length} note="Under 4 vehicles" tone={low.length ? 'warn' : undefined} />
        <Stat label="Open warranty claims" value={open.length} />
        <Stat label="EVs on the road" value={drivers.filter((d) => d.stage === 'active' || d.stage === 'linked').length} tone="up" note="Handed over through Grab" />
      </div>
      <Panel title="Where drivers buying your EVs are">
        <Relay drivers={drivers} mine="oem" />
      </Panel>
      <div className="gp-cols">
        <Panel title="Next handovers" action={<a className="gp-link" {...linkTo('/partner/app/orders')}>Open orders</a>} flush>
          {queue.length ? (
            <ul className="gp-list">
              {queue.slice(0, 5).map((d) => (
                <li key={d.id}>
                  <DriverCell d={d} />
                  <span className="gp-list-meta">
                    {modelOf(d.modelId).name}
                    <small>{STAGE_LABEL[d.stage]}</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No orders in progress" />
          )}
        </Panel>
        <Panel title="Stock">
          <ul className="gp-list plain">
            {models.map((m) => (
              <li key={m.id}>
                <span>{m.name}</span>
                <span className="gp-list-meta">
                  {m.stock} in stock {low.includes(m) && <Badge tone="amber">Low</Badge>}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}

/* ---------------- orders board ---------------- */
export function OemOrders() {
  const { db, mutate, me } = usePortal()
  const { drivers } = useMaker()
  const [openId, setOpenId] = useState<string | null>(null)
  const [plate, setPlate] = useState('')
  const open = db.drivers.find((d) => d.id === openId)

  const advance = (d: Driver, next: Stage, extra?: string) => {
    mutate((x) => {
      const y = x.drivers.find((z) => z.id === d.id)!
      y.stage = next
      if (next === 'prep') logEvent(y, me!.name, 'Vehicle in preparation')
      if (next === 'ready') logEvent(y, me!.name, `Ready for pickup at ${me!.name} Phnom Penh`)
      if (next === 'active') {
        logEvent(y, me!.name, `Handed over${extra ? ', plate ' + extra : ''}. EV driver app switched on`)
        const m = x.models.find((mm) => mm.id === y.modelId)
        if (m) m.stock = Math.max(0, m.stock - 1)
      }
    }, next === 'active' ? `Handed over to ${d.name}. Their app is now in EV mode.` : `${d.name}: ${STAGE_LABEL[next].toLowerCase()}`)
  }

  return (
    <>
      <PageHead title="Vehicle orders" sub="Move each order along as the vehicle gets ready. Drivers see every step in their app." />
      <div className="gp-board">
        {COLS.map((c) => {
          const cards = drivers.filter((d) => d.stage === c.stage)
          return (
            <section key={c.stage} className="gp-col">
              <header>
                <h2>{c.stage === 'active' ? 'Handed over' : STAGE_LABEL[c.stage]}</h2>
                <Badge>{cards.length}</Badge>
              </header>
              {cards.map((d) => (
                <article key={d.id} className="gp-card">
                  <button className="gp-card-main" onClick={() => setOpenId(d.id)}>
                    <b>{d.name}</b>
                    <span>{modelOf(d.modelId).name}</span>
                    <small>
                      {fundedBy(db, d)}, updated {ago(d.updatedAt)}
                    </small>
                  </button>
                  {c.next && c.next !== 'active' && (
                    <button className="gp-btn small outline" onClick={() => advance(d, c.next!)}>
                      {c.action}
                    </button>
                  )}
                  {c.next === 'active' && (
                    <button
                      className="gp-btn small"
                      onClick={() => {
                        setPlate('')
                        setOpenId(d.id)
                      }}
                    >
                      {c.action}
                    </button>
                  )}
                </article>
              ))}
              {!cards.length && <p className="gp-col-empty">Nothing here</p>}
            </section>
          )
        })}
      </div>
      {open && (
        <Drawer
          title={open.name}
          sub={<>{open.id}, {open.phone}</>}
          onClose={() => setOpenId(null)}
          footer={
            open.stage === 'ready' && (
              <>
                <label className="gp-field grow">
                  <span>Plate number</span>
                  <input value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="2AB-1234" />
                </label>
                <button
                  className="gp-btn"
                  disabled={plate.trim().length < 5}
                  onClick={() => {
                    advance(open, 'active', plate.trim())
                    setOpenId(null)
                  }}
                >
                  Record handover
                </button>
              </>
            )
          }
        >
          <dl className="gp-facts">
            <div><dt>Vehicle</dt><dd>{modelOf(open.modelId).name}</dd></div>
            <div><dt>Paid by</dt><dd>{fundedBy(db, open)}</dd></div>
            <div><dt>Plan</dt><dd>{PLAN_LABEL[open.plan]}</dd></div>
          </dl>
          {open.stage === 'ready' && <p className="gp-note">Check the driver's ID against their Grab profile, then enter the plate. Their app switches to EV mode at once.</p>}
          <h3 className="gp-dh">History</h3>
          <Timeline events={open.events} />
        </Drawer>
      )}
    </>
  )
}

/* ---------------- warranty ---------------- */
export function OemWarranty() {
  const { db, mutate } = usePortal()
  const { claims } = useMaker()
  const name = (id: string) => db.drivers.find((d) => d.id === id)?.name ?? id
  const set = (id: string, status: 'approved' | 'rejected' | 'done', msg: string) =>
    mutate((x) => {
      x.claims.find((c) => c.id === id)!.status = status
    }, msg)
  return (
    <>
      <PageHead title="Warranty claims" sub="Claims raised at partner centres for EVs sold through Grab. Battery covered for 5 years." />
      <Panel flush>
        <div className="gp-tablewrap">
          <table className="gp-table">
            <thead>
              <tr>
                <th>Claim</th>
                <th>Driver</th>
                <th>Problem</th>
                <th>Centre</th>
                <th className="num">Cost</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {claims.map((c) => (
                <tr key={c.id} className="static">
                  <td>
                    {c.id}
                    <small>{ago(c.at)}</small>
                  </td>
                  <td>{name(c.driverId)}</td>
                  <td>{c.issue}</td>
                  <td>{c.centre}</td>
                  <td className="num">{c.cost ? usd(c.cost) : 'To quote'}</td>
                  <td>
                    <StatusBadge s={c.status} />
                  </td>
                  <td className="gp-actions">
                    {c.status === 'open' && (
                      <>
                        <button className="gp-btn small outline" onClick={() => set(c.id, 'rejected', `${c.id} rejected. The centre will explain to the driver.`)}>
                          Reject
                        </button>
                        <button className="gp-btn small" onClick={() => set(c.id, 'approved', `${c.id} approved. The centre can start the repair.`)}>
                          Approve
                        </button>
                      </>
                    )}
                    {c.status === 'approved' && (
                      <button className="gp-btn small outline" onClick={() => set(c.id, 'done', `${c.id} marked repaired`)}>
                        Mark repaired
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}

/* ---------------- stock ---------------- */
export function OemStock() {
  const { mutate } = usePortal()
  const { models, drivers } = useMaker()
  const allocated = (id: string) => drivers.filter((d) => d.modelId === id && ['ordered', 'prep', 'ready'].includes(d.stage)).length
  const bump = (id: string, n: number) =>
    mutate((x) => {
      const m = x.models.find((y) => y.id === id)!
      m.stock = Math.max(0, m.stock + n)
    })
  return (
    <>
      <PageHead title="Stock" sub="Vehicles available for Grab drivers. Grab only offers models with stock." />
      <div className="gp-models">
        {models.map((m) => {
          const a = allocated(m.id)
          return (
            <section key={m.id} className="gp-model">
              <Icon name="car" size={28} />
              <h2>{m.name}</h2>
              <p>
                {m.battery} kWh battery, {m.range} km range, {usd(m.price)}
              </p>
              <div className="gp-stepper">
                <button className="gp-iconbtn" aria-label={`One less ${m.name}`} onClick={() => bump(m.id, -1)}>
                  −
                </button>
                <b>{m.stock}</b>
                <button className="gp-iconbtn" aria-label={`One more ${m.name}`} onClick={() => bump(m.id, 1)}>
                  +
                </button>
                <span>in stock</span>
              </div>
              <p className={m.stock < a ? 'gp-error' : 'gp-fine'}>
                {a} on order for Grab drivers{m.stock < a ? '. Not enough stock to cover them.' : ''}
              </p>
            </section>
          )
        })}
      </div>
    </>
  )
}
