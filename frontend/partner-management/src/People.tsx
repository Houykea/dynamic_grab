/** Accounts. Grab looks up drivers and looks after portal sign-ins; everyone can change their own password. */
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../../partner-web-portal/src/store'
import { TYPE_LABEL, ago, day, partnerName, usd } from '../../partner-web-portal/src/data'
import { VEHICLE_LABEL, server } from '../../partner-web-portal/src/api'
import type { VehicleType } from '../../partner-web-portal/src/api'
import { sayError, useSend } from '../../partner-web-portal/src/useApi'
import { Badge, Drawer, Empty, Icon, PageHead, Panel, PracticeTag } from '../../partner-web-portal/src/ui'
import { ErrorLine, Facts } from '../../partner-web-portal/src/sections/ApiUi'
import { EarningsBars } from '../../partner-web-portal/src/sections/GrabDocs'
import { TableSkeleton } from '../../partner-web-portal/src/sections/Skeleton'

type Account = { id: string; role: 'partner' | 'grab'; login: string; name: string; partner_id: string | null; disabled_at: string | null; last_sign_in: string | null; created_at: string }
type DriverAccount = {
  id: string
  name: string
  phone: string
  disabled_at: string | null
  created_at: string
  grab_driver_id: string | null
  area: string
  vehicle: VehicleType
  months_on_grab: number | null
  trips_per_month: number | null
  rating: number | null
  monthly_earnings: { month: string; earnings_usd: number }[] | null
  is_practice: boolean // made-up numbers, not from Grab
}
type Made = { login: string; password: string }
type People = { accounts: Account[]; drivers: DriverAccount[]; made?: Made }

function usePeople() {
  const [people, setPeople] = useState<People | null>(null)
  const [failed, setFailed] = useState('')
  const load = useCallback(() => {
    server<People>('/people').then(
      (p) => {
        setPeople(p)
        setFailed('')
      },
      (e) => setFailed(sayError(e)),
    )
  }, [])
  useEffect(() => {
    load()
    const timer = setInterval(load, 10_000)
    return () => clearInterval(timer)
  }, [load])
  const form = useSend()
  /** Makes one change and shows the new list. */
  const change = async (path: string, body: object) => {
    let made: Made | undefined
    const ok = await form.send(async () => {
      const next = await server<People>('/people/' + path, body)
      made = next.made
      setPeople(next)
    })
    return ok && { made }
  }
  return { people, failed, change, ...form }
}

/** The new password, shown once. */
function NewPassword({ made, onClose }: { made: Made; onClose: () => void }) {
  const { toast } = usePortal()
  const copy = () => navigator.clipboard?.writeText(made.password).then(() => toast('Password copied'), () => toast('Select the password to copy it'))
  return (
    <div className="ob-alert" role="status">
      <span>
        New password for <b>{made.login}</b>: <code className="ob-code">{made.password}</code> You see it only once. Copy it and send it to them.
      </span>
      <span className="ob-row">
        <button className="gp-btn small outline" onClick={copy}>
          <Icon name="copy" size={15} /> Copy
        </button>
        <button className="gp-btn small outline" onClick={onClose}>
          Done
        </button>
      </span>
    </div>
  )
}

/* ---------------- drivers ---------------- */
const DriverStatus = ({ d }: { d: DriverAccount }) => (d.disabled_at ? <Badge tone="red">Switched off</Badge> : <Badge tone="green">Active</Badge>)

