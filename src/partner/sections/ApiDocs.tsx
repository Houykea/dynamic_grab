/**
 * API documentation, built from partner-api/docs/openapi.json: the same file the API serves at /v1/docs.
 * Requests and response shapes come from that file; "Run it" makes the real call with this partner's test key.
 */
import { useState } from 'react'
import spec from '../../../partner-api/docs/openapi.json'
import { usePortal } from '../store'
import { TYPE_LABEL } from '../data'
import { API_URL, isApiType } from '../onboard'
import type { ApiPartnerType } from '../onboard'
import { PageHead } from '../ui'
import { useSend } from '../useApi'
import { Call, ErrorLine } from './ApiUi'
import { BlockSkeleton } from './Skeleton'
import type { ApiApplication, List, Method } from '../api'

type Schema = {
  $ref?: string
  type?: string | string[]
  format?: string
  enum?: string[]
  items?: Schema
  required?: string[]
  properties?: Record<string, Schema>
  allOf?: Schema[]
  description?: string
  minimum?: number
  maximum?: number
  maxLength?: number
  default?: unknown
  example?: unknown
}
type Param = { name: string; in: string; required?: boolean; description?: string; schema: Schema }
type Op = {
  tags: string[]
  summary: string
  parameters?: Param[]
  requestBody?: { content: { 'application/json': { schema: Schema } } }
  responses: Record<string, { description: string; content?: { 'application/json': { schema: Schema } } }>
}
const PATHS = spec.paths as unknown as Record<string, Record<string, Op>>
const SCHEMAS = spec.components.schemas as unknown as Record<string, Schema>

/** Follows references, and puts together schemas made of other ones. `required` of the outer schema wins. */
function resolve(s: Schema): Schema {
  if (s.$ref) return resolve(SCHEMAS[s.$ref.split('/').pop()!])
  if (!s.allOf) return s
  const parts = s.allOf.map(resolve)
  return { ...s, properties: Object.assign({}, ...parts.map((p) => p.properties)), required: s.required ?? parts.flatMap((p) => p.required ?? []) }
}
function typeOf(raw: Schema): string {
  const s = resolve(raw)
  if (s.enum) return s.enum.join(' or ')
  if (s.type === 'array') return 'list of ' + typeOf(s.items ?? {})
  if (s.format === 'date') return 'date (YYYY-MM-DD)'
  return [s.type ?? 'any'].flat().join(' or ')
}
const limits = (s: Schema) => [s.description, s.minimum != null && `min ${s.minimum}`, s.maximum != null && `max ${s.maximum}`, s.maxLength && `up to ${s.maxLength} characters`, s.default != null && `default ${s.default}`].filter(Boolean).join(', ')

/** A body to send: the spec's own example values, or the type where it gives none. */
function sampleBody(s: Schema, fields: string[]): string {
  const rows = fields.map((name) => {
    const f = resolve(s.properties![name])
    const value = f.example ?? f.enum?.[0]
    return `  "${name}": ${value == null ? (f.type === 'string' ? `"<${typeOf(f)}>"` : `<${typeOf(f)}>`) : JSON.stringify(value)}`
  })
  return `{\n${rows.join(',\n')}\n}`
}
/** What comes back, as names and types. */
function shape(raw: Schema, pad = ''): string {
  const s = resolve(raw)
  if (s.type === 'array' && s.items) return `[${shape(s.items, pad)}]`
  if (!s.properties) return typeOf(s)
  const rows = Object.entries(s.properties).map(([k, v]) => `${pad}  "${k}": ${shape(v, pad + '  ')}`)
  return `{\n${rows.join(',\n')}\n${pad}}` + ([s.type].flat().includes('null') ? ' or null' : '')
}

