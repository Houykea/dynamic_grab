/** Accounts. Grab checks new drivers and looks after sign-ins; everyone can change their own password. */
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../store'
import { TYPE_LABEL, ago, day, partnerName, usd } from '../data'
import { VEHICLE_LABEL, server } from '../api'
import type { VehicleType } from '../api'
import { sayError, useSend } from '../useApi'
import { Badge, Drawer, Empty, Icon, PageHead, Panel, PracticeTag } from '../ui'
import { ErrorLine, Facts } from './ApiUi'
import { EarningsBars } from './GrabDocs'
import { TableSkeleton } from './Skeleton'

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
  status: 'new' | 'pending' | 'verified' | 'sent_back' // new: signed up, but has not asked for the check
  note: string | null
  months_on_grab: number | null
  trips_per_month: number | null
  rating: number | null
  monthly_earnings: { month: string; earnings_usd: number }[] | null
  is_practice: boolean // made-up numbers, not from Grab
  checked_by: string | null
  checked_at: string | null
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
const DRIVER_STATUS = {
  new: { label: 'Not asked yet', tone: 'grey' },
  pending: { label: 'To check', tone: 'amber' },
  verified: { label: 'Checked', tone: 'green' },
  sent_back: { label: 'Sent back', tone: 'grey' },
} as const
const DriverStatus = ({ d }: { d: DriverAccount }) => (d.disabled_at ? <Badge tone="red">Switched off</Badge> : <Badge tone={DRIVER_STATUS[d.status].tone}>{DRIVER_STATUS[d.status].label}</Badge>)

export function SignUps() {
  const { people, failed, change, busy, error, setError } = usePeople()
  const [openId, setOpenId] = useState<string | null>(null)
  const [made, setMade] = useState<Made>()
  const [q, setQ] = useState('')
  const [list, setList] = useState<'check' | 'all'>('check')
  const all = people?.drivers ?? []
  const toCheck = all.filter((d) => d.status === 'pending')
  // A search looks through everyone, so a driver on the phone is found whatever list is open
  const rows = (list === 'check' && !q.trim() ? toCheck : all).filter((d) => (d.name + ' ' + (d.grab_driver_id ?? '') + ' ' + d.phone).toLowerCase().includes(q.toLowerCase()))
  const open = all.find((d) => d.id === openId)
  const show = (id: string | null) => {
    setError('')
    setOpenId(id)
  }
  return (
    <>
      <PageHead title="Driver accounts" sub="Check the drivers who asked for an EV. Then they can apply for a loan or rental." />
      {made && <NewPassword made={made} onClose={() => setMade(undefined)} />}
      <ErrorLine>{failed}</ErrorLine>
      {!people && !failed && <TableSkeleton cols={5} />}
      {people && (
        <>
          <div className="gp-filterbar">
            <div className="gp-chips" role="group" aria-label="Which drivers">
              {([['check', 'To check', toCheck.length], ['all', 'All drivers', all.length]] as const).map(([id, label, n]) => (
                <button key={id} type="button" aria-pressed={list === id} onClick={() => setList(id)}>
                  {label} <span>{n}</span>
                </button>
              ))}
            </div>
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
                      <tr key={d.id} onClick={() => show(d.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && show(d.id)}>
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
              <Empty title={q.trim() ? 'No drivers match' : all.length ? 'Nobody to check' : 'No drivers yet'}>{q.trim() ? 'Clear the search.' : 'Drivers appear here when they ask for an EV in the app.'}</Empty>
            )}
          </Panel>
        </>
      )}
      {open && (
        <Drawer title={open.name} sub={[open.grab_driver_id, open.phone].filter(Boolean).join(', ')} onClose={() => show(null)}>
          <div className="ax-stack">
            <div>
              <DriverStatus d={open} />
            </div>
            <Facts
              rows={[
                ['Drives in', open.area],
                ['Vehicle', VEHICLE_LABEL[open.vehicle]],
                ['Signed up', day(open.created_at)],
                ...(open.checked_at ? [[open.status === 'sent_back' ? 'Sent back by' : 'Checked by', `${open.checked_by}, ${day(open.checked_at)}`] as [string, string]] : []),
                ...(open.note ? [['Note', open.note] as [string, string]] : []),
              ]}
            />
            {open.status === 'new' ? (
              <p className="gp-fine">This driver has an account but has not asked for an EV yet. You can check them after they ask in the app.</p>
            ) : (
              <DriverRecord key={open.id} d={open} busy={busy} error={error} setError={setError} change={change} onDone={() => show(null)} />
            )}
            <div className="ax-act">
              <h3>Sign-in</h3>
              <div className="px-actions">
                <button
                  className="gp-btn small outline"
                  disabled={busy}
                  onClick={async () => {
                    const done = await change('reset', { id: open.id })
                    if (done) {
                      setMade(done.made)
                      show(null)
                    }
                  }}
                >
                  New password
                </button>
                <button className="gp-btn small outline" disabled={busy} onClick={() => change('switch', { id: open.id, off: !open.disabled_at })}>
                  {open.disabled_at ? 'Switch on' : 'Switch off'}
                </button>
              </div>
            </div>
          </div>
        </Drawer>
      )}
    </>
  )
}