export function SignUps() {
  const { people, failed } = usePeople()
  const [openId, setOpenId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const all = people?.drivers ?? []
  const rows = all.filter((d) => (d.name + ' ' + (d.grab_driver_id ?? '') + ' ' + d.phone).toLowerCase().includes(q.toLowerCase()))
  const open = all.find((d) => d.id === openId)
  return (
    <>
      <PageHead title="Driver accounts" sub="Drivers who signed up in the app. They can apply for a loan or rental right away." />
      <ErrorLine>{failed}</ErrorLine>
      {!people && !failed && <TableSkeleton cols={5} />}
      {people && (
        <>
          <div className="gp-filterbar">
            <label className="gp-search">
              <Icon name="search" size={18} />
              <span className="gp-sr">Search drivers</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or driver ID" />
            </label>
          </div>
          <Panel flush>
            {rows.length ? (
              <div className="gp-tablewrap">
                <table className="gp-table">
                  <thead>
                    <tr>
                      <th>Driver</th>
                      <th>Phone</th>
                      <th>Vehicle</th>
                      <th>Status</th>
                      <th>Signed up</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((d) => (
                      <tr key={d.id} onClick={() => setOpenId(d.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(d.id)}>
                        <td>
                          <b>{d.name}</b>
                          <small>{d.grab_driver_id}</small>
                        </td>
                        <td>{d.phone}</td>
                        <td>
                          {VEHICLE_LABEL[d.vehicle]}
                          <small>{d.area}</small>
                        </td>
                        <td>
                          <DriverStatus d={d} />
                        </td>
                        <td>{ago(d.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title={q.trim() ? 'No drivers match' : 'No drivers yet'}>{q.trim() ? 'Clear the search.' : 'Drivers appear here when they sign up in the app.'}</Empty>
            )}
          </Panel>
        </>
      )}
      {open && (
        <Drawer title={open.name} sub={[open.grab_driver_id, open.phone].filter(Boolean).join(', ')} onClose={() => setOpenId(null)}>
          <div className="ax-stack">
            <div>
              <DriverStatus d={open} />
            </div>
            <Facts
              rows={[
                ['Drives in', open.area],
                ['Vehicle', VEHICLE_LABEL[open.vehicle]],
                ['Signed up', day(open.created_at)],
              ]}
            />
            <DriverRecord d={open} />
          </div>
        </Drawer>
      )}
    </>
  )
}

/** Grab's record of this driver. It becomes the income report the bank reads. */
function DriverRecord({ d }: { d: DriverAccount }) {
  const months = d.monthly_earnings ?? []
  const average = months.length ? months.reduce((sum, m) => sum + m.earnings_usd, 0) / months.length : null
  return (
    <>
      <h3 className="gp-dh pe-title">
        Grab record {d.is_practice && <PracticeTag />}
      </h3>
      {d.grab_driver_id ? (
        <>
          <Facts
            rows={[
              ['Grab driver ID', d.grab_driver_id],
              ['Months with Grab', d.months_on_grab],
              ['Trips a month', d.trips_per_month],
              ['Rating', d.rating == null ? null : d.rating.toFixed(1) + ' / 5'],
              ['Earns a month', average == null ? null : usd(average)],
            ]}
          />
          {months.length > 0 && <EarningsBars months={months} />}
        </>
      ) : (
        <p className="gp-fine">Grab has no record for this phone number.</p>
      )}
    </>
  )
}

/* ---------------- portal accounts ---------------- */
export function Accounts() {
  const { db, session } = usePortal()
  const { people, failed, change, busy, error, setError } = usePeople()
  const [adding, setAdding] = useState(false)
  const [made, setMade] = useState<Made>()
  const [f, setF] = useState({ partnerId: 'p-grab', name: '', email: '' })
  // Partners that were invited open their own first account
  const companies = db.partners.filter((p) => p.status !== 'invited')
  const add = async (e: FormEvent) => {
    e.preventDefault()
    const done = await change('add', f)
    if (!done) return
    setMade(done.made)
    setAdding(false)
    setF({ partnerId: 'p-grab', name: '', email: '' })
  }
  return (
    <>
      <PageHead
        title="Portal accounts"
        sub="People who can sign in here."
        actions={
          <button className="gp-btn" onClick={() => (setError(''), setAdding(true))}>
            <Icon name="plus" size={17} /> Add account
          </button>
        }
      />
      {made && <NewPassword made={made} onClose={() => setMade(undefined)} />}
      <ErrorLine>{failed || (adding ? '' : error)}</ErrorLine>
      {!people && !failed && <TableSkeleton cols={4} />}
      {people && (
        <Panel flush>
          <div className="gp-tablewrap">
            <table className="gp-table pe-static">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Company</th>
                  <th>Last sign-in</th>
                  <th>
                    <span className="gp-sr">Change</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {people.accounts.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <b>{a.name}</b>
                      <small>{a.login}</small>
                    </td>
                    <td>{a.role === 'grab' ? 'Grab' : partnerName(db, a.partner_id ?? undefined)}</td>
                    <td>{a.disabled_at ? <Badge tone="red">Switched off</Badge> : a.last_sign_in ? ago(a.last_sign_in) : 'Never'}</td>
                    <td>
                      {a.login !== session!.login && (
                        <span className="ob-row">
                          <button
                            className="gp-btn small outline"
                            disabled={busy}
                            onClick={async () => {
                              const done = await change('reset', { id: a.id })
                              if (done) setMade(done.made)
                            }}
                          >
                            New password
                          </button>
                          <button className="gp-btn small outline" disabled={busy} onClick={() => change('switch', { id: a.id, off: !a.disabled_at })}>
                            {a.disabled_at ? 'Switch on' : 'Switch off'}
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {adding && (
        <Drawer title="Add an account" onClose={() => setAdding(false)}>
          <form className="gp-form plain" onSubmit={add} noValidate>
            <label className="gp-field">
              <span>Company</span>
              <select value={f.partnerId} onChange={(e) => setF({ ...f, partnerId: e.target.value })}>
                {companies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({TYPE_LABEL[p.type]})
                  </option>
                ))}
              </select>
            </label>
            <label className="gp-field">
              <span>Full name</span>
              <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </label>
            <label className="gp-field">
              <span>Work email</span>
              <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              <small>They sign in with this email.</small>
            </label>
            <ErrorLine>{error}</ErrorLine>
            <button className="gp-btn" disabled={busy}>
              Add account
            </button>
          </form>
        </Drawer>
      )}
    </>
  )
}