/** The spec marks calls for one partner type at the end of the summary: "Start review (bank)". */
const onlyFor = (op: Op): ApiPartnerType | undefined => (op.summary.endsWith('(bank)') ? 'bank' : op.summary.endsWith('(EV maker)') ? 'oem' : undefined)
const titleOf = (op: Op) => op.summary.replace(/ \((bank|EV maker)\)$/, '')
const ENDPOINTS = Object.entries(PATHS).flatMap(([path, ops]) => Object.entries(ops).map(([method, op]) => ({ method, path, op, only: onlyFor(op) })))
const GROUPS = [...new Set(ENDPOINTS.map((e) => e.op.tags[0]))]

const SECTIONS = [
  { id: 'start', label: 'Start here' },
  { id: 'rules', label: 'Rules' },
  { id: 'endpoints', label: 'All endpoints' },
  ...GROUPS.map((g) => ({ id: slug(g), label: g })),
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'errors', label: 'Errors' },
]
function slug(s: string) {
  return 'g-' + s.toLowerCase().replace(/\W+/g, '-')
}
/** Rules in partner-api/API.md that the spec has no words for. */
const FIELD_NOTE: Record<string, string> = {
  offered_rate_pct: "needed to approve, inside your product's rate range",
  payout_date: 'needed to approve',
  step: 'approved goes to ordered, ordered to preparing, preparing to ready',
  after: 'last event id you processed',
}
/** An EV maker decides rentals, which have no rate or payout. */
const BANK_FIELDS = ['offered_rate_pct', 'payout_date']

/** Who hears about which event (application_events in partner-api/database). The names come from the spec. */
const EVENT_INFO: Record<string, { to: ApiPartnerType[]; when: string }> = {
  sent_to_bank: { to: ['bank'], when: 'A driver applied to your bank' },
  sent_to_maker: { to: ['oem'], when: 'A driver wants to rent your EV' },
  approved: { to: ['oem'], when: 'A bank approved a loan for your EV' },
  ordered: { to: ['bank'], when: 'The EV maker ordered the EV' },
  preparing: { to: ['bank'], when: 'The EV maker is preparing the EV' },
  ready: { to: ['bank'], when: 'The EV is ready' },
  handed_over: { to: ['bank'], when: 'The driver got the EV' },
  cancelled: { to: ['bank', 'oem'], when: 'The application was cancelled' },
  consent_revoked: { to: ['bank', 'oem'], when: 'The driver stopped sharing their data' },
}
const EVENTS = SCHEMAS.Event.properties!.type.enum!.map((name) => ({ name, info: EVENT_INFO[name.replace('application.', '')] }))

const ERRORS: [number, string, string][] = [
  [400, 'invalid_json', 'The body is not valid JSON'],
  [401, 'missing_key, invalid_key', 'Wrong, missing or revoked key'],
  [403, 'partner_not_active, live_not_enabled, not_allowed_for_partner_type, test_key_only', 'Partner suspended, live not enabled, wrong partner type, or a live key on a sandbox call'],
  [404, 'not_found, no_such_endpoint', 'Not found, not visible to you, or no such address'],
  [405, 'method_not_allowed', 'The address exists, but not with this method'],
  [409, 'wrong_status, already_exists, sandbox_not_ready', 'Not possible now, for example already decided'],
  [422, 'missing_field, invalid_field, unknown_field', 'A field is missing or wrong; the message names it'],
  [429, 'rate_limited', 'More than 60 calls a minute'],
  [500, 'server_error', 'Something went wrong on our side'],
]

