/** Events and webhooks: what changed for this partner, and how Grab tells the partner's own system. */
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../store'
import { dayTime } from '../data'
import { API_STATUS_LABEL } from '../api'
import type { ApiEvent, ApiStatus, Delivery, List, Webhook } from '../api'
import { sayError, useApi, useSend } from '../useApi'
import { Badge, Empty, Icon, PageHead, Panel } from '../ui'
import { Call, ErrorLine, NeedsApi, StatusCode } from './ApiUi'
import { BlockSkeleton, TableSkeleton } from './Skeleton'

const eventLabel = (type: string) => {
  const s = type.replace('application.', '')
  return s === 'consent_revoked' ? 'Consent revoked' : (API_STATUS_LABEL[s as ApiStatus] ?? s)
}

export function EventsPage() {
  return (
    <>
      <PageHead title="Activity log" sub="Everything that changed. A webhook can send it to your own system." />
      <NeedsApi skeleton={<TableSkeleton cols={4} rows={6} />}>
        <WebhookPanel />
        <Events />
        <Deliveries />
      </NeedsApi>
    </>
  )
}

function useDriverName() {
  const { db } = usePortal()
  const names = new Map(db.drivers.map((d) => [d.id, d.name]))
  return (id: string) => names.get(id) ?? id.slice(0, 8)
}

