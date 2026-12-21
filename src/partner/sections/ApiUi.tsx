/** Small parts every API page shares, so each page reads like partner-api/API.md. */
import type { ReactNode } from 'react'
import { usePortal } from '../store'
import { API_STATUS_LABEL, API_STATUS_TONE } from '../api'
import type { ApiStatus, Method } from '../api'
import { DEMO } from '../demo'
import { Badge, Empty, Panel } from '../ui'

export const Pill = ({ s }: { s: ApiStatus }) => <Badge tone={API_STATUS_TONE[s]}>{API_STATUS_LABEL[s]}</Badge>

export const Call = ({ m, path }: { m: Method; path: string }) => (
  <span className="ax-call">
    <span className={'gp-method ' + m.toLowerCase()}>{m}</span>
    <code>{path}</code>
  </span>
)

/** Shows `skeleton` until the first answer, then the page. Shows the page only when this partner's key works (for Grab: when the API answers); says what to do when it doesn't. `sample`: demo mode may show sample data instead. */
export function NeedsApi({ children, skeleton, sample = false }: { children: ReactNode; skeleton: ReactNode; sample?: boolean }) {
  const { api, me } = usePortal()
  if (api.loading) return <>{skeleton}</>
  const ready = me!.type === 'admin' ? api.connected : api.ready(me!.id)
  if (ready || (sample && DEMO && !api.connected)) return <>{children}</>
  return (
    <Panel>
      <Empty title={api.connected ? 'Setting up your test key' : 'The partner API is not answering'}>
        {api.connected ? 'This takes a few seconds.' : 'This page fills in by itself as soon as the API is back.' + (import.meta.env.DEV ? ' To start it here: npm run api.' : '')}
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
