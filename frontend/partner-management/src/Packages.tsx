/**
 * Grab staff: package offers, designed and first built by yiyi. A package is a vehicle from an EV maker,
 * either rented or bought with a bank's loan. The list is kept in this browser; "Roll out" only marks it.
 */
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../../partner-web-portal/src/store'
import { partnerName, usd, usd2 } from '../../partner-web-portal/src/data'
import type { EvModel, List } from '../../partner-web-portal/src/api'
import { sayError } from '../../partner-web-portal/src/useApi'
import { Badge, Drawer, Empty, Icon, PageHead, Panel } from '../../partner-web-portal/src/ui'
import { ErrorLine } from '../../partner-web-portal/src/sections/ApiUi'

type Kind = 'rent' | 'loan'
type Pkg = {
  id: string
  kind: Kind
  model: string
  makerId: string
  bankId?: string
  rentPerDay?: number
  deposit?: number
  price?: number
  rate?: number
  term?: number
  downPct?: number
  rolledOut?: boolean
}

const KEY = 'gp-packages'
function load(): Pkg[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '') as Pkg[]) ?? []
  } catch {
    return []
  }
}

/** A loan's payment each month, from the yearly rate. */
const monthly = (amount: number, rate: number, term: number) => (rate ? (amount * (rate / 1200)) / (1 - (1 + rate / 1200) ** -term) : amount / term)

/** What the driver pays, in one line, for either kind of package. */
function priceOf(p: Pkg) {
  if (p.kind === 'rent') return { main: usd2(p.rentPerDay ?? 0) + ' a day', note: (p.deposit ? usd(p.deposit) : 'No') + ' deposit' }
  const down = ((p.price ?? 0) * (p.downPct ?? 0)) / 100
  return { main: usd2(monthly((p.price ?? 0) - down, p.rate ?? 0, p.term ?? 1)) + ' a month', note: `${usd(down)} down · ${p.term} months · ${p.rate}% a year` }
}

/** Every EV maker's models, read as that maker. */
function useModels() {
  const { db, api } = usePortal()
  const { call, ready } = api
  const makers = db.partners.filter((p) => p.type === 'oem' && ready(p.id)).map((p) => p.id)
  const key = makers.join(' ')
  const [got, setGot] = useState<{ models: EvModel[]; error?: string }>({ models: [] })
  useEffect(() => {
    let stop = false
    Promise.all((key ? key.split(' ') : []).map((id) => call<List<EvModel>>('GET', '/v1/ev-models', undefined, id))).then(
      (lists) => !stop && setGot({ models: lists.flatMap((l) => l.data) }),
      (e) => !stop && setGot({ models: [], error: sayError(e) }),
    )
    return () => {
      stop = true
    }
  }, [key, call])
  return got
}

