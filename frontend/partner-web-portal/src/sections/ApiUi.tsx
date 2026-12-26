/** Small parts every API page shares, so each page reads like backend/API.md. */
import type { ReactNode } from 'react'
import { usePortal } from '../store'
import { API_STATUS_LABEL, API_STATUS_TONE } from '../api'
import type { ApiStatus, Method } from '../api'
import { Badge, Empty, Panel } from '../ui'

export const Pill = ({ s }: { s: ApiStatus }) => <Badge tone={API_STATUS_TONE[s]}>{API_STATUS_LABEL[s]}</Badge>

export const Call = ({ m, path }: { m: Method; path: string }) => (
  <span className="ax-call">
    <span className={'gp-method ' + m.toLowerCase()}>{m}</span>
    <code>
      {path.split(/(\{\w+\})/).map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part))}
    </code>
  </span>
)

/** Shows `skeleton` until the first answer, then the page. Shows the page only when this partner's key works (for Grab: when the API answers); says what to do when it doesn't. */
export function NeedsApi({ children, skeleton }: { children: ReactNode; skeleton: ReactNode }) {
  const { api, me } = usePortal()
  if (api.loading) return <>{skeleton}</>
  const ready = me!.type === 'admin' ? api.connected : api.ready(me!.id)
  if (ready) return <>{children}</>
  return (
    <Panel>
      <Empty title={api.connected ? 'Setting up your account' : 'No connection right now'}>
        {api.connected ? 'This takes a few seconds.' : 'This page will load by itself.'}
      </Empty>
    </Panel>
  )
}

export const ErrorLine = ({ children }: { children?: string }) =>
  children ? (
    <p className="gp-error" role="alert">
      {children}
    </p>
  ) : null

export type FactRow = [string, ReactNode]
/** An HTTP status code: green when it worked, amber when the call was wrong, red when the server failed. */
export function StatusCode({ code }: { code: string | number }) {
  const first = String(code)[0]
  return <span className={'gp-method ' + (first === '2' ? 'ok' : first === '4' ? 'warn' : first === '5' ? 'bad' : 'other')}>{code}</span>
}

export function Facts({ rows }: { rows: FactRow[] }) {
  return (
    <dl className="ax-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v ?? '–'}</dd>
        </div>
      ))}
    </dl>
  )
}
