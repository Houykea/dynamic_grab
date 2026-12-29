/**
 * API documentation, built from backend/docs/openapi.json: the same file the API serves at /v1/docs.
 * Requests and response shapes come from that file; "Run it" makes the real call with this partner's test key.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import spec from '../../../../backend/docs/openapi.json'
import { linkTo, usePath } from '../router'
import { usePortal } from '../store'
import { TYPE_LABEL } from '../data'
import { API_URL, isApiType, statusOf } from '../onboard'
import type { ApiPartnerType } from '../onboard'
import { PageHead } from '../ui'
import { useSend } from '../useApi'
import { Call, ErrorLine, StatusCode } from './ApiUi'
import { BlockSkeleton } from './Skeleton'
import { FlowDemo } from './FlowDemo'
import { SEND, sampleAnswer, sampleEvent } from './sampleAnswers'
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
    const value = f.example ?? SEND[name] ?? f.enum?.[0]
    return `  "${name}": ${value == null ? (f.type === 'string' ? `"<${typeOf(f)}>"` : `<${typeOf(f)}>`) : JSON.stringify(value)}`
  })
  return `{\n${rows.join(',\n')}\n}`
}
/** What comes back, as names and types: only for a call that has no sample yet. */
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

/** Each has its own address, /partner/app/docs/<id>, and shows alone. */
const SECTIONS = [
  { id: 'start', label: 'How it works' },
  { id: 'demo', label: 'See a demo' },
  { id: 'testing', label: 'Use the sandbox' },
  { id: 'production', label: 'Production' },
  { id: 'rules', label: 'Rules' },
  { id: 'endpoints', label: 'All endpoints' },
  ...GROUPS.map((g) => ({ id: slug(g), label: groupName(g) })),
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'errors', label: 'Errors' },
]
/** The spec calls it a catalog. The portal calls the same thing a package offer. */
function groupName(g: string) {
  return g === 'Catalog' ? 'Package offers' : g
}
function slug(s: string) {
  return 'g-' + s.toLowerCase().replace(/\W+/g, '-')
}
const toSection = (id: string) => linkTo('/partner/app/docs/' + id)
/** An endpoint's own address is its group's plus this: /partner/app/docs/g-catalog/get-v1-loan-products */
const endpointId = (e: (typeof ENDPOINTS)[number]) => (e.method + e.path).replace(/\W+/g, '-').replace(/-$/, '')
const Part = ({ on, children }: { on: boolean; children: ReactNode }) => (on ? <section>{children}</section> : null)
/** Rules in backend/API.md that the spec has no words for. */
const FIELD_NOTE: Record<string, string> = {
  offered_rate_pct: "needed to approve, inside your product's rate range",
  payout_date: 'needed to approve',
  step: 'approved goes to ordered, ordered to preparing, preparing to ready',
  after: 'last event id you processed',
}
/** What each field of an offer means. The limits are the ones in backend/api/src/modules/catalog/catalog.dto.ts. */
const OFFER_NOTE: Record<string, string> = {
  // a bank's loan
  name: 'Name drivers see, up to 120 characters',
  rate_min_pct: 'Lowest interest, % a year',
  rate_max_pct: 'Highest interest, % a year. Not below the lowest',
  term_months: 'Months the driver can choose to pay back, 1 to 120 each',
  max_amount_usd: 'Biggest loan, in US dollars',
  min_months_on_grab: 'Months the driver must have on Grab',
  min_monthly_earnings_usd: 'Least the driver must earn a month, in US dollars',
  documents_needed: 'Papers the driver must bring',
  down_payment_pct: 'First payment, % of the price, 0 to 90',
  max_share_pct: "Most a repayment can take, % of the driver's earnings",
  min_rating: 'Lowest driver rating, 0 to 5',
  answer_days: 'Days you need to answer, 1 to 60. null if you do not say',
  min_amount_usd: 'Smallest loan you give',
  fee_pct: 'One-time fee, percent of the loan, 0 to 20',
  fee_min_usd: 'The fee is never less than this',
  rate_from: 'true if a driver can get a higher rate than shown',
  tenor_rules: 'Months by monthly earnings: [{"from": 480, "months": [24, 36]}]',
  notes: 'Up to 10 short lines the driver reads',
  source_url: 'Your web page about this loan',
  vehicle_types: 'Vehicles this loan is for',
  // an EV maker's vehicle
  model_name: 'Name drivers see, up to 120 characters',
  vehicle_type: 'Kind of vehicle',
  price_usd: 'Price to buy, in US dollars',
  battery_warranty_months: 'Battery warranty, in months',
  rent_per_day_usd: 'Rent a day, in US dollars. Leave out if not for rent',
  stock: 'How many you have. Drivers do not see it at 0',
  rtb_per_day_usd: 'Rent to buy a day, in US dollars. Send it with rtb_months',
  rtb_months: 'Months until the driver owns it, 1 to 120',
  trial_days: 'Free days to try it',
  deposit_usd: 'Deposit, in US dollars',
  range_km: 'Distance on a full battery, in km',
  battery_kwh: 'Battery size, in kWh',
  is_active: 'Drivers can choose it. Send false to hide it',
  // added by Grab
  id: 'Made by Grab. Keep it: you need it to edit the offer',
  bank_id: "The bank's id at Grab",
  bank_name: 'Name of the bank',
  maker_id: "The EV maker's id at Grab",
  maker_name: 'Name of the EV maker',
  created_at: 'When it was added',
  updated_at: 'When it last changed',
}
/** An EV maker decides rentals, which have no rate or payout. */
const BANK_FIELDS = ['offered_rate_pct', 'payout_date']

