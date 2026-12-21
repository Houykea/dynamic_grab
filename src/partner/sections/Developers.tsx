import { useEffect, useState } from 'react'
import { linkTo, navigate } from '../../router'
import { usePortal } from '../store'
import { day, dayTime } from '../data'
import type { Partner } from '../data'
import { API_URL, allPassed, checksOf, isApiType, keyOf, logTo, maskKey, newKey, passedCount, statusOf } from '../onboard'
import type { Check } from '../onboard'
import { DEMO } from '../demo'
import { Badge, Icon, Logo } from '../ui'
import { Progress } from './Onboard'
import { runCheck } from '../sandbox'
import { useApi, useSend } from '../useApi'
import type { ApiMe } from '../api'
import { Call, ErrorLine, Facts } from './ApiUi'
import { FactsSkeleton, TableSkeleton } from './Skeleton'
import { SecretNote } from './Events'

/* ---------------- Get started: key → sandbox checks → go-live ---------------- */
type StepState = 'done' | 'now' | 'next'
function Step({ n, title, state, children }: { n: number; title: string; state: StepState; children: React.ReactNode }) {
  return (
    <li className={'ob-step ' + state}>
      <span className="ob-step-dot" aria-hidden>
        {state === 'done' ? <Icon name="check" size={15} /> : n}
      </span>
      <section className="ob-panel">
        <h2>{title}</h2>
        {children}
      </section>
    </li>
  )
}

const sampleHook = (p: Partner) => `https://api.${p.email.split('@')[1]}/grab/webhooks`

/** GET /v1/me: the account as the API knows it. */
function Account({ data, error }: { data?: ApiMe; error?: string }) {
  return (
    <section className="ob-panel">
      <h2>Your account</h2>
      <Call m="GET" path="/v1/me" />
      <ErrorLine>{error}</ErrorLine>
      {!data && !error && <FactsSkeleton n={5} />}
      {data && (
          <Facts
            rows={[
              ['Company', data.partner.legal_name],
              ['Type', data.partner.type === 'bank' ? 'Bank' : 'EV maker'],
              ['Status', data.partner.status[0].toUpperCase() + data.partner.status.slice(1)],
              ['Live access', data.partner.live_enabled_at ? 'Since ' + day(data.partner.live_enabled_at) : 'Not enabled'],
              ['Webhook', data.webhooks[0]?.url ?? 'None'],
            ]}
          />
      )}
    </section>
  )
}

