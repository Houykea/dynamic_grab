import { useMemo, useState } from 'react'
import { usePortal } from '../store'
import { CHARGE, ago, day, dayTime, grabPrice, khr } from '../data'
import type { Driver, Session } from '../data'
import { STATIONS } from '../stations'
import { Badge, DriverCell, Empty, PageHead, Panel, Relay, Stat } from '../ui'
import { linkTo } from '../router'

const discountOf = (s: Session) => s.kwh * CHARGE.publicPrice * CHARGE.discount
const paidOf = (s: Session) => s.kwh * grabPrice
const grabShareOf = (s: Session) => discountOf(s) * CHARGE.grabFunds
const within = (iso: string, days: number) => Date.now() - new Date(iso).getTime() < days * 86400_000

function useCharge() {
  const { db, me } = usePortal()
  return useMemo(() => {
    // Each charging partner sees only the drivers who linked with them; drivers not linked yet can pick either
    const linked = db.drivers.filter((d) => d.stage === 'linked' && (d.chargeId ?? 'p-uc') === me?.id)
    const ids = new Set(linked.map((d) => d.id))
    const waiting = db.drivers.filter((d) => d.stage === 'active')
    const sessions = db.sessions.filter((s) => ids.has(s.driverId))
    const s30 = sessions.filter((s) => within(s.at, 30))
    const by = (d: Driver) => sessions.filter((s) => s.driverId === d.id)
    return { linked, waiting, s30, by, sessions, drivers: db.drivers }
  }, [db.drivers, db.sessions, me?.id])
}