/** Who hears about which event (application_events in backend/database). The names come from the spec. */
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

/** What the database fills in when an optional field is left out. */
const OFFER_DEFAULT: Record<string, string> = {
  min_months_on_grab: '0',
  min_monthly_earnings_usd: '0',
  documents_needed: 'none',
  down_payment_pct: '10',
  max_share_pct: '35',
  min_rating: '4.5',
  answer_days: '2',
  vehicle_types: 'all three',
  stock: '0',
  trial_days: '0',
  deposit_usd: '0',
  is_active: 'true',
}
type AnswerField = { name: string; type: string; example: unknown }
/** Every field in an answer, with its place: data[].id, driver.phone. Types come from the spec, or from the sample where the spec has none. */
function answerFields(value: unknown, raw?: Schema, name = ''): AnswerField[] {
  if (value === undefined) return []
  const s = raw && resolve(raw)
  if (Array.isArray(value) && typeof value[0] === 'object') return answerFields(value[0], s?.items, name + '[]')
  // A part that is empty in the sample, like the rent of a loan: its fields still show, without an example
  if (value === null && s?.properties) return Object.entries(s.properties).map(([k, v]) => ({ name: `${name}.${k}`, type: typeOf(v), example: undefined }))
  if (value && typeof value === 'object' && !Array.isArray(value)) return Object.entries(value).flatMap(([k, v]) => answerFields(v, s?.properties?.[k], name ? `${name}.${k}` : k))
  const one = Array.isArray(value) ? value[0] : value
  const time = one === null ? name.endsWith('_at') : typeof one === 'string' && /^\d{4}-\d\d-\d\dT/.test(one)
  const plain = (time ? 'date and time' : one === null ? 'string' : typeof one) + (one === null || [s?.type].flat().includes('null') ? ' or null' : '')
  const type = time || !s?.type ? (Array.isArray(value) ? 'list of ' : '') + plain : typeOf(s)
  return [{ name, type, example: value }]
}
function AnswerTable({ rows, notes }: { rows: AnswerField[]; notes?: Record<string, string> }) {
  return (
    <div className="gp-tablewrap gp-ob-boxed">
      <table className="gp-table">
        <thead>
          <tr>
            <th>Response field</th>
            <th>Type</th>
            <th>Example</th>
            {notes && <th>Notes</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => (
            <tr key={f.name} className="static">
              <td>
                <code className="gp-ob-mono">{f.name}</code>
              </td>
              <td>{f.type}</td>
              <td className="ax-example">{f.example === undefined ? '–' : JSON.stringify(f.example)}</td>
              {notes && <td>{notes[f.name.replace('data[].', '')]}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
const count = (n: number) => `${n} ${n === 1 ? 'field' : 'fields'}`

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

function Endpoint({ e, type, on }: { e: (typeof ENDPOINTS)[number]; type: ApiPartnerType; on: boolean }) {
  const raw = e.op.requestBody?.content['application/json'].schema
  const body = raw && resolve(raw)
  const fields = Object.keys(body?.properties ?? {}).filter((f) => type === 'bank' || !e.path.endsWith('/decision') || !BANK_FIELDS.includes(f))
  // For a change, one field is enough to show the call
  const offer = e.op.tags[0] === 'Catalog'
  const adds = offer && e.method === 'post' // the call a partner builds first: shown in full
  const shown = adds ? fields : e.method === 'patch' ? fields.filter((f) => body!.properties![f].example != null).slice(1, 2) : fields.filter((f) => body!.required?.includes(f) || BANK_FIELDS.includes(f))
  const codes = Object.entries(e.op.responses)
  const answer = codes.find(([code]) => code.startsWith('2'))?.[1].content?.['application/json'].schema
  const sample = sampleAnswer(e.method, e.path, type)
  const back = answerFields(sample, answer)
  const must = fields.filter((f) => body!.required?.includes(f)).length
  return (
    <div className="ax-endpoint" id={endpointId(e)} aria-current={on || undefined}>
      <h3>{titleOf(e.op)}</h3>
      <Call m={e.method.toUpperCase() as Method} path={e.path} />
      {e.op.parameters && (
        <Fields first="Parameter" rows={e.op.parameters.map((p) => ({ name: p.name, schema: p.schema, required: !!p.required, note: [p.in, p.description ?? FIELD_NOTE[p.name]].filter(Boolean).join(', ') }))} />
      )}
      {body && (
        <>
          <h4>
            You send: {count(fields.length)}, {must || 'none'} required
          </h4>
          <Fields first="Body field" rows={fields.map((name) => ({ name, schema: body.properties![name], required: !!body.required?.includes(name), note: offer ? OFFER_NOTE[name] + (adds && OFFER_DEFAULT[name] ? `. If left out: ${OFFER_DEFAULT[name]}` : '') : FIELD_NOTE[name] }))} />
        </>
      )}
      {body && (
        <pre className="gp-code">{`${e.method.toUpperCase()} ${e.path}\nAuthorization: Bearer evp_test_...\nContent-Type: application/json\n\n${sampleBody(body, shown)}`}</pre>
      )}
      {(sample || answer) && (
        <details className="ax-shape" open={adds}>
          <summary>You get back{back.length > 0 && `: ${count(back.length)}`}</summary>
          {back.length > 0 && <AnswerTable rows={back} notes={offer ? OFFER_NOTE : undefined} />}
          <pre className="gp-code ax-tall">{sample ? JSON.stringify(sample, null, 2) : shape(answer!)}</pre>
        </details>
      )}
      <ul className="ax-errors">
        {codes.map(([code, r]) => (
          <li key={code}>
            <StatusCode code={code} />
            <span>{r.description}</span>
          </li>
        ))}
      </ul>
      {e.method === 'get' && <RunIt path={e.path} params={(e.op.parameters ?? []).map((p) => p.name)} />}
    </div>
  )
}

export function ApiDocs() {
  const p = usePortal().me!
  const [, , , , wanted, endpoint] = usePath().split('/')
  const open = SECTIONS.some((s) => s.id === wanted) ? wanted : 'start'
  useEffect(() => {
    if (endpoint) document.getElementById(endpoint)?.scrollIntoView()
  }, [open, endpoint])
  if (!isApiType(p.type)) return null
  const type = p.type // a partner reads only the docs for its own kind of company
  const live = statusOf(p) === 'live'
  const area = '/partner/app/'
  const mine = ENDPOINTS.filter((e) => !e.only || e.only === type)
  return (
    <>
      <PageHead title={(type === 'bank' ? 'Bank' : TYPE_LABEL[type]) + ' API documentation'} sub={`${spec.info.title}, version ${spec.info.version}`} />
      <div className="gp-ob-docs-layout">
        <nav className="gp-ob-toc" aria-label="Documentation">
          {SECTIONS.map((d) => (
            <a key={d.id} aria-current={d.id === open ? 'page' : undefined} {...toSection(d.id)}>
              {d.label}
            </a>
          ))}
        </nav>
        <article className="gp-ob-article">
          <Part on={open === 'start'}>
            <h2>How it works</h2>
            <p>Your system talks to Grab through this API. You build your side and test it with fake drivers. Then Grab turns on real ones.</p>
            <ol className="ob-list">
              <li>Try the{' '}
                <a className="ob-link" {...toSection('demo')}>
                  demo
                </a>
                , then read the{' '}
                <a className="ob-link" {...toSection('rules')}>
                  rules
                </a>
                .</li>
              <li>
                Add your {type === 'bank' ? 'loan offer' : 'EV models'} on the{' '}
                <a className="ob-link" {...linkTo(area + (type === 'bank' ? 'products' : 'models'))}>
                  {type === 'bank' ? 'Loan offers' : 'EV models'}
                </a>{' '}
                page, or through the API.
              </li>
              <li>Build the calls in your own system and try them in the sandbox.</li>
              <li>
                Ask to start on the{' '}
                <a className="ob-link" {...linkTo(area + (live ? 'developers' : 'start'))}>
                  {live ? 'Connect your system' : 'Go live'}
                </a>{' '}
                page. Grab checks and gives you a live key.
              </li>
            </ol>
          </Part>
          <Part on={open === 'demo'}>
            <h2>See a demo</h2>
            <p>Follow one driver from start to finish. Nothing here is real or saved.</p>
            <FlowDemo type={type} />
          </Part>
          <Part on={open === 'testing'}>
            <h2>Use the sandbox</h2>
            <p>
              Your test key starts with <code className="gp-ob-mono">evp_test_</code> and is on the{' '}
              <a className="ob-link" {...linkTo(live ? '/partner/app/developers' : '/partner/app/sandbox')}>
                {live ? 'Connect your system' : 'Sandbox'}
              </a>{' '}
              page. It only sees fake applications. Try whatever your system needs. A good order is:
            </p>
            <ol className="ob-list">
              <li>Check your key with the first call below.</li>
              <li>Add your webhook with POST /v1/webhooks, and save the secret it returns. It is shown once.</li>
              <li>
                Get fake applications with the second call. {type === 'bank' ? 'You get 3 loan requests to decide.' : 'You get 3 approved loans and 2 rental requests.'}
              </li>
              {type === 'bank' ? (
                <>
                  <li>Approve one application, with a rate and a payout date.</li>
                  <li>Reject another one, with a reason.</li>
                </>
              ) : (
                <>
                  <li>Move one loan order to ordered, then to preparing.</li>
                  <li>Approve one rental and record its handover.</li>
                </>
              )}
            </ol>
            <pre className="gp-code">{`curl ${API_URL}/v1/me \\\n  -H "Authorization: Bearer <your test key>"\n\ncurl -X POST ${API_URL}/v1/sandbox/reset \\\n  -H "Authorization: Bearer <your test key>"`}</pre>
            <p className="ob-alert amber">
              Fake applications need your own {type === 'bank' ? 'loan offer, and one EV model from an EV maker' : 'EV model, and one loan offer from a bank'}. If you get the error sandbox_not_ready, one of them is missing. Its message says which.
            </p>
          </Part>
          <Part on={open === 'production'}>
            <h2>Production</h2>
            <p>When Grab approves you, a live key appears next to your test key. The address and the calls stay the same.</p>
            <div className="gp-tablewrap gp-ob-boxed">
              <table className="gp-table">
                <thead>
                  <tr>
                    <th></th>
                    <th>Sandbox</th>
                    <th>Production</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Key', 'evp_test_...', 'evp_live_...'],
                    ['Drivers', 'Fake', 'Real'],
                    ['Address', API_URL, API_URL],
                    ['Webhook', 'Added with your test key', 'Add it again with your live key'],
                    ['Fake applications', 'POST /v1/sandbox/reset', 'Not available'],
                  ].map(([what, test, live]) => (
                    <tr key={what} className="static">
                      <td>{what}</td>
                      <td>{test}</td>
                      <td>{live}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <b>Before you switch to the live key</b>
            <ul className="ob-list">
              <li>Keep the key on your server, never in an app or a web page.</li>
              <li>Check the signature on every webhook.</li>
              <li>Expect the same event more than once. Use its id to skip repeats.</li>
              <li>Wait and try again when you get a 429 error.</li>
            </ul>
          </Part>
          <Part on={open === 'rules'}>
            <h2>Rules</h2>
            <pre className="gp-code">{'GET /v1/me\nAuthorization: Bearer evp_test_...'}</pre>
            <ul className="ob-list">
              <li>Send your key as a bearer token on every call.</li>
              <li>A test key sees only sandbox data. A live key sees only real data.</li>
              <li>{type === 'bank' ? 'You see an application only after the driver consents.' : 'You see a loan application only after the bank approves it. Rentals come to you directly.'}</li>
              <li>A record you may not see returns 404, never 403.</li>
              <li>60 calls a minute per partner.</li>
            </ul>
          </Part>
          <Part on={open === 'endpoints'}>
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
                  {mine.map((e) => {
                    const to = toSection(slug(e.op.tags[0]) + '/' + endpointId(e))
                    return (
                      // The whole row opens it; a click on the link inside reaches the row too
                      <tr key={e.method + e.path} onClick={to.onClick}>
                        <td>
                          <Call m={e.method.toUpperCase() as Method} path={e.path} />
                        </td>
                        <td>
                          <a className="ob-link" href={to.href}>
                            {titleOf(e.op)}
                          </a>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Part>
          {GROUPS.map((g) => (
            <Part key={g} on={open === slug(g)}>
              <h2>{groupName(g)}</h2>
              {g === 'Catalog' && (
                <p>
                  {type === 'bank' ? 'Your part of a package is the loan. The vehicle comes from an EV maker.' : 'Your part of a package is the vehicle. The loan comes from a bank.'} Start with the first call below. Photos and PDFs are added on the{' '}
                  <a className="ob-link" {...linkTo(area + (type === 'bank' ? 'products' : 'models'))}>
                    {type === 'bank' ? 'Loan offers' : 'EV models'}
                  </a>{' '}
                  page, not through the API.
                </p>
              )}
              {mine
                .filter((e) => e.op.tags[0] === g)
                // Adding an offer comes first: it is what a partner builds
                .sort((a, b) => (g === 'Catalog' ? Number(b.method === 'post') - Number(a.method === 'post') : 0))
                .map((e) => (
                  <Endpoint key={type + e.method + e.path} e={e} type={type} on={endpointId(e) === endpoint} />
                ))}
            </Part>
          ))}
          <Part on={open === 'webhooks'}>
            <h2>Webhooks</h2>
            <p>We POST this to your URL when something changes:</p>
            <pre className="gp-code">{JSON.stringify(sampleEvent(type), null, 2)}</pre>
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
          </Part>
          <Part on={open === 'errors'}>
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
                      <td>
                        <StatusCode code={status} />
                      </td>
                      <td>
                        <div className="ax-codes">
                          {codes.split(', ').map((c) => (
                            <code key={c} className="gp-ob-mono">
                              {c}
                            </code>
                          ))}
                        </div>
                      </td>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Part>
        </article>
      </div>
    </>
  )
}
