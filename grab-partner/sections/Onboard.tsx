import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { linkTo, navigate } from '../router'
import { usePortal } from '../store'
import { TYPE_LABEL, day, initialsOf } from '../data'
import type { Partner } from '../data'
import {
  BASE_URL, ONBOARD_TRACK, REG_DOCS, STATUS_LABEL, STATUS_TONE, allPassed, checksOf, inviteLink, isApiType, keyOf, logTo, maskKey, newInvite, newKey,
  passedCount, statusOf, trackIndex,
} from '../onboard'
import type { ApiPartnerType } from '../onboard'
import { Badge, Icon, PageHead, Panel, Timeline } from '../ui'

export const StatusPill = ({ p }: { p: Partner }) => {
  const s = statusOf(p)
  return <Badge tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Badge>
}

function copy(text: string, toast: (m: string) => void, msg: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast(msg),
    () => toast(text),
  )
}

/** Numbered steps in a card, with lines between them. */
function Steps({ names, at }: { names: string[]; at: number }) {
  return (
    <ol className="gp-ob-steps" aria-label="Steps">
      {names.map((n, i) => (
        <li key={n} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="gp-ob-dot">{i < at ? <Icon name="check" size={13} /> : i + 1}</span>
          {n}
        </li>
      ))}
    </ol>
  )
}

const Back = () => (
  <a className="gp-ob-back" {...linkTo('/partner/app/partners')}>
    ← Partners
  </a>
)

