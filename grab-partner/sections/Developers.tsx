import { useState } from 'react'
import type { FormEvent } from 'react'
import { linkTo, navigate } from '../router'
import { usePortal } from '../store'
import { TYPE_LABEL, day } from '../data'
import type { Partner } from '../data'
import {
  BASE_URL, ENDPOINTS, EXAMPLES, STATUS_LABEL, WEBHOOKS, allPassed, checksOf, isApiType, keyOf, logTo, maskKey, newKey, passedCount, statusOf,
} from '../onboard'
import type { ApiPartnerType, Check } from '../onboard'
import { Badge, Icon, Logo, PageHead, Panel } from '../ui'
import { StatusPill } from './Onboard'

/* ---------------- Developer portal: keys, webhook, go-live ---------------- */
export function DevPortal() {
  const { me, mutate, toast } = usePortal()
  const p = me!
  const [hook, setHook] = useState(p.webhookUrl ?? '')
  const [shown, setShown] = useState(false)
  if (!isApiType(p.type)) return null
  const s = statusOf(p)
  const sandbox = keyOf(p, 'sandbox')
  const prod = keyOf(p, 'production')
  const checks = checksOf(p)
  const upd = (fn: (x: Partner) => void, msg?: string) => mutate((db) => fn(db.partners.find((x) => x.id === p.id)!), msg)

  const rotate = () =>
    upd((x) => {
      x.keys = [...(x.keys ?? []).filter((k) => k.env !== 'sandbox'), { env: 'sandbox', key: newKey('sandbox'), createdAt: new Date().toISOString() }]
      logTo(x, p.contact, 'Created a new sandbox key.')
    }, 'New sandbox key created. The old one stops working now.')

  const saveHook = (e: FormEvent) => {
    e.preventDefault()
    if (!/^https:\/\/\S+\.\S+/.test(hook.trim())) return toast('Use an https:// address')
    upd((x) => {
      x.webhookUrl = hook.trim()
      logTo(x, p.contact, `Set the webhook URL to ${hook.trim()}.`)
    }, 'Webhook URL saved')
  }

  /** The prototype has no real API: "Run test call" stands in for the partner's own sandbox call. */
  const run = (c: Check) => {
    if (c.id === 'webhook' && !p.webhookUrl) return toast('Save a webhook URL first')
    upd((x) => {
      x.checks = { ...x.checks, [c.id]: new Date().toISOString() }
      logTo(x, p.contact, `Sandbox check passed: ${c.label} (${c.call}).`)
    }, `Passed: ${c.label}`)
  }

  const requestGoLive = () =>
    upd((x) => {
      x.status = 'golive_requested'
      x.goLive = { requestedAt: new Date().toISOString() }
      logTo(x, p.contact, `Asked for go-live. ${checks.length} of ${checks.length} checks passed.`)
    }, 'Go-live requested. Grab replies within 2 working days.')

  const copyKey = (k: string) => navigator.clipboard?.writeText(k).then(() => toast('Key copied'), () => toast(k))

  return (
    <>
      <PageHead title="Developer portal" sub={<>{p.name} · {TYPE_LABEL[p.type]} partner</>} actions={<StatusPill p={p} />} />

      {s === 'golive_requested' && (
        <p className="gp-ob-banner amber">
          <Icon name="lock" size={18} /> Grab is checking your sandbox tests. You get your production key here when it's approved.
        </p>
      )}
      {s === 'sandbox' && p.goLive?.note && (
        <p className="gp-ob-banner red">
          <Icon name="close" size={18} /> Grab sent your go-live request back on {day(p.goLive.decidedAt!)}: “{p.goLive.note}”
        </p>
      )}
      {s === 'live' && (
        <p className="gp-ob-banner green">
          <Icon name="check" size={18} /> You're live. Real Grab drivers who give consent now reach your system through the production key.
        </p>
      )}

      <div className="gp-cols">
        <div className="gp-ob-stack">
          <Panel title="API keys" flush>
            <div className="gp-tablewrap">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Environment</th>
                    <th>Key</th>
                    <th>Base URL</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="static">
                    <td><b>Sandbox</b><small>Test data only</small></td>
                    <td>{sandbox ? <code>{shown ? sandbox.key : maskKey(sandbox.key)}</code> : '–'}</td>
                    <td><code>{BASE_URL.sandbox}</code></td>
                  </tr>
                  <tr className="static">
                    <td><b>Production</b><small>Real drivers</small></td>
                    <td>{prod ? <code>{shown ? prod.key : maskKey(prod.key)}</code> : <Badge tone="grey">After go-live</Badge>}</td>
                    <td><code>{BASE_URL.production}</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="gp-row-actions tight gp-ob-pad">
              <button className="gp-btn small outline" onClick={() => setShown(!shown)}>
                {shown ? 'Hide keys' : 'Show keys'}
              </button>
              {sandbox && (
                <button className="gp-btn small outline" onClick={() => copyKey(sandbox.key)}>
                  <Icon name="copy" size={15} /> Copy sandbox key
                </button>
              )}
              <button className="gp-btn small outline" onClick={rotate}>
                <Icon name="refresh" size={15} /> New sandbox key
              </button>
            </div>
            <p className="gp-fine gp-ob-pad">Keep keys on your server. Never put them in an app or a web page.</p>
          </Panel>

          <Panel title="Webhook">
            <form className="gp-form inline" onSubmit={saveHook}>
              <label className="gp-field grow">
                <span>Your webhook URL</span>
                <input value={hook} onChange={(e) => setHook(e.target.value)} placeholder="https://api.yourcompany.com/grab/webhooks" />
              </label>
              <button className="gp-btn outline">Save</button>
            </form>
            <p className="gp-fine">Grab signs each call with X-Grab-Signature (HMAC-SHA256 of the body). Reply 200 within 10 seconds.</p>
          </Panel>

          <Panel title="Start here">
            <ol className="gp-ob-next">
              <li>Copy your sandbox key</li>
              <li>
                Read the <a className="gp-link" {...linkTo('/partner/app/docs')}>{p.type === 'bank' ? 'bank' : 'manufacturer'} API documentation</a>
              </li>
              <li>
                Call <code className="gp-ob-mono">GET /v1/me</code> to check the key works
              </li>
            </ol>
          </Panel>
        </div>

        <Panel title={`Go-live checklist · ${passedCount(p)} of ${checks.length}`}>
          <p className="gp-fine">Each check passes when your sandbox call succeeds. In this prototype, Run test call stands in for your own call.</p>
          <ul className="gp-ob-checklist">
            {checks.map((c) => {
              const done = p.checks?.[c.id]
              return (
                <li key={c.id} className={done ? 'ok' : ''}>
                  <span className="gp-ob-tick">{done && <Icon name="check" size={13} />}</span>
                  <span>
                    {c.label}
                    <small>{c.call}</small>
                  </span>
                  {!done && s === 'sandbox' && (
                    <button className="gp-btn small outline" onClick={() => run(c)}>
                      Run test call
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {s === 'sandbox' && (
            <button className="gp-btn" disabled={!allPassed(p)} onClick={requestGoLive}>
              Request go-live
            </button>
          )}
          {s !== 'sandbox' && <Badge tone={s === 'live' ? 'green' : 'amber'}>{STATUS_LABEL[s]}</Badge>}
        </Panel>
      </div>
    </>
  )
}

/* ---------------- API documentation for the partner's type ---------------- */
const DOC_SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'auth', label: 'Authentication' },
  { id: 'endpoints', label: 'Endpoints' },
  { id: 'examples', label: 'Examples' },
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'errors', label: 'Errors' },
]
const ERRORS = [
  { code: 400, name: 'invalid_request', text: 'A field is missing or wrong; the message names it' },
  { code: 401, name: 'invalid_key', text: 'Key missing, wrong, or from the other environment' },
  { code: 403, name: 'not_your_type', text: 'The endpoint is for the other partner type' },
  { code: 404, name: 'not_found', text: 'No such application or lead for your company' },
  { code: 409, name: 'loan_not_disbursed', text: 'Handover tried before the bank paid' },
  { code: 429, name: 'rate_limited', text: 'More than 60 requests a minute; wait and retry' },
]

export function ApiDocs() {
  const { me } = usePortal()
  const p = me!
  const [type, setType] = useState<ApiPartnerType>(isApiType(p.type) ? p.type : 'bank')
  const other: ApiPartnerType = type === 'bank' ? 'oem' : 'bank'
  const jump = (id: string) => (e: { preventDefault: () => void }) => {
    e.preventDefault()
    document.getElementById('doc-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <>
      <PageHead title="API documentation" sub={type === 'bank' ? 'Bank API' : 'Manufacturer API'} />
      <div className="gp-ob-docs-layout">
        <nav className="gp-ob-toc" aria-label="Documentation">
          {DOC_SECTIONS.map((d) => (
            <a key={d.id} href={'#doc-' + d.id} onClick={jump(d.id)}>
              {d.label}
            </a>
          ))}
        </nav>
        <article className="gp-ob-article">
          <section id="doc-overview">
            <p className="gp-ob-lede">
              {type === 'bank'
                ? "Drivers choose an EV and a seller, then your bank. You receive each application with the driver's earnings-based credit profile, decide, and confirm when the loan is paid to the seller."
                : "You receive leads: drivers who want to rent, or buy with cash or a bank loan. Update their status and record the handover; the driver's app switches to EV mode at once. For loan buyers, the handover opens after the bank confirms payment."}
            </p>
            <dl className="gp-ob-kv">
              <div><dt>Sandbox</dt><dd><code className="gp-ob-mono">{BASE_URL.sandbox}</code></dd></div>
              <div><dt>Production</dt><dd><code className="gp-ob-mono">{BASE_URL.production}</code></dd></div>
            </dl>
          </section>
          <section id="doc-auth">
            <h2>Authentication</h2>
            <p>
              Send your key as a bearer token on every call, and an <code className="gp-ob-mono">Idempotency-Key</code> on every POST and PUT. JSON, UTF-8, money in
              USD, dates in UTC. Keep keys on your server.
            </p>
            <pre className="gp-code">{'GET /v1/me\nAuthorization: Bearer gk_test_…'}</pre>
          </section>
          <section id="doc-endpoints">
            <h2>Endpoints</h2>
            <div className="gp-tablewrap gp-ob-boxed">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Method</th>
                    <th>Path</th>
                    <th>What it does</th>
                  </tr>
                </thead>
                <tbody>
                  {ENDPOINTS[type].map((e) => (
                    <tr key={e.method + e.path} className="static">
                      <td><span className={'gp-method ' + e.method.toLowerCase()}>{e.method}</span></td>
                      <td><code className="gp-ob-mono">{e.path}</code></td>
                      <td>{e.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section id="doc-examples">
            <h2>Examples</h2>
            {EXAMPLES[type].map((x) => (
              <div key={x.title} className="gp-ob-example">
                <h3>{x.title}</h3>
                <pre className="gp-code">{x.code}</pre>
              </div>
            ))}
          </section>
          <section id="doc-webhooks">
            <h2>Webhooks</h2>
            <p>Grab calls your webhook URL when something happens, signed with X-Grab-Signature. Reply 200 within 10 seconds; events can arrive twice.</p>
            <div className="gp-tablewrap gp-ob-boxed">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {WEBHOOKS[type].map((w) => (
                    <tr key={w.event} className="static">
                      <td><code className="gp-ob-mono">{w.event}</code></td>
                      <td>{w.when}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section id="doc-errors">
            <h2>Errors</h2>
            <div className="gp-tablewrap gp-ob-boxed">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Code</th>
                    <th>Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {ERRORS.map((x) => (
                    <tr key={x.name} className="static">
                      <td>{x.code}</td>
                      <td><code className="gp-ob-mono">{x.name}</code></td>
                      <td>{x.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="gp-fine">
            Building for the other partner type? See the{' '}
            <button className="gp-ob-linkbtn" onClick={() => setType(other)}>
              {TYPE_LABEL[other].toLowerCase()} API
            </button>
            .
          </p>
        </article>
      </div>
    </>
  )
}

/* ---------------- Invite link: the partner sets a password, then lands in the developer portal ---------------- */
export function SiteInvite({ token }: { token?: string }) {
  const { db, mutate, signIn } = usePortal()
  const p = db.partners.find((x) => x.invite?.token === token)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const expired = !!p?.invite && new Date(p.invite.expires) < new Date() && !p.invite.acceptedAt

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!p) return
    if (pw.length < 12) return setErr('Use at least 12 characters.')
    if (pw !== pw2) return setErr('The two passwords are different.')
    mutate((d) => {
      const x = d.partners.find((y) => y.id === p.id)!
      if (x.status === 'invited') {
        x.status = 'sandbox'
        x.keys = [{ env: 'sandbox', key: newKey('sandbox'), createdAt: new Date().toISOString() }]
        x.invite = { ...x.invite!, acceptedAt: new Date().toISOString() }
        logTo(x, x.contact, 'Signed in and got a sandbox key.')
        const m = d.members.find((u) => u.partnerId === x.id)
        if (m) m.last = new Date().toISOString()
      }
    }, 'Welcome. Your sandbox key is ready.')
    signIn(p.id)
    navigate('/partner/app/developers')
  }

  return (
    <div className="gp-site gp-ob-invite">
      <main className="gp-form">
        <Logo />
        {!p || expired ? (
          <>
            <h1>{expired ? 'This invite has expired' : 'Invite not found'}</h1>
            <p className="gp-fine">Ask your Grab partnership contact to send a new invite.</p>
          </>
        ) : p.invite?.acceptedAt ? (
          <>
            <h1>You already set a password</h1>
            <p className="gp-fine">Sign in with your work email instead.</p>
            <a className="gp-btn" href="/partner/login">
              Go to sign in
            </a>
          </>
        ) : (
          <form className="gp-form plain" onSubmit={submit} noValidate>
            <h1>Welcome, {p.name}</h1>
            <p className="gp-fine">Grab has registered your company. Set a password to open the developer portal.</p>
            <label className="gp-field">
              <span>Work email</span>
              <input type="email" value={p.email} readOnly autoComplete="username" />
            </label>
            <label className="gp-field">
              <span>New password</span>
              <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
              <small>At least 12 characters.</small>
            </label>
            <label className="gp-field">
              <span>Repeat password</span>
              <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            </label>
            {err && <p className="gp-error">{err}</p>}
            <button className="gp-btn">Set password and continue</button>
            <p className="gp-fine">This link works until {day(p.invite!.expires)}.</p>
          </form>
        )}
      </main>
    </div>
  )
}
