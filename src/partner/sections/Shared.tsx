import { useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../store'
import { PROMO_STATUS, ago, day, fileSize, money, partnerName } from '../data'
import type { Member, Promotion } from '../data'
import { Badge, Drawer, Empty, Icon, PageHead, Panel, StatusBadge } from '../ui'


/* ---------------- settlements ---------------- */
export function Settlements() {
  const { db, me, mutate } = usePortal()
  const admin = me!.type === 'admin'
  const rows = db.settlements.filter((s) => admin || s.partnerId === me!.id)
  const [open, setOpen] = useState<string | null>(rows.find((r) => r.status !== 'paid')?.id ?? null)
  const set = (id: string, status: 'confirmed' | 'paid', msg: string) =>
    mutate((x) => {
      x.settlements.find((s) => s.id === id)!.status = status
    }, msg)

  return (
    <>
      <PageHead
        title="Settlements"
        sub={admin ? 'Statements with every partner. Partners confirm, then Grab pays.' : 'Monthly statements between you and Grab. Check the lines, confirm, and Grab pays within 5 working days.'}
      />
      {rows.length ? (
        <div className="gp-statements">
          {rows.map((s) => {
            const total = s.lines.reduce((a, l) => a + l.amount, 0)
            const isOpen = open === s.id
            return (
              <section key={s.id} className={'gp-statement' + (isOpen ? ' open' : '')}>
                <button className="gp-statement-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)}>
                  <span>
                    <b>{s.period}</b>
                    <small>
                      {s.id}
                      {admin && `, ${partnerName(db, s.partnerId)}`}
                    </small>
                  </span>
                  <span className="gp-statement-total">{money(total, s.currency)}</span>
                  <StatusBadge s={s.status} />
                </button>
                {isOpen && (
                  <div className="gp-statement-body">
                    <table className="gp-table compact">
                      <tbody>
                        {s.lines.map((l) => (
                          <tr key={l.label} className="static">
                            <td>{l.label}</td>
                            <td className="num">{money(l.amount, s.currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td>{s.direction === 'to_partner' ? 'Grab pays you' : 'You pay Grab'}</td>
                          <td className="num">{money(total, s.currency)}</td>
                        </tr>
                      </tfoot>
                    </table>
                    <div className="gp-row-actions">
                      {s.status === 'draft' && !admin && !s.period.includes('to date') && (
                        <button className="gp-btn" onClick={() => set(s.id, 'confirmed', 'Statement confirmed. Grab pays within 5 working days.')}>
                          Confirm statement
                        </button>
                      )}
                      {s.status === 'draft' && s.period.includes('to date') && <p className="gp-fine">This month is still running. You can confirm it after the month closes.</p>}
                      {s.status === 'confirmed' && admin && (
                        <button className="gp-btn" onClick={() => set(s.id, 'paid', `Marked paid to ${partnerName(db, s.partnerId)}`)}>
                          Mark paid
                        </button>
                      )}
                      {s.status === 'confirmed' && !admin && <p className="gp-fine">Confirmed. Payment is on its way.</p>}
                      <button className="gp-btn outline" onClick={() => window.print()}>
                        Print statement
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <Empty title="No statements yet">Your first statement appears at the end of your first live month.</Empty>
      )}
    </>
  )
}

/* ---------------- promotions ---------------- */
const TEMPLATES = [
  { img: '/banners/smart_loan.png', label: 'Loan' },
  { img: '/banners/pay_as_you_go.png', label: 'Rental' },
  { img: '/banners/charging.png', label: 'Charging' },
  { img: '/banners/invite_friends.png', label: 'Invite friends' },
]
const MAX_BANNER = 1_500_000 // bytes; kept in the browser in this prototype

const pct = (a: number, b: number) => (b > 0 ? ` (${((a / b) * 100).toFixed(1)}%)` : '')

/** The promotion as the driver will see it in the Grab app. */
function DriverPreview({ p }: { p: Pick<Promotion, 'img' | 'title' | 'details'> }) {
  return (
    <div className="gp-preview" aria-label="Preview in the driver app">
      <span className="gp-preview-bar">Grab driver app</span>
      {p.img ? <img src={p.img} alt="" /> : <div className="gp-preview-noimg">Banner</div>}
      <b>{p.title || 'Your offer title'}</b>
      <ul>
        {(p.details.filter(Boolean).length ? p.details.filter(Boolean) : ['What the driver gets']).map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <span className="gp-preview-cta">I'm interested</span>
    </div>
  )
}

export function Promotions() {
  const { db, me, mutate } = usePortal()
  const admin = me!.type === 'admin'
  const [tab, setTab] = useState<'review' | 'live' | 'all'>('review')
  const [editing, setEditing] = useState<Promotion | 'new' | null>(null)
  const [reviewId, setReviewId] = useState<string | null>(null)
  const mine = db.promotions.filter((p) => admin || p.partnerId === me!.id)
  const rows = admin && tab !== 'all' ? mine.filter((p) => p.status === tab) : mine
  const reviewing = db.promotions.find((p) => p.id === reviewId)

  const stop = (p: Promotion) =>
    mutate((x) => {
      x.promotions.find((y) => y.id === p.id)!.status = 'ended'
    }, `${p.title} removed from the driver app`)

  return (
    <>
      <PageHead
        title="Promotions"
        sub={
          admin
            ? 'Partners submit promotions here. Review each one, then roll it out to the driver app or send it back.'
            : 'Submit a promotion for Grab drivers. Grab reviews it and rolls it out to the driver app.'
        }
        actions={
          !admin && (
            <button className="gp-btn" onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} /> Submit a promotion
            </button>
          )
        }
      />
      <ol className="gp-flow" aria-label="How promotions go live">
        <li className="you">
          <b>{admin ? 'Partner submits' : 'You submit'}</b> banner, offer and dates
        </li>
        <li className="grab">
          <b>Grab reviews</b> and may send it back with a note
        </li>
        <li className="live">
          <b>Grab rolls it out</b> to the driver app Home screen
        </li>
      </ol>
      {admin && (
        <div className="gp-tabs" role="tablist">
          {(['review', 'live', 'all'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
              {t === 'review' ? 'To review' : t === 'live' ? 'Live' : 'All'}{' '}
              <Badge tone={t === 'review' ? 'amber' : t === 'live' ? 'green' : 'grey'}>{t === 'all' ? mine.length : mine.filter((p) => p.status === t).length}</Badge>
            </button>
          ))}
        </div>
      )}
      {rows.length ? (
        <div className="gp-campaigns">
          {rows.map((p) => (
            <article key={p.id} className={'gp-campaign ' + p.status}>
              <img src={p.img} alt="" />
              <div className="gp-campaign-body">
                <header>
                  <h2>{p.title}</h2>
                  <Badge tone={p.status === 'live' ? 'green' : p.status === 'review' ? 'amber' : p.status === 'sent_back' ? 'red' : 'grey'}>{PROMO_STATUS[p.status]}</Badge>
                </header>
                <p className="gp-fine">
                  {admin && partnerName(db, p.partnerId) + ', '}
                  {day(p.start)} to {day(p.end)}
                  {p.status === 'review' && `, submitted ${ago(p.submittedAt)}`}
                  {p.status === 'live' && p.rolledOutAt && `, rolled out ${day(p.rolledOutAt)}`}
                </p>
                {p.status === 'sent_back' && p.reviewNote && <p className="gp-note">Grab: {p.reviewNote}</p>}
                {(p.status === 'live' || p.status === 'ended') && (
                  <dl className="gp-funnel">
                    <div><dt>Shown</dt><dd>{p.shown ? p.shown.toLocaleString() : '–'}</dd></div>
                    <div><dt>Tapped</dt><dd>{p.taps.toLocaleString()} <small>{pct(p.taps, p.shown)}</small></dd></div>
                    <div><dt>Interested</dt><dd>{p.leads.toLocaleString()} <small>{pct(p.leads, p.taps)}</small></dd></div>
                  </dl>
                )}
                <div className="gp-row-actions">
                  {admin && p.status === 'review' && (
                    <button className="gp-btn small" onClick={() => setReviewId(p.id)}>
                      Review
                    </button>
                  )}
                  {admin && p.status === 'live' && (
                    <button className="gp-btn small outline" onClick={() => stop(p)}>
                      Stop promotion
                    </button>
                  )}
                  {!admin && (p.status === 'review' || p.status === 'sent_back') && (
                    <button className="gp-btn small outline" onClick={() => setEditing(p)}>
                      {p.status === 'sent_back' ? 'Edit and resubmit' : 'Edit'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty title={admin ? (tab === 'review' ? 'Nothing to review' : 'No promotions here') : 'No promotions yet'}>
          {admin ? 'New promotions from partners appear under To review.' : 'Submit a promotion to reach Grab drivers in the app.'}
        </Empty>
      )}
      {editing && <PromoForm promo={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {reviewing && <PromoReview p={reviewing} onClose={() => setReviewId(null)} />}
    </>
  )
}

function PromoForm({ promo, onClose }: { promo: Promotion | null; onClose: () => void }) {
  const { me, mutate } = usePortal()
  const [f, setF] = useState({
    title: promo?.title ?? '',
    details: [...(promo?.details ?? []), '', '', ''].slice(0, 3),
    img: promo?.img ?? '',
    start: promo?.start ?? '',
    end: promo?.end ?? '',
  })
  const [err, setErr] = useState('')

  const upload = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setErr('Upload an image: PNG, JPG or SVG.')
    if (file.size > MAX_BANNER) return setErr(`That image is ${fileSize(file.size)}. Use one under ${fileSize(MAX_BANNER)}.`)
    const reader = new FileReader()
    reader.onload = () => {
      setF((x) => ({ ...x, img: String(reader.result) }))
      setErr('')
    }
    reader.readAsDataURL(file)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const details = f.details.map((d) => d.trim()).filter(Boolean)
    if (!f.title.trim()) return setErr('Add the offer title drivers will see.')
    if (!details.length) return setErr('Add at least one line on what the driver gets.')
    if (!f.img) return setErr('Upload a banner or pick a Grab template.')
    if (!f.start || !f.end) return setErr('Add a start and end date.')
    if (f.end <= f.start) return setErr('The end date must be after the start date.')
    const now = new Date().toISOString()
    mutate((x) => {
      const data = { title: f.title.trim(), details, img: f.img, start: f.start, end: f.end, status: 'review' as const, submittedAt: now, reviewNote: undefined }
      if (promo) Object.assign(x.promotions.find((y) => y.id === promo.id)!, data)
      else x.promotions.unshift({ id: 'PR-' + (20 + x.promotions.length), partnerId: me!.id, ...data, shown: 0, taps: 0, leads: 0 })
    }, 'Promotion sent to Grab for review')
    onClose()
  }

  return (
    <Drawer title={promo ? 'Edit promotion' : 'Submit a promotion'} sub="Grab reviews it, then rolls it out to the driver app." onClose={onClose}>
      <form className="gp-form plain" onSubmit={submit} noValidate>
        <label className="gp-field">
          <span>Offer title</span>
          <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. 0% interest for the first 3 months" maxLength={60} />
        </label>
        <fieldset className="gp-checklist">
          <legend>What the driver gets (up to 3 lines)</legend>
          {f.details.map((d, i) => (
            <input
              key={i}
              className="gp-input"
              aria-label={`Line ${i + 1}`}
              value={d}
              maxLength={50}
              onChange={(e) => setF({ ...f, details: f.details.map((x, k) => (k === i ? e.target.value : x)) })}
              placeholder={['e.g. No deposit', 'e.g. Pay daily from your earnings', 'e.g. Free first service'][i]}
            />
          ))}
        </fieldset>
        <fieldset className="gp-bannerpick">
          <legend>Banner</legend>
          <label className={'gp-upload' + (f.img.startsWith('data:') ? ' on' : '')}>
            <input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} />
            <Icon name="plus" size={20} />
            <span>{f.img.startsWith('data:') ? 'Your banner (replace)' : 'Upload your banner'}</span>
            <small>1290 × 560 px works best</small>
          </label>
          {TEMPLATES.map((b) => (
            <label key={b.img} className={f.img === b.img ? 'on' : ''}>
              <input type="radio" name="banner" checked={f.img === b.img} onChange={() => setF({ ...f, img: b.img })} />
              <img src={b.img} alt="" />
              <span>Grab template: {b.label}</span>
            </label>
          ))}
        </fieldset>
        <div className="gp-two">
          <label className="gp-field">
            <span>Start</span>
            <input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
          </label>
          <label className="gp-field">
            <span>End</span>
            <input type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
          </label>
        </div>
        <h3 className="gp-dh">How drivers will see it</h3>
        <DriverPreview p={f} />
        {err && <p className="gp-error">{err}</p>}
        <button className="gp-btn">{promo ? 'Resubmit for review' : 'Submit for review'}</button>
      </form>
    </Drawer>
  )
}

function PromoReview({ p, onClose }: { p: Promotion; onClose: () => void }) {
  const { db, mutate } = usePortal()
  const [note, setNote] = useState('')
  const [sendingBack, setSendingBack] = useState(false)
  const partner = partnerName(db, p.partnerId)

  const rollOut = () => {
    mutate((x) => {
      const y = x.promotions.find((z) => z.id === p.id)!
      y.status = 'live'
      y.rolledOutAt = new Date().toISOString()
    }, `Rolled out: ${p.title} is now in the driver app Home screen`)
    onClose()
  }
  const sendBack = () => {
    mutate((x) => {
      const y = x.promotions.find((z) => z.id === p.id)!
      y.status = 'sent_back'
      y.reviewNote = note.trim()
    }, `Sent back to ${partner}`)
    onClose()
  }

  return (
    <Drawer
      title="Review promotion"
      sub={<>{partner}, submitted {ago(p.submittedAt)}</>}
      onClose={onClose}
      footer={
        sendingBack ? (
          <>
            <button className="gp-btn outline" onClick={() => setSendingBack(false)}>
              Back
            </button>
            <button className="gp-btn danger" disabled={note.trim().length < 5} onClick={sendBack}>
              Send back to {partner}
            </button>
          </>
        ) : (
          <>
            <button className="gp-btn outline" onClick={() => setSendingBack(true)}>
              Send back
            </button>
            <button className="gp-btn" onClick={rollOut}>
              Roll out to driver app
            </button>
          </>
        )
      }
    >
      <DriverPreview p={p} />
      <dl className="gp-facts">
        <div><dt>Runs</dt><dd>{day(p.start)} to {day(p.end)}</dd></div>
        <div><dt>Partner</dt><dd>{partner}</dd></div>
      </dl>
      <p className="gp-fine">Check the offer matches the contract, the banner is readable on a phone, and the dates are right.</p>
      {sendingBack && (
        <label className="gp-field">
          <span>What should the partner change?</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. The rate on the banner doesn't match the contract (5–10%)." autoFocus />
        </label>
      )}
    </Drawer>
  )
}

/* ---------------- team ---------------- */
export function Team() {
  const { db, me, mutate } = usePortal()
  const rows = db.members.filter((m) => m.partnerId === me!.id)
  const [f, setF] = useState<{ name: string; email: string; role: Member['role'] }>({ name: '', email: '', role: 'Operator' })
  const [err, setErr] = useState('')
  const invite = (e: FormEvent) => {
    e.preventDefault()
    if (!f.name.trim()) return setErr('Enter a name')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter an email like name@company.com')
    mutate((x) => {
      x.members.push({ id: 'u' + Date.now(), partnerId: me!.id, ...f, last: '' })
    }, `Invite sent to ${f.email}`)
    setF({ name: '', email: '', role: 'Operator' })
    setErr('')
  }
  return (
    <>
      <PageHead title="Team" sub="Admins manage people. Operators work the queues. Viewers can only look." />
      <Panel flush>
        <div className="gp-tablewrap">
          <table className="gp-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Last active</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className="static">
                  <td>
                    <b>{m.name}</b>
                    <small>{m.email}</small>
                  </td>
                  <td>
                    <select
                      aria-label={`Role for ${m.name}`}
                      value={m.role}
                      onChange={(e) =>
                        mutate((x) => {
                          x.members.find((y) => y.id === m.id)!.role = e.target.value as Member['role']
                        }, `${m.name} is now ${e.target.value}`)
                      }
                    >
                      <option>Admin</option>
                      <option>Operator</option>
                      <option>Viewer</option>
                    </select>
                  </td>
                  <td>{m.last ? ago(m.last) : <Badge tone="amber">Invited</Badge>}</td>
                  <td className="gp-actions">
                    {rows.length > 1 && (
                      <button
                        className="gp-btn small outline"
                        onClick={() =>
                          mutate((x) => {
                            x.members = x.members.filter((y) => y.id !== m.id)
                          }, `${m.name} removed`)
                        }
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Invite someone">
        <form className="gp-form plain gp-invite" onSubmit={invite} noValidate>
          <label className="gp-field">
            <span>Name</span>
            <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </label>
          <label className="gp-field">
            <span>Work email</span>
            <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </label>
          <label className="gp-field">
            <span>Role</span>
            <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Member['role'] })}>
              <option>Admin</option>
              <option>Operator</option>
              <option>Viewer</option>
            </select>
          </label>
          <button className="gp-btn">Send invite</button>
          {err && <p className="gp-error">{err}</p>}
        </form>
      </Panel>
    </>
  )
}
