import { useEffect, useState } from 'react'
import { usePortal } from '../store'
import { day, dayTime } from '../data'
import type { Partner } from '../data'
import { API_URL, keyOf, logTo, maskKey, statusOf } from '../onboard'
import { Badge, Icon, PageHead } from '../ui'
import { useApi, useSend } from '../useApi'
import { linkTo } from '../router'
import { useSteps } from '../steps'
import type { ApiApplication, ApiMe, List } from '../api'
import { Call, ErrorLine, Facts, Pill } from './ApiUi'
import { FactsSkeleton, TableSkeleton } from './Skeleton'

/* ---------------- the partner's keys, its sandbox, and asking to go live ---------------- */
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

/** Says what is missing while the partner has no active offer of its own. */
function NeedsOffer({ why }: { why: string }) {
  const { offers, error } = useSteps()
  const bank = usePortal().me!.type === 'bank'
  if (error) return <ErrorLine>{'Could not check your ' + (bank ? 'loan offers. ' : 'EV models. ') + error}</ErrorLine>
  if (offers !== 0) return null
  return (
    <p className="ob-alert amber">
      Add an active {bank ? 'loan offer' : 'EV model'} first. {why}{' '}
      <a className="ob-link" {...linkTo('/partner/app/' + (bank ? 'products' : 'models'))}>
        Go to {bank ? 'Loan offers' : 'EV models'}
      </a>
    </p>
  )
}

/** Fake applications to build against. POST /v1/sandbox/reset deletes the old ones, so it asks first. */
function Sandbox() {
  const { api, toast } = usePortal()
  const { offers } = useSteps()
  const { busy, error, send } = useSend()
  const [sure, setSure] = useState(false)
  const { data, error: listError, reload } = useApi<List<ApiApplication>>('/v1/applications?limit=20')
  const rows = data?.data ?? []
  const make = () =>
    send(async () => {
      const r = await api.call<{ created: number }>('POST', '/v1/sandbox/reset')
      setSure(false)
      reload()
      toast(`${r.created} fake applications ready`)
    })
  return (
    <section className="ob-panel">
      <div className="ob-panel-head">
        <h2>Fake applications</h2>
        {rows.length > 0 && (
          <button className="gp-btn small outline" onClick={reload}>
            Refresh
          </button>
        )}
      </div>
      <p className="ob-sub">Made-up drivers for your developers. Your test key can read and change them, and you see the result here.</p>
      <NeedsOffer why="Fake applications are made from it." />
      <ErrorLine>{error || listError}</ErrorLine>
      {!data && !listError && <TableSkeleton cols={4} rows={3} />}
      {rows.length > 0 && (
        <div className="px-scroll ax-tall">
          <table className="px-table ax-static">
            <thead>
              <tr>
                <th scope="col">Driver</th>
                <th scope="col">EV</th>
                <th scope="col">Type</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{a.driver.full_name}</td>
                  <td>{a.ev_model.model_name}</td>
                  <td>{a.plan === 'loan' ? 'Loan' : a.plan === 'rent' ? 'Rent' : 'Rent to buy'}</td>
                  <td>
                    <Pill s={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && (
        <div className="ob-row">
          {sure ? (
            <>
              <button className="gp-btn small outline" onClick={() => setSure(false)}>
                Keep them
              </button>
              <button className="gp-btn small danger" disabled={busy} onClick={make}>
                Remove and start fresh
              </button>
            </>
          ) : (
            <button className="gp-btn small" disabled={busy || !offers} onClick={() => (rows.length ? setSure(true) : make())}>
              {rows.length ? 'Start fresh' : 'Make fake applications'}
            </button>
          )}
        </div>
      )}
      <Call m="POST" path="/v1/sandbox/reset" />
    </section>
  )
}

/** The test key, and the live one once Grab gave it. */
function KeyRows({ p }: { p: Partner }) {
  const { api, toast } = usePortal()
  const [shown, setShown] = useState(false)
  const sandbox = keyOf(p, 'sandbox')
  const prod = keyOf(p, 'production')
  const copyKey = (k: string) => navigator.clipboard?.writeText(k).then(() => toast('Key copied'), () => toast(k))
  return (
    <>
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
              <Icon name="copy" size={15} /> Copy live key
            </button>
          </div>
        )}
        <p className="ob-sub">
          API address: {API_URL}. {prod && 'The test key shows test data. The live key shows real data. '}Keep keys on your server.{' '}
          <button className="ob-linkbtn" onClick={() => setShown(!shown)}>
            {shown ? 'Hide' : 'Show'}
          </button>{' '}
          ·{' '}
          <button className="ob-linkbtn" onClick={api.newKey}>
            New test key
          </button>
        </p>
    </>
  )
}

/** The keys and the account. A partner that is not live yet also gets its sandbox here. */
export function ConnectPage() {
  const { me, api } = usePortal()
  const p = me!
  const { data, error, reload } = useApi<ApiMe>('/v1/me')
  const keys = p.keys?.map((k) => k.key).join()
  useEffect(() => reload(), [keys, reload])
  const live = statusOf(p) === 'live'
  return (
    <>
      <PageHead title={live ? 'Connect your system' : 'Sandbox'} sub={live ? 'Your keys and account.' : 'A safe place for your developers to build and try the API. No real drivers.'} />
      <section className="ob-panel">
        <h2>{keyOf(p, 'production') ? 'Your API keys' : 'Your test key'}</h2>
        <KeyRows p={p} />
      </section>
      {api.ready(p.id) && (
        <>
          {!live && <Sandbox />}
          <Account data={data} error={error} />
          <Keys data={data} error={error} />
        </>
      )}
    </>
  )
}

/** /partner/app/start: a new partner asks Grab to turn on real drivers. */
export function GoLive() {
  const { me, mutate } = usePortal()
  const p = me!
  const waiting = statusOf(p) === 'golive_requested'
  const { offers } = useSteps()
  const ask = () =>
    mutate((db) => {
      const x = db.partners.find((y) => y.id === p.id)!
      x.status = 'golive_requested'
      x.goLive = { requestedAt: new Date().toISOString() }
      logTo(x, p.contact, 'Asked to start.')
    }, 'Sent. Grab replies within 2 working days.')
  return (
    <>
      <PageHead title="Go live" sub="Ask Grab to send you real drivers." />
      {!waiting && p.goLive?.note && (
        <p className="ob-alert red">
          Grab sent your request back on {day(p.goLive.decidedAt!)}: “{p.goLive.note}”
        </p>
      )}
      <section className="ob-panel">
        <h2>{waiting ? 'Grab is checking' : 'Ask to start'}</h2>
        {waiting ? (
          <p className="ob-alert amber">Sent {day(p.goLive?.requestedAt ?? p.since)}. Your live key will show on this portal when Grab approves you.</p>
        ) : (
          <>
            <p className="ob-sub">Ask when your {p.type === 'bank' ? 'loan offers are' : 'EV models are'} added and your system is ready. Grab replies within 2 working days.</p>
            <NeedsOffer why="Drivers need something to choose." />
            <div>
              <button className="gp-btn" disabled={!offers} onClick={ask}>
                Ask to start
              </button>
            </div>
          </>
        )}
      </section>
    </>
  )
}