export function AdminPackages() {
  const { db } = usePortal()
  const [list, setList] = useState<Pkg[]>(load)
  const [adding, setAdding] = useState(false)
  const save = (next: Pkg[]) => {
    setList(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }

  return (
    <>
      <PageHead
        title="Package offers"
        sub="What a driver can choose: a vehicle from an EV maker, rented or bought with a bank loan."
        actions={
          <button className="gp-btn" onClick={() => setAdding(true)}>
            <Icon name="plus" size={17} /> New package
          </button>
        }
      />
      <Panel flush>
        {list.length ? (
          <div className="px-scroll">
            <table className="px-table ax-static">
              <thead>
                <tr>
                  <th scope="col">Package</th>
                  <th scope="col">Partner</th>
                  <th scope="col">Type</th>
                  <th scope="col">Driver pays</th>
                  <th scope="col">Driver app</th>
                  <th scope="col">
                    <span className="gp-sr">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const pr = priceOf(p)
                  return (
                    <tr key={p.id}>
                      <th scope="row">{p.model}</th>
                      <td>{partnerName(db, p.kind === 'loan' ? p.bankId : p.makerId)}</td>
                      <td>
                        <Badge tone={p.kind === 'rent' ? 'blue' : 'green'}>{p.kind === 'rent' ? 'Rent' : 'Loan'}</Badge>
                      </td>
                      <td>
                        {pr.main}
                        <small>{pr.note}</small>
                      </td>
                      <td>
                        {p.rolledOut ? (
                          <Badge tone="green">Rolled out</Badge>
                        ) : (
                          <button className="gp-btn small" onClick={() => save(list.map((x) => (x.id === p.id ? { ...x, rolledOut: true } : x)))}>
                            Roll out to driver app
                          </button>
                        )}
                      </td>
                      <td>
                        <button className="gp-btn small outline" onClick={() => save(list.filter((x) => x.id !== p.id))} aria-label={'Remove ' + p.model}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No packages yet">Create one to offer a rental or a loan to drivers.</Empty>
        )}
      </Panel>
      {adding && (
        <NewPackage
          onClose={() => setAdding(false)}
          onSave={(p) => {
            save([...list, p])
            setAdding(false)
          }}
        />
      )}
    </>
  )
}

const TYPES: { kind: Kind; title: string; text: string }[] = [
  { kind: 'rent', title: 'EV maker', text: 'Rent a vehicle' },
  { kind: 'loan', title: 'Loan from bank', text: 'Buy with a loan' },
]

function NewPackage({ onClose, onSave }: { onClose: () => void; onSave: (p: Pkg) => void }) {
  const { db } = usePortal()
  const { models, error: modelError } = useModels()
  const banks = db.partners.filter((p) => p.type === 'bank')
  const [kind, setKind] = useState<Kind | null>(null)
  const [f, setF] = useState({ modelId: '', bankId: banks[0]?.id ?? '', rent: '', deposit: '', rate: '', term: '', down: '' })
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const model = models.find((m) => m.id === f.modelId) ?? models[0]

  const base = { id: '', model: model?.model_name ?? '', makerId: model?.maker_id ?? '' }
  const draft: Pkg =
    kind === 'loan'
      ? { ...base, kind, bankId: f.bankId, price: model?.price_usd, rate: Number(f.rate), term: Number(f.term), downPct: Number(f.down || 0) }
      : { ...base, kind: 'rent', rentPerDay: Number(f.rent), deposit: Number(f.deposit || 0) }
  const valid = !!model && (kind === 'rent' ? draft.rentPerDay! > 0 : kind === 'loan' && !!f.bankId && draft.term! > 0 && f.rate !== '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!kind) return
    if (!valid) return setError(!model ? 'No EV maker has added a model yet.' : kind === 'rent' ? 'Enter the rent a day.' : 'Choose a bank and enter the rate and the term.')
    onSave({ ...draft, id: crypto.randomUUID() })
  }

  return (
    <Drawer title="New package" onClose={onClose}>
      <div className="pk-types">
        {TYPES.map((t) => (
          <button key={t.kind} type="button" className="pk-type" aria-pressed={kind === t.kind} onClick={() => setKind(t.kind)}>
            <b>{t.title}</b>
            <span>{t.text}</span>
          </button>
        ))}
      </div>
      {kind && (
        <form className="gp-form plain" onSubmit={submit} noValidate>
          <label className="gp-field">
            <span>Vehicle</span>
            <select value={model?.id ?? ''} onChange={set('modelId')}>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.model_name} · {m.maker_name} · {usd(m.price_usd)}
                </option>
              ))}
            </select>
          </label>
          {kind === 'rent' ? (
            <div className="gp-two">
              <label className="gp-field">
                <span>Rent a day, USD</span>
                <input type="number" min={0} step={0.5} value={f.rent} onChange={set('rent')} />
              </label>
              <label className="gp-field">
                <span>Deposit, USD</span>
                <input type="number" min={0} value={f.deposit} onChange={set('deposit')} />
              </label>
            </div>
          ) : (
            <>
              <label className="gp-field">
                <span>Bank</span>
                <select value={f.bankId} onChange={set('bankId')}>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="gp-two">
                <label className="gp-field">
                  <span>Rate, % a year</span>
                  <input type="number" min={0} step={0.1} value={f.rate} onChange={set('rate')} />
                </label>
                <label className="gp-field">
                  <span>Term, months</span>
                  <input type="number" min={1} value={f.term} onChange={set('term')} />
                </label>
              </div>
              <label className="gp-field">
                <span>Down payment, %</span>
                <input type="number" min={0} max={100} value={f.down} onChange={set('down')} />
              </label>
            </>
          )}
          {valid && (
            <p className="gd-muted" role="status">
              Driver pays <b>{priceOf(draft).main}</b> · {priceOf(draft).note}
            </p>
          )}
          <ErrorLine>{error || modelError}</ErrorLine>
          <button className="gp-btn">Add package</button>
        </form>
      )}
    </Drawer>
  )
}