function Fields({ rows, first }: { first: string; rows: { name: string; schema: Schema; required: boolean; note?: string }[] }) {
  if (!rows.length) return null
  return (
    <div className="gp-tablewrap gp-ob-boxed">
      <table className="gp-table">
        <thead>
          <tr>
            <th>{first}</th>
            <th>Type</th>
            <th>Required</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => (
            <tr key={f.name} className="static">
              <td>
                <code className="gp-ob-mono">{f.name}</code>
              </td>
              <td>{typeOf(f.schema)}</td>
              <td>{f.required ? 'Yes' : 'No'}</td>
              <td>{[f.note, limits(f.schema)].filter(Boolean).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Makes a GET call for real and shows what the API answered. */
function RunIt({ path, params }: { path: string; params: string[] }) {
  const { api, me } = usePortal()
  const { busy, error, send } = useSend()
  const [got, setGot] = useState<{ path: string; answer: unknown } | null>(null)
  if (!api.ready(me!.id)) return <p className="ob-sub">You can run this call here when the partner API is answering.</p>
  const run = () =>
    send(async () => {
      setGot(null)
      let real = path
      if (path.includes('{id}')) {
        // An EV maker may read income reports of rentals only
        const plan = path.endsWith('/income-report') && me!.type === 'oem' ? '&plan=rent' : ''
        const { data } = await api.call<List<ApiApplication>>('GET', '/v1/applications?limit=1' + plan)
        if (!data.length) throw new Error('You have no application to try this with yet.')
        real = path.replace('{id}', data[0].id)
      } else if (params.includes('limit')) real += '?limit=2'
      setGot({ path: real, answer: await api.call('GET', real) })
    })
  return (
    <div className="ax-run">
      <button className="gp-btn small outline" disabled={busy} onClick={run}>
        {busy ? 'Calling' : 'Run it with my test key'}
      </button>
      <ErrorLine>{error}</ErrorLine>
      {busy && !got && <BlockSkeleton h={140} />}
      {got && (
        <>
          <Call m="GET" path={got.path} />
          <pre className="gp-code ax-tall">{JSON.stringify(got.answer, null, 2)}</pre>
        </>
      )}
    </div>
  )
}

function Endpoint({ e, type }: { e: (typeof ENDPOINTS)[number]; type: ApiPartnerType }) {
  const raw = e.op.requestBody?.content['application/json'].schema
  const body = raw && resolve(raw)
  const fields = Object.keys(body?.properties ?? {}).filter((f) => type === 'bank' || !e.path.endsWith('/decision') || !BANK_FIELDS.includes(f))
  // For a change, one field is enough to show the call
  const shown = e.method === 'patch' ? fields.filter((f) => body!.properties![f].example != null).slice(1, 2) : fields.filter((f) => body!.required?.includes(f) || BANK_FIELDS.includes(f))
  const codes = Object.entries(e.op.responses)
  const answer = codes.find(([code]) => code.startsWith('2'))?.[1].content?.['application/json'].schema
  return (
    <div className="ax-endpoint">
      <h3>{titleOf(e.op)}</h3>
      <Call m={e.method.toUpperCase() as Method} path={e.path} />
      {e.op.parameters && (
        <Fields first="Parameter" rows={e.op.parameters.map((p) => ({ name: p.name, schema: p.schema, required: !!p.required, note: [p.in, p.description ?? FIELD_NOTE[p.name]].filter(Boolean).join(', ') }))} />
      )}
      {body && <Fields first="Body field" rows={fields.map((name) => ({ name, schema: body.properties![name], required: !!body.required?.includes(name), note: FIELD_NOTE[name] }))} />}
      {body && (
        <pre className="gp-code">{`${e.method.toUpperCase()} ${e.path}\nAuthorization: Bearer evp_test_...\nContent-Type: application/json\n\n${sampleBody(body, shown)}`}</pre>
      )}
      {answer && (
        <details className="ax-shape">
          <summary>What comes back</summary>
          <pre className="gp-code ax-tall">{shape(answer)}</pre>
        </details>
      )}
      <ul className="ax-errors">
        {codes.map(([code, r]) => (
          <li key={code}>
            <b>{code}</b> {r.description}
          </li>
        ))}
      </ul>
      {e.method === 'get' && <RunIt path={e.path} params={(e.op.parameters ?? []).map((p) => p.name)} />}
    </div>
  )
}

export function ApiDocs() {
  const p = usePortal().me!
  if (!isApiType(p.type)) return null
  const type = p.type // a partner reads only the docs for its own kind of company
  const mine = ENDPOINTS.filter((e) => !e.only || e.only === type)
  const jump = (id: string) => (e: { preventDefault: () => void }) => {
    e.preventDefault()
    document.getElementById('doc-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <>
      <PageHead title={(type === 'bank' ? 'Bank' : TYPE_LABEL[type]) + ' API documentation'} sub={`${spec.info.title}, version ${spec.info.version}`} />
      <div className="gp-ob-docs-layout">
        <nav className="gp-ob-toc" aria-label="Documentation">
          {SECTIONS.map((d) => (
            <a key={d.id} href={'#doc-' + d.id} onClick={jump(d.id)}>
              {d.label}
            </a>
          ))}
        </nav>
        <article className="gp-ob-article">
          <section id="doc-start">
            <h2>Start here</h2>
            <ol className="ob-list">
              <li>Copy your test key from API connection.</li>
              <li>Call POST /v1/sandbox/reset to get fake applications where it is your turn.</li>
              <li>Call GET /v1/events, or add a webhook, to see what changed. Then act on each application.</li>
              <li>When your flow works, Grab turns on live access and you get a live key.</li>
            </ol>
            <p>
              API address: <code className="gp-ob-mono">{API_URL}</code>, for test and live keys.
            </p>
          </section>
          <section id="doc-rules">
            <h2>Rules</h2>
            <pre className="gp-code">{'GET /v1/me\nAuthorization: Bearer evp_test_...'}</pre>
            <ul className="ob-list">
              <li>Send your key as a bearer token on every call.</li>
              <li>A test key sees only sandbox data. A live key sees only real data.</li>
              <li>{type === 'bank' ? 'You see an application only after the driver consents.' : 'You see a loan application only after the bank approves it. Rentals come to you directly.'}</li>
              <li>A record you may not see returns 404, never 403.</li>
              <li>60 calls a minute per partner.</li>
            </ul>
          </section>
          <section id="doc-endpoints">
            <h2>All endpoints</h2>
            <div className="gp-tablewrap gp-ob-boxed">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Endpoint</th>
                    <th>What it does</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.map((e) => (
                    <tr key={e.method + e.path} className="static">
                      <td>
                        <Call m={e.method.toUpperCase() as Method} path={e.path} />
                      </td>
                      <td>{titleOf(e.op)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {GROUPS.map((g) => (
            <section key={g} id={'doc-' + slug(g)}>
              <h2>{g}</h2>
              {mine
                .filter((e) => e.op.tags[0] === g)
                .map((e) => (
                  <Endpoint key={type + e.method + e.path} e={e} type={type} />
                ))}
            </section>
          ))}
          <section id="doc-webhooks">
            <h2>Webhooks</h2>
            <p>We POST this to your URL when something changes:</p>
            <pre className="gp-code">{shape({ ...SCHEMAS.Event, properties: { ...SCHEMAS.Event.properties, type: { type: 'string' } } })}</pre>
            <p>
              Check the header X-EVP-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;. The hex is HMAC-SHA256 of &lt;t&gt;.&lt;raw body&gt; with your webhook secret. Reply with any 2xx within 10 seconds. We retry after 1 minute, 10
              minutes and 1 hour.
            </p>
            <div className="gp-tablewrap gp-ob-boxed">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {EVENTS.filter((w) => !w.info || w.info.to.includes(type)).map((w) => (
                    <tr key={w.name} className="static">
                      <td>
                        <code className="gp-ob-mono">{w.name}</code>
                      </td>
                      <td>{w.info?.when}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section id="doc-errors">
            <h2>Errors</h2>
            <p>Every error looks like this:</p>
            <pre className="gp-code">{'{ "error": { "code": "not_found", "message": "No such record for this API key." } }'}</pre>
            <div className="gp-tablewrap gp-ob-boxed">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Codes</th>
                    <th>Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {ERRORS.map(([status, codes, text]) => (
                    <tr key={status} className="static">
                      <td>{status}</td>
                      <td>
                        <code className="gp-ob-mono">{codes}</code>
                      </td>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </article>
      </div>
    </>
  )
}