type FormProps = {
  d: DriverAccount
  busy: boolean
  error: string
  setError: (e: string) => void
  change: ReturnType<typeof usePeople>['change']
  onDone: () => void
}
/** Grab's record of this driver, to read and approve. It becomes the income report the bank reads. */
function DriverRecord({ d, busy, error, setError, change, onDone }: FormProps) {
  const { toast } = usePortal()
  const [back, setBack] = useState(false)
  const [note, setNote] = useState('')
  const months = d.monthly_earnings ?? []
  const average = months.length ? months.reduce((sum, m) => sum + m.earnings_usd, 0) / months.length : null
  const finish = async (path: 'verify' | 'sendback', body: object, said: string) => {
    if (await change(path, { id: d.id, ...body })) {
      toast(said)
      onDone()
    }
  }
  const sendBack = (e: FormEvent) => {
    e.preventDefault()
    if (!note.trim()) return setError('Write what the driver should fix.')
    finish('sendback', { note }, `Sent back to ${d.name}`)
  }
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
      {d.status !== 'verified' && !back && (
        <>
          <ErrorLine>{error}</ErrorLine>
          <div className="px-actions">
            {d.status === 'pending' && (
              <button type="button" className="gp-btn outline" onClick={() => (setError(''), setBack(true))}>
                Send back
              </button>
            )}
            <button type="button" className="gp-btn" disabled={busy || !d.grab_driver_id} onClick={() => finish('verify', {}, `${d.name} can apply now`)}>
              Approve driver
            </button>
          </div>
        </>
      )}
      {back && (
        <form className="ax-act" onSubmit={sendBack} noValidate>
          <h3>Send back to the driver</h3>
          <label className="gp-field">
            <span>What should they fix?</span>
            <textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <ErrorLine>{error}</ErrorLine>
          <div className="px-actions">
            <button type="button" className="gp-btn outline" onClick={() => (setError(''), setBack(false))}>
              Cancel
            </button>
            <button className="gp-btn" disabled={busy}>
              Send back
            </button>
          </div>
        </form>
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

/* ---------------- your own password ---------------- */
export function Password() {
  const { session, toast } = usePortal()
  const { busy, error, setError, send } = useSend()
  const [f, setF] = useState({ current: '', password: '', again: '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (f.password !== f.again) return setError('The two new passwords are not the same.')
    if (!(await send(() => server('/password', { current: f.current, password: f.password })))) return
    toast('Password changed')
    setF({ current: '', password: '', again: '' })
  }
  return (
    <div className="ob-narrow">
      <form className="ob-card-lg" onSubmit={submit}>
        <div>
          <h1>Change password</h1>
          <p className="ob-sub">Signed in as {session!.login}. Other devices are signed out.</p>
        </div>
        <label className="gp-field">
          <span>Current password</span>
          <input type="password" autoComplete="current-password" required value={f.current} onChange={set('current')} />
        </label>
        <label className="gp-field">
          <span>New password</span>
          <input type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={set('password')} />
          <small>8 characters or more</small>
        </label>
        <label className="gp-field">
          <span>New password again</span>
          <input type="password" autoComplete="new-password" required value={f.again} onChange={set('again')} />
        </label>
        <ErrorLine>{error}</ErrorLine>
        <button className="gp-btn" disabled={busy}>
          Change password
        </button>
      </form>
    </div>
  )
}