/* ---------------- overview ---------------- */
export function ChargeOverview() {
  const { me, db } = usePortal()
  const { linked, waiting, s30, drivers } = useCharge()
  const kwh = s30.reduce((a, s) => a + s.kwh, 0)
  const busiest = Object.entries(
    s30.reduce<Record<string, number>>((m, s) => ((m[s.station] = (m[s.station] ?? 0) + s.kwh), m), {}),
  ).sort((a, b) => b[1] - a[1])
  const online = Object.values(db.stations).filter(Boolean).length
  return (
    <>
      <PageHead title={`Good day, ${me!.name}`} sub={`Grab drivers pay ${khr(grabPrice)} per kWh at your chargers instead of ${khr(CHARGE.publicPrice)}.`} />
      <div className="gp-stats">
        <Stat label="Linked Grab drivers" value={linked.length} note={`${waiting.length} on the road, not linked yet`} />
        <Stat label="Energy, last 30 days" value={Math.round(kwh).toLocaleString() + ' kWh'} note={`${s30.length} sessions`} tone="up" />
        <Stat label="Paid by drivers" value={khr(s30.reduce((a, s) => a + paidOf(s), 0))} note="At the Grab price" />
        <Stat label="Grab owes you" value={khr(s30.reduce((a, s) => a + grabShareOf(s), 0))} note="Half the discount, paid monthly" />
      </div>
      <Panel title="The driver journey">
        <Relay drivers={drivers} mine="charging" />
      </Panel>
      <div className="gp-cols">
        <Panel title="EV drivers not linked yet" action={<a className="gp-link" {...linkTo('/partner/app/drivers')}>All drivers</a>} flush>
          {waiting.length ? (
            <ul className="gp-list">
              {waiting.map((d) => (
                <li key={d.id}>
                  <DriverCell d={d} />
                  <span className="gp-list-meta">
                    EV since {day(d.updatedAt)}
                    <small>Grab reminds them in the app</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Every EV driver is linked" />
          )}
        </Panel>
        <Panel title="Busiest stations, last 30 days" action={<span className="gp-fine">{online} of {Object.keys(db.stations).length} online</span>}>
          <ul className="gp-bars">
            {busiest.map(([name, v]) => (
              <li key={name}>
                <span>{name}</span>
                <span className="gp-bar">
                  <i style={{ width: (v / busiest[0][1]) * 100 + '%' }} />
                </span>
                <b>{Math.round(v)} kWh</b>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}

/* ---------------- drivers ---------------- */
export function ChargeDrivers() {
  const { linked, waiting, by } = useCharge()
  const [tab, setTab] = useState<'linked' | 'waiting'>('linked')
  return (
    <>
      <PageHead title="Grab drivers" sub="Drivers link their account once from the Grab app. They log in on your page; Grab never sees their password." />
      <div className="gp-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'linked'} onClick={() => setTab('linked')}>
          Linked <Badge tone="green">{linked.length}</Badge>
        </button>
        <button role="tab" aria-selected={tab === 'waiting'} onClick={() => setTab('waiting')}>
          Not linked yet <Badge>{waiting.length}</Badge>
        </button>
      </div>
      <Panel flush>
        {tab === 'linked' ? (
          <div className="gp-tablewrap">
            <table className="gp-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Your account</th>
                  <th className="num">Sessions</th>
                  <th className="num">Energy</th>
                  <th className="num">Driver saved</th>
                  <th>Last charge</th>
                </tr>
              </thead>
              <tbody>
                {linked.map((d) => {
                  const ss = by(d)
                  return (
                    <tr key={d.id} className="static">
                      <td>
                        <DriverCell d={d} />
                      </td>
                      <td>{d.ucAccount}</td>
                      <td className="num">{ss.length}</td>
                      <td className="num">{Math.round(ss.reduce((a, s) => a + s.kwh, 0))} kWh</td>
                      <td className="num">{khr(ss.reduce((a, s) => a + discountOf(s), 0))}</td>
                      <td>{ss[0] ? ago(ss[0].at) : 'Not yet'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : waiting.length ? (
          <ul className="gp-list">
            {waiting.map((d) => (
              <li key={d.id}>
                <DriverCell d={d} />
                <span className="gp-list-meta">
                  EV since {day(d.updatedAt)}
                  <small>Pays {khr(CHARGE.publicPrice)}/kWh until linked</small>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Every EV driver is linked" />
        )}
      </Panel>
    </>
  )
}

/* ---------------- sessions ---------------- */
export function ChargeSessions() {
  const { db } = usePortal()
  const { sessions } = useCharge()
  const [station, setStation] = useState('all')
  const rows = sessions.filter((s) => station === 'all' || s.station === station)
  const name = (id: string) => db.drivers.find((d) => d.id === id)?.name ?? id
  const sum = (f: (s: Session) => number) => rows.reduce((a, s) => a + f(s), 0)
  const names = [...new Set(sessions.map((s) => s.station))]
  return (
    <>
      <PageHead
        title="Charging sessions"
        sub={`Each session by a linked driver is priced at ${khr(grabPrice)}/kWh. Grab pays back ${CHARGE.grabFunds * 100}% of the discount.`}
        actions={
          <label className="gp-field compact">
            <span className="gp-sr">Station</span>
            <select value={station} onChange={(e) => setStation(e.target.value)}>
              <option value="all">All stations</option>
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        }
      />
      <Panel flush>
        <div className="gp-tablewrap">
          <table className="gp-table">
            <thead>
              <tr>
                <th>Session</th>
                <th>Driver</th>
                <th>Station</th>
                <th className="num">Energy</th>
                <th className="num">Driver paid</th>
                <th className="num">Discount</th>
                <th className="num">Grab pays you</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 60).map((s) => (
                <tr key={s.id} className="static">
                  <td>
                    {s.id}
                    <small>{dayTime(s.at)}</small>
                  </td>
                  <td>{name(s.driverId)}</td>
                  <td>{s.station}</td>
                  <td className="num">{s.kwh} kWh</td>
                  <td className="num">{khr(paidOf(s))}</td>
                  <td className="num">{khr(discountOf(s))}</td>
                  <td className="num">{khr(grabShareOf(s))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>
                  {rows.length} sessions{rows.length > 60 ? ', latest 60 shown' : ''}
                </td>
                <td className="num">{Math.round(sum((s) => s.kwh))} kWh</td>
                <td className="num">{khr(sum(paidOf))}</td>
                <td className="num">{khr(sum(discountOf))}</td>
                <td className="num">{khr(sum(grabShareOf))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Panel>
    </>
  )
}

/* ---------------- stations ---------------- */
export function ChargeStations() {
  const { db, mutate } = usePortal()
  const chargers = STATIONS.filter((s) => s.kind === 'charge')
  return (
    <>
      <PageHead title="Stations" sub="Stations you switch on appear on the Grab driver map. Drivers only see chargers that fit their vehicle first." />
      <div className="gp-stations">
        {chargers.map((s) => {
          const on = db.stations[s.id]
          return (
            <section key={s.id} className={'gp-station' + (on ? '' : ' off')}>
              <header>
                <h2>{s.name}</h2>
                <label className="gp-switch">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      mutate((x) => {
                        x.stations[s.id] = !on
                      }, `${s.name} ${on ? 'hidden from' : 'shown on'} the driver map`)
                    }
                  />
                  <span>{on ? 'On driver map' : 'Hidden'}</span>
                </label>
              </header>
              <p>
                {s.area}, {s.hours}
              </p>
              <ul className="gp-plugs">
                {s.plugs!.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <p className="gp-fine">
                {s.fits ? 'Fits 2- and 3-wheel EVs (AC Type 2)' : 'Car plugs only: shown to drivers last'}
                {on && `. ${s.free} of ${s.total} free now.`}
              </p>
            </section>
          )
        })}
      </div>
    </>
  )
}