/* ---------------- Register a partner: page 1 Company, page 2 Invite ---------------- */
export function RegisterPage() {
  const { mutate, me } = usePortal()
  const [step, setStep] = useState<0 | 1>(0)
  const [type, setType] = useState<ApiPartnerType>('bank')
  const [f, setF] = useState({ company: '', tin: '', contact: '', phone: '', email: '' })
  const [docs, setDocs] = useState<Record<string, string>>({})
  const [role, setRole] = useState('Admin')
  const [via, setVia] = useState({ email: true, telegram: true })
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const next = (e: FormEvent) => {
    e.preventDefault()
    if (!f.company.trim() || !f.contact.trim() || !/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Fill in the company name, contact person and a valid work email.')
    setErr('')
    setStep(1)
    window.scrollTo(0, 0)
  }

  const create = () => {
    const now = new Date()
    const invite = newInvite(now)
    const name = f.company.trim()
    const id = 'p-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + invite.token.slice(0, 4)
    mutate((db) => {
      const p: Partner = {
        id, name, type, initials: initialsOf(name), since: now.toISOString().slice(0, 10), contact: f.contact.trim(), email: f.email.trim(),
        phone: f.phone.trim() || undefined, tin: f.tin.trim() || undefined, docs: Object.keys(docs), status: 'invited', invite,
      }
      logTo(p, me!.name, `Registered ${name}.`)
      logTo(p, me!.name, `Sent the invite to ${p.email} by ${[via.email && 'email', via.telegram && 'Telegram'].filter(Boolean).join(' and ')}.`)
      db.partners.push(p)
      db.members.push({ id: 'u' + now.getTime(), partnerId: id, name: p.contact, email: p.email, role: role as 'Admin' | 'Operator' | 'Viewer', last: '' })
    }, `${name} registered. Invite sent to ${f.email.trim()}.`)
    navigate('/partner/app/partners/' + id)
  }

  const doneDocs = Object.keys(docs).length

  return (
    <>
      <Back />
      <PageHead
        title="Register partner"
        sub={step === 0 ? 'Grab registers the company. The partner then connects through the API.' : `${f.company} · Invite partner`}
      />
      <Steps names={['Company', 'Invite partner']} at={step} />

      {step === 0 ? (
        <form onSubmit={next} noValidate>
          <div className="gp-ob-grid">
            <div className="gp-ob-col">
              <Panel title="Who is the partner?">
                <fieldset className="gp-ob-types">
                  <legend>Partner type</legend>
                  {(['bank', 'oem'] as const).map((t) => (
                    <label key={t} className={type === t ? 'on' : ''}>
                      <input type="radio" name="ptype" checked={type === t} onChange={() => setType(t)} />
                      <span>
                        <b>{TYPE_LABEL[t]}</b>
                        <small>{t === 'bank' ? 'Bank, microfinance or leasing. Offers EV loans.' : 'Maker, distributor or dealer. Rents or sells EVs.'}</small>
                      </span>
                    </label>
                  ))}
                </fieldset>
              </Panel>
              <Panel title="Company details">
                <div className="gp-form plain">
                  <label className="gp-field">
                    <span>Company name</span>
                    <input value={f.company} onChange={set('company')} placeholder="e.g. Hattha Bank" />
                  </label>
                  <label className="gp-field">
                    <span>Tax number (TIN)</span>
                    <input value={f.tin} onChange={set('tin')} placeholder="K001-901234567" />
                  </label>
                  <label className="gp-field">
                    <span>Contact person</span>
                    <input value={f.contact} onChange={set('contact')} placeholder="Full name" />
                  </label>
                  <label className="gp-field">
                    <span>Phone</span>
                    <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+855" />
                  </label>
                  <label className="gp-field">
                    <span>Work email</span>
                    <input type="email" value={f.email} onChange={set('email')} placeholder="name@company.com" />
                    <small>The invite goes to this email.</small>
                  </label>
                </div>
              </Panel>
            </div>
            <div className="gp-ob-col">
              <Panel title="Documents and contract">
                <p className="gp-fine gp-ob-flush">Can be added later. Required before the partner goes live.</p>
                <ul className="gp-ob-docs">
                  {REG_DOCS[type].map((d) => (
                    <li key={d}>
                      <span>
                        <b>{d}</b>
                      </span>
                      {docs[d] ? (
                        <Badge tone="green">Uploaded</Badge>
                      ) : (
                        <label className="gp-btn small outline">
                          Upload
                          <input type="file" className="gp-sr" onChange={(e) => e.target.files?.[0] && setDocs({ ...docs, [d]: e.target.files[0].name })} />
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </div>
          {err && <p className="gp-error">{err}</p>}
          <div className="gp-ob-actions">
            <a className="gp-btn outline" {...linkTo('/partner/app/partners')}>
              Cancel
            </a>
            <button className="gp-btn">Next: Invite partner</button>
          </div>
        </form>
      ) : (
        <>
          <div className="gp-ob-grid">
            <div className="gp-ob-col">
              <Panel title="Partner login">
                <div className="gp-form plain">
                  <div className="gp-two">
                    <label className="gp-field">
                      <span>Send invite to</span>
                      <input type="email" value={f.email} onChange={set('email')} />
                    </label>
                    <label className="gp-field">
                      <span>Role</span>
                      <select value={role} onChange={(e) => setRole(e.target.value)}>
                        <option value="Admin">Admin (manages API keys)</option>
                        <option value="Operator">Operator</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                    </label>
                  </div>
                  <fieldset className="gp-ob-checks">
                    <legend>Send by</legend>
                    <label>
                      <input type="checkbox" checked={via.email} onChange={(e) => setVia({ ...via, email: e.target.checked })} /> Email
                    </label>
                    <label>
                      <input type="checkbox" checked={via.telegram} onChange={(e) => setVia({ ...via, telegram: e.target.checked })} /> Telegram
                    </label>
                  </fieldset>
                  <div className="gp-ob-note">
                    <b>What the partner gets</b>
                    <p>“You are now a Grab EV partner. Sign in to the developer portal to get your test API key and read the documentation.” The link works for 7 days.</p>
                  </div>
                </div>
              </Panel>
            </div>
            <div className="gp-ob-col">
              <Panel title="Summary">
                <dl className="gp-ob-kv">
                  <div><dt>Type</dt><dd>{TYPE_LABEL[type]}</dd></div>
                  <div><dt>Contact</dt><dd>{f.contact} · {f.email}</dd></div>
                  <div><dt>Documents</dt><dd>{doneDocs} of {REG_DOCS[type].length} uploaded</dd></div>
                  <div><dt>Contract</dt><dd>{docs['Signed contract'] ? 'Signed' : 'Not uploaded yet'}</dd></div>
                </dl>
              </Panel>
              <Panel title="What happens next">
                <ol className="gp-ob-next">
                  <li>Partner signs in and sets a password</li>
                  <li>Partner gets a sandbox key and tests the API</li>
                  <li>Partner requests go-live; you issue a production key</li>
                </ol>
              </Panel>
            </div>
          </div>
          <div className="gp-ob-actions split">
            <button className="gp-btn outline" onClick={() => setStep(0)}>
              Back
            </button>
            <button className="gp-btn" disabled={!via.email && !via.telegram} onClick={create}>
              Create account and send invite
            </button>
          </div>
        </>
      )}
    </>
  )
}

/* ---------------- One partner: invite, sandbox tests, go-live decision, event log ---------------- */
export function PartnerPage({ p }: { p: Partner }) {
  const { mutate, me, toast } = usePortal()
  const [note, setNote] = useState('')
  const s = statusOf(p)
  const api = isApiType(p.type) && !!p.status
  const upd = (fn: (x: Partner) => void, msg: string) => mutate((db) => fn(db.partners.find((x) => x.id === p.id)!), msg)

  const approve = () =>
    upd((x) => {
      x.status = 'live'
      x.keys = [...(x.keys ?? []).filter((k) => k.env !== 'production'), { env: 'production', key: newKey('production'), createdAt: new Date().toISOString() }]
      x.goLive = { ...x.goLive, decidedAt: new Date().toISOString(), note: undefined }
      logTo(x, me!.name, 'Approved go-live and issued a production key.')
    }, `${p.name} is live. Production key issued.`)

  const sendBack = () => {
    if (!note.trim()) return
    upd((x) => {
      x.status = 'sandbox'
      x.goLive = { decidedAt: new Date().toISOString(), note: note.trim() }
      logTo(x, me!.name, `Sent back: ${note.trim()}`)
    }, `Sent back to ${p.name}`)
    setNote('')
  }

  const resend = () =>
    upd((x) => {
      x.invite = newInvite()
      logTo(x, me!.name, `Sent a new invite to ${x.email}.`)
    }, 'New invite sent')

  const title = s === 'golive_requested' ? 'Go-live request' : p.name
  const sub: ReactNode =
    s === 'golive_requested' ? `${p.name} asked for a production key ${day(p.goLive?.requestedAt ?? p.since)}.` : <>{TYPE_LABEL[p.type]} · registered {day(p.since)}</>

  const tests = (
    <Panel title="Sandbox tests" action={<span className="gp-fine">{passedCount(p)} of {checksOf(p).length} passed</span>} flush>
      <div className="gp-tablewrap">
        <table className="gp-table">
          <thead>
            <tr>
              <th>Sandbox check</th>
              <th>Call</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {checksOf(p).map((c) => (
              <tr key={c.id} className="static">
                <td>{c.label}</td>
                <td><code className="gp-ob-mono">{c.call}</code></td>
                <td>{p.checks?.[c.id] ? <Badge tone="green">Passed</Badge> : <Badge>Not yet</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )

  return (
    <>
      <Back />
      <PageHead title={title} sub={sub} actions={<StatusPill p={p} />} />
      {api && <Steps names={ONBOARD_TRACK.map((t) => t.label)} at={s === 'live' ? ONBOARD_TRACK.length : trackIndex(s)} />}

      <div className="gp-ob-grid">
        <div className="gp-ob-col">
          {s === 'invited' && p.invite && (
            <Panel title="Invite">
              <p className="gp-fine gp-ob-flush">
                Sent {day(p.invite.sentAt)} to {p.email}. Works until {day(p.invite.expires)}. No email leaves this prototype, so open the link to see the partner side.
              </p>
              <code className="gp-ob-link">{inviteLink(p.invite.token)}</code>
              <div className="gp-ob-actions start">
                <button className="gp-btn small outline" onClick={() => copy(inviteLink(p.invite!.token), toast, 'Invite link copied')}>
                  <Icon name="copy" size={15} /> Copy link
                </button>
                <button className="gp-btn small outline" onClick={resend}>
                  Send new invite
                </button>
                <a className="gp-btn small" href={'/partner/invite/' + p.invite.token} target="_blank" rel="noopener">
                  Open invite
                </a>
              </div>
            </Panel>
          )}
          {api && s !== 'invited' && tests}
          {api && s !== 'invited' && (
            <Panel title="API access">
              <dl className="gp-ob-kv">
                <div><dt>Sandbox key</dt><dd><code className="gp-ob-mono">{keyOf(p, 'sandbox') ? maskKey(keyOf(p, 'sandbox')!.key) : '–'}</code></dd></div>
                <div><dt>Production key</dt><dd><code className="gp-ob-mono">{keyOf(p, 'production') ? maskKey(keyOf(p, 'production')!.key) : 'Not issued'}</code></dd></div>
                <div><dt>Webhook</dt><dd>{p.webhookUrl ?? '–'}</dd></div>
              </dl>
            </Panel>
          )}
          <Panel title="Event log">{p.log?.length ? <Timeline events={p.log} /> : <p className="gp-fine gp-ob-flush">Joined before API onboarding. No events.</p>}</Panel>
        </div>

        <div className="gp-ob-col">
          {s === 'golive_requested' && (
            <Panel title="Decision">
              {!allPassed(p) && <p className="gp-error">Not every check has passed yet.</p>}
              <div className="gp-form plain">
                <label className="gp-field">
                  <span>Note to partner (if not ready)</span>
                  <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please test a declined application with a reason" />
                </label>
              </div>
              <div className="gp-ob-actions start">
                <button className="gp-btn outline" disabled={!note.trim()} onClick={sendBack}>
                  Send back
                </button>
                <button className="gp-btn" disabled={!allPassed(p)} onClick={approve}>
                  Issue production key
                </button>
              </div>
              <p className="gp-fine gp-ob-flush">Production calls go to {BASE_URL.production}.</p>
            </Panel>
          )}
          <Panel title="Company">
            <dl className="gp-ob-kv">
              <div><dt>Type</dt><dd>{TYPE_LABEL[p.type]}</dd></div>
              <div><dt>Contact</dt><dd>{p.contact}</dd></div>
              <div><dt>Email</dt><dd>{p.email}</dd></div>
              {p.phone && <div><dt>Phone</dt><dd>{p.phone}</dd></div>}
              {p.tin && <div><dt>Tax number</dt><dd>{p.tin}</dd></div>}
              <div><dt>Documents</dt><dd>{p.docs ? `${p.docs.length} of ${isApiType(p.type) ? REG_DOCS[p.type].length : p.docs.length}` : 'Signed offline'}</dd></div>
            </dl>
          </Panel>
          {s === 'invited' && (
            <Panel title="What happens next">
              <ol className="gp-ob-next">
                <li>Partner signs in and sets a password</li>
                <li>Partner gets a sandbox key and tests the API</li>
                <li>Partner requests go-live; you issue a production key</li>
              </ol>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