/** Every key this partner has had, from the same call. Five columns, so it gets the full width. */
function Keys({ data, error }: { data?: ApiMe; error?: string }) {
  if (error) return null
  return (
    <section className="ax-list">
      <h2 className="px-h2">All keys</h2>
      {!data && <TableSkeleton cols={5} rows={2} />}
      {data && (
          <div className="px-scroll ax-tall">
            <table className="px-table ax-static">
              <thead>
                <tr>
                  <th scope="col">Key</th>
                  <th scope="col">Mode</th>
                  <th scope="col">Created</th>
                  <th scope="col">Last used</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.keys.map((k) => (
                  <tr key={k.id}>
                    <td>
                      <code className="px-code">{k.key_prefix}…</code>
                    </td>
                    <td>{k.is_test ? 'Test' : 'Live'}</td>
                    <td>{dayTime(k.created_at)}</td>
                    <td>{k.last_used_at ? dayTime(k.last_used_at) : 'Never'}</td>
                    <td>
                      <Badge tone={k.revoked_at ? 'grey' : 'green'}>{k.revoked_at ? 'Revoked' : 'Active'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      )}
    </section>
  )
}

/** POST /v1/sandbox/reset. It deletes this partner's test applications, so it asks first. */
function SandboxReset() {
  const { api, me, toast } = usePortal()
  const { busy, error, send } = useSend()
  const [sure, setSure] = useState(false)
  if (!api.ready(me!.id)) return null
  const reset = () =>
    send(async () => {
      const r = await api.call<{ removed: number; created: number }>('POST', '/v1/sandbox/reset')
      setSure(false)
      toast(`${r.created} practice applications ready, ${r.removed} old ones removed`)
    })
  return (
    <section className="ob-panel">
      <h2>Practice applications</h2>
      <p className="ob-sub">Get fresh fake applications where it is your turn. This removes all your current test applications and events.</p>
      <ErrorLine>{error}</ErrorLine>
      <div className="ob-row">
        {sure ? (
          <>
            <button className="gp-btn small outline" onClick={() => setSure(false)}>
              Keep them
            </button>
            <button className="gp-btn small danger" disabled={busy} onClick={reset}>
              Remove and start fresh
            </button>
          </>
        ) : (
          <button className="gp-btn small outline" onClick={() => setSure(true)}>
            Reset the sandbox
          </button>
        )}
      </div>
      <Call m="POST" path="/v1/sandbox/reset" />
    </section>
  )
}

export function GetStarted() {
  const { db, me, mutate, toast, api } = usePortal()
  const p = me!
  const [hook, setHook] = useState(p.webhookUrl ?? (DEMO ? sampleHook(p) : ''))
  const [shown, setShown] = useState(false)
  const [secret, setSecret] = useState('')
  const { busy, error, setError, send } = useSend()
  const { data: account, error: accountError, reload } = useApi<ApiMe>('/v1/me')
  // A passed check or a new key changes the account: read it again
  const changed = passedCount(p) + ' ' + p.keys?.map((k) => k.key).join()
  useEffect(() => reload(), [changed, reload])
  if (!isApiType(p.type)) return null
  const s = statusOf(p)
  const type = p.type
  const connected = api.ready(p.id)
  const sandbox = keyOf(p, 'sandbox')
  const prod = keyOf(p, 'production')
  const checks = checksOf(p)
  const passed = allPassed(p)
  const upd = (fn: (x: Partner) => void, msg?: string) => mutate((db) => fn(db.partners.find((x) => x.id === p.id)!), msg)

  const copyKey = (k: string) => navigator.clipboard?.writeText(k).then(() => toast('Key copied'), () => toast(k))
  const rotate = () => {
    if (api.connected || !DEMO) return api.act({ action: 'rotate', as: p.id }, 'New sandbox key. The old one stops working now.')
    upd((x) => {
      x.keys = [...(x.keys ?? []).filter((k) => k.env !== 'sandbox'), { env: 'sandbox', key: newKey('sandbox'), createdAt: new Date().toISOString() }]
      logTo(x, p.contact, 'Created a new sandbox key.')
    }, 'New sandbox key. The old one stops working now.')
  }
  const pass = (c: Check) =>
    upd((x) => {
      x.checks = { ...x.checks, [c.id]: new Date().toISOString() }
      logTo(x, p.contact, `Sandbox check passed: ${c.label}.`)
    })
  /** Makes the documented calls for these checks, one after the other. Stops at the first one the API refuses. */
  const runChecks = async (list: Check[]) => {
    const url = hook.trim()
    if (list.some((c) => c.id === 'webhook') && !/^https:\/\/\S+\.\S+/.test(url)) {
      setError('Enter a webhook URL that starts with https://')
      return false
    }
    if (!api.ready(p.id) && (api.connected || !DEMO)) {
      setError(api.connected ? 'Your test key is still being set up. Try again in a few seconds.' : 'The partner API is not answering. Try again when it is back.')
      return false
    }
    const ctx = {
      call: api.call,
      hookUrl: url,
      hiddenLoanId: db.drivers.find((d) => d.apiId && ['sent_to_bank', 'bank_review'].includes(d.status ?? ''))?.apiId,
      onSecret: setSecret,
    }
    return send(async () => {
      for (const c of list) {
        if (api.connected) await runCheck(c.id, ctx, type === 'bank')
        if (c.id === 'webhook') upd((x) => (x.webhookUrl = url))
        pass(c)
      }
    })
  }
  const run = async (c: Check) => {
    if (await runChecks([c])) toast(`Passed: ${c.label}`)
  }
  const runAll = async () => {
    if (!(await runChecks(checks.filter((c) => !p.checks?.[c.id])))) return
    toast('All sandbox checks passed. You can ask to go live.')
    // Bring the next thing to click into view
    setTimeout(() => document.querySelector('.ob-step:last-child')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100)
  }
  const requestGoLive = () =>
    upd((x) => {
      x.status = 'golive_requested'
      x.goLive = { requestedAt: new Date().toISOString() }
      logTo(x, p.contact, `Asked for go-live. ${checks.length} of ${checks.length} checks passed.`)
    }, 'Go-live requested. Grab replies within 2 working days.')

  const step2: StepState = s === 'sandbox' && !passed ? 'now' : passed || s !== 'sandbox' ? 'done' : 'next'
  const step3: StepState = s === 'live' ? 'done' : passed ? 'now' : 'next'
  const at = step3 === 'now' ? 'You are on step 3.' : 'You are on step 2.'

  return (
    <>
      <div className="ob-head">
        <div>
          <h1>{s === 'live' ? 'Your integration is live' : 'Get your integration live'}</h1>
          <p>{s === 'live' ? 'Your keys, your account in the API, and practice applications.' : `Three steps. ${at}`}</p>
        </div>
        {s === 'live' && (
          <a className="gp-btn" {...linkTo('/partner/app/dashboard')}>
            Open your dashboard
          </a>
        )}
      </div>
      {s === 'sandbox' && p.goLive?.note && (
        <p className="ob-alert red">
          Grab sent your go-live request back on {day(p.goLive.decidedAt!)}: “{p.goLive.note}”
        </p>
      )}
      {secret && <SecretNote secret={secret} onClose={() => setSecret('')} />}
      <div className={connected ? 'ax-split' : 'ob-narrow wide'}>
      <ol className="ob-steps">
        <Step n={1} title={prod ? 'Your API keys' : 'Copy your sandbox key'} state="done">
          {sandbox && (
            <div className="ob-row">
              <code className="ob-code grow">{shown ? sandbox.key : maskKey(sandbox.key)}</code>
              <button className="gp-btn small outline" onClick={() => copyKey(sandbox.key)}>
                <Icon name="copy" size={15} /> Copy key
              </button>
            </div>
          )}
          {prod && (
            <div className="ob-row">
              <code className="ob-code grow">{shown ? prod.key : maskKey(prod.key)}</code>
              <button className="gp-btn small" onClick={() => copyKey(prod.key)}>
                <Icon name="copy" size={15} /> Copy production key
              </button>
            </div>
          )}
          <p className="ob-sub">
            API address: {API_URL}. {prod && 'The test key sees sandbox data, the live key sees real data. '}Keep keys on your server.{' '}
            <button className="ob-linkbtn" onClick={() => setShown(!shown)}>
              {shown ? 'Hide' : 'Show'}
            </button>{' '}
            ·{' '}
            <button className="ob-linkbtn" onClick={rotate}>
              New sandbox key
            </button>
          </p>
        </Step>

        <Step n={2} title="Pass the sandbox checks" state={step2}>
          <div className="ob-row between">
            <span>
              {s === 'live' && !passed ? 'Done before you went live' : `${passedCount(p)} of ${checks.length} passed`}
            </span>
            <a className="ob-link" {...linkTo('/partner/app/docs')}>
              Read the {type === 'bank' ? 'bank' : 'EV maker'} API docs →
            </a>
          </div>
          {(s !== 'live' || passed) && <Progress p={p} />}
          {!passed && s === 'sandbox' && (
            <div>
              <button className="gp-btn" disabled={busy} onClick={runAll}>
                {busy ? 'Running tests' : 'Run remaining tests'}
              </button>
            </div>
          )}
          <ErrorLine>{error}</ErrorLine>
          <ul className="ob-checks">
            {(s === 'live' && !passed ? [] : checks).map((c) => {
              const done = p.checks?.[c.id]
              return (
                <li key={c.id} className={done ? 'ok' : ''}>
                  <span className="ob-tick">{done && <Icon name="check" size={13} />}</span>
                  <span className="ob-check-text">
                    {c.label}
                    <code>{c.call}</code>
                    {c.id === 'webhook' && !done && (
                      <label className="gp-field">
                        <span>Your webhook URL</span>
                        <input type="url" value={hook} onChange={(e) => setHook(e.target.value)} placeholder="https://api.yourcompany.com/grab/webhooks" />
                      </label>
                    )}
                  </span>
                  {!done && s === 'sandbox' && (
                    <button className="gp-btn small outline" disabled={busy} onClick={() => run(c)}>
                      Run test call
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {s !== 'live' && <p className="ob-sub">{api.connected || !DEMO ? 'Each test makes the real call with your test key. A check passes only when the API accepts it.' : 'The partner API is not running, so these tests only show how the step works.'}</p>}
        </Step>

        <Step n={3} title="Request go-live" state={step3}>
          {s === 'live' ? (
            <p className="ob-sub">Approved {day(p.goLive?.decidedAt ?? p.since)}. Real Grab drivers who give consent now reach your system with the production key.</p>
          ) : s === 'golive_requested' ? (
            <p className="ob-alert amber">Sent {day(p.goLive?.requestedAt ?? p.since)}. Grab is checking your tests and offer; your production key appears in step 1.</p>
          ) : (
            <>
              <p className="ob-sub">Opens when all checks pass. Grab reviews your tests and offer, usually within 2 working days, and your production key appears here.</p>
              <div>
                <button className="gp-btn" disabled={!passed} onClick={requestGoLive}>
                  Request go-live
                </button>
              </div>
            </>
          )}
        </Step>
      </ol>
      {connected && (
        <div className="ax-side">
          <Account data={account} error={accountError} />
          {(s === 'live' || passed) && <SandboxReset />}
        </div>
      )}
      </div>
      {connected && <Keys data={account} error={accountError} />}
    </>
  )
}

/* ---------------- Invite link: the partner accepts it, then lands on the API connection page ---------------- */
export function SiteInvite({ token }: { token?: string }) {
  const { db, mutate, signIn } = usePortal()
  const p = db.partners.find((x) => x.invite?.token === token)
  const expired = !!p?.invite && new Date(p.invite.expires) < new Date() && !p.invite.acceptedAt

  const accept = () => {
    if (!p) return
    mutate((d) => {
      const x = d.partners.find((y) => y.id === p.id)!
      if (x.status === 'invited') {
        x.status = 'sandbox'
        x.keys = [{ env: 'sandbox', key: newKey('sandbox'), createdAt: new Date().toISOString() }]
        x.invite = { ...x.invite!, acceptedAt: new Date().toISOString() }
        logTo(x, x.contact, 'Accepted the invite and got a sandbox key.')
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
            <h1>This invite was already accepted</h1>
            <p className="gp-fine">Sign in to continue.</p>
            <a className="gp-btn" href="/partner/login">
              Go to sign in
            </a>
          </>
        ) : (
          <>
            <h1>Welcome, {p.name}</h1>
            <p className="gp-fine">Grab has registered your company. Accept the invite to get your test API key and connect your system.</p>
            <dl className="gp-facts">
              <div><dt>Contact</dt><dd>{p.contact}</dd></div>
              <div><dt>Work email</dt><dd>{p.email}</dd></div>
            </dl>
            <button className="gp-btn" onClick={accept}>
              Accept and open the portal
            </button>
            <p className="gp-fine">This link works until {day(p.invite!.expires)}.</p>
          </>
        )}
      </main>
    </div>
  )
}