/** Reads on from the last event it has, every 10 seconds, as the API docs ask partners to do. */
function Events() {
  const { call } = usePortal().api
  const [events, setEvents] = useState<ApiEvent[] | null>(null)
  const [error, setError] = useState('')
  const name = useDriverName()
  useEffect(() => {
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    let after = 0
    let all: ApiEvent[] = []
    const pull = async () => {
      try {
        for (let more = true; more; ) {
          const page = await call<{ data: ApiEvent[]; next_after: number }>('GET', `/v1/events?after=${after}&limit=100`)
          if (stop) return
          all = [...all, ...page.data]
          after = page.next_after
          more = page.data.length === 100
        }
        setEvents(all)
        setError('')
      } catch (e) {
        if (!stop) setError(sayError(e))
      }
      if (!stop) timer = setTimeout(pull, 10_000)
    }
    pull()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [call])
  return (
    <section className="ax-list">
      <h2 className="px-h2">Events</h2>
      <ErrorLine>{error}</ErrorLine>
      {events?.length ? (
        <div className="px-scroll ax-tall">
          <table className="px-table ax-static">
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col">Application</th>
                <th scope="col">When</th>
                <th scope="col">Event id</th>
              </tr>
            </thead>
            <tbody>
              {[...events].reverse().map((e) => (
                <tr key={e.id}>
                  <th scope="row">
                    {eventLabel(e.type)}
                    <small>{e.type}</small>
                  </th>
                  <td>{name(e.application_id)}</td>
                  <td>{dayTime(e.created_at)}</td>
                  <td>{e.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        events ? (
          <Panel>
            <Empty title="No events yet">They appear when an application reaches you or changes.</Empty>
          </Panel>
        ) : (
          !error && <TableSkeleton cols={4} rows={6} />
        )
      )}
    </section>
  )
}

/** The signing secret comes back once, so it stays on screen until the partner closes it. */
export function SecretNote({ secret, onClose }: { secret: string; onClose: () => void }) {
  const { toast } = usePortal()
  return (
    <div className="ob-alert" role="status">
      <span className="ax-secret">
        <b>Save your webhook signing secret now. It is shown only once.</b>
        <code>{secret}</code>
      </span>
      <span className="ob-row">
        <button
          className="gp-btn small"
          onClick={() =>
            navigator.clipboard?.writeText(secret).then(
              () => toast('Secret copied'),
              () => toast('Select the secret and copy it'),
            )
          }
        >
          <Icon name="copy" size={15} /> Copy
        </button>
        <button className="gp-btn small outline" onClick={onClose}>
          I saved it
        </button>
      </span>
    </div>
  )
}

function WebhookPanel() {
  const { api, me, toast } = usePortal()
  const list = useApi<List<Webhook>>('/v1/webhooks')
  const { busy, error, send } = useSend()
  const [url, setUrl] = useState(me!.webhookUrl ?? '')
  const [secret, setSecret] = useState('')
  const [sure, setSure] = useState(false)
  const hook = list.data?.data[0]
  const add = (e: FormEvent) => {
    e.preventDefault()
    send(async () => {
      const made = await api.call<Webhook>('POST', '/v1/webhooks', { url: url.trim() })
      setSecret(made.secret ?? '')
      toast('Webhook added')
      list.reload()
    })
  }
  const remove = () =>
    send(async () => {
      await api.call('DELETE', '/v1/webhooks/' + hook!.id)
      setSure(false)
      setSecret('')
      toast('Webhook removed')
      list.reload()
    })
  return (
    <Panel title="Your webhook">
      <div className="ax-stack">
        {secret && <SecretNote secret={secret} onClose={() => setSecret('')} />}
        <ErrorLine>{list.error ?? error}</ErrorLine>
        {hook ? (
          <>
            <div className="ob-row between">
              <span className="ax-secret">
                <code>{hook.url}</code>
                <small>
                  {hook.is_test ? 'Test events' : 'Live events'}, added {dayTime(hook.created_at)}
                </small>
              </span>
              {sure ? (
                <span className="ob-row">
                  <button className="gp-btn small outline" onClick={() => setSure(false)}>
                    Keep it
                  </button>
                  <button className="gp-btn small danger" disabled={busy} onClick={remove}>
                    Remove webhook
                  </button>
                </span>
              ) : (
                <button className="gp-btn small outline" onClick={() => setSure(true)}>
                  Remove
                </button>
              )}
            </div>
            <Call m="DELETE" path="/v1/webhooks/{id}" />
          </>
        ) : (
          list.loading ? (
            <BlockSkeleton h={88} />
          ) : list.data && (
            <form className="ax-stack" onSubmit={add} noValidate>
              <label className="gp-field">
                <span>Webhook URL</span>
                <input type="url" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} placeholder="https://api.yourcompany.com/grab/webhooks" />
                <small>A public https address. Reply with any 2xx within 10 seconds.</small>
              </label>
              <div>
                <button className="gp-btn" disabled={busy || !url.trim()}>
                  Add webhook
                </button>
              </div>
              <Call m="POST" path="/v1/webhooks" />
            </form>
          )
        )}
      </div>
    </Panel>
  )
}

const DELIVERY = { pending: { label: 'Pending', tone: 'amber' }, succeeded: { label: 'Succeeded', tone: 'green' }, failed: { label: 'Failed', tone: 'red' } } as const
function Deliveries() {
  const [status, setStatus] = useState<'' | Delivery['status']>('')
  const { data, error, reload } = useApi<List<Delivery>>('/v1/webhook-deliveries' + (status ? '?status=' + status : ''))
  const name = useDriverName()
  return (
    <section className="ax-list">
      <div className="ob-row between">
        <h2 className="px-h2">Webhook deliveries</h2>
        <button className="gp-btn small outline" onClick={reload}>
          <Icon name="refresh" size={15} /> Refresh
        </button>
      </div>
      <div className="gp-chips" role="group" aria-label="Filter deliveries">
        {(['', 'pending', 'succeeded', 'failed'] as const).map((s) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)}>
            {s ? DELIVERY[s].label : 'All'}
          </button>
        ))}
      </div>
      <ErrorLine>{error}</ErrorLine>
      {data?.data.length ? (
        <div className="px-scroll ax-tall">
          <table className="px-table ax-static">
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col">Application</th>
                <th scope="col">Status</th>
                <th scope="col">Tries</th>
                <th scope="col">Last answer</th>
                <th scope="col">Next try</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((x) => (
                <tr key={x.id}>
                  <th scope="row">
                    {eventLabel(x.type)}
                    <small>event {x.event_id}</small>
                  </th>
                  <td>{name(x.application_id)}</td>
                  <td>
                    <Badge tone={DELIVERY[x.status].tone}>{DELIVERY[x.status].label}</Badge>
                  </td>
                  <td>{x.attempts}</td>
                  <td>{x.last_status_code ? <StatusCode code={x.last_status_code} /> : x.last_error ?? '–'}</td>
                  <td>{x.status === 'pending' && x.next_attempt_at ? dayTime(x.next_attempt_at) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        data ? (
          <Panel>
            <Empty title="No deliveries">The last 50 tries to reach your webhook appear here.</Empty>
          </Panel>
        ) : (
          !error && <TableSkeleton cols={6} rows={3} />
        )
      )}
    </section>
  )
}
