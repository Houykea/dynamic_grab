/** Grab staff: package offers. A package is a vehicle from an EV maker, either rented or bought with a bank's loan. */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../store'
import { modelOf, monthly, partnerName, usd, usd2 } from '../data'
import { Badge, Drawer, Empty, Icon, PageHead, Panel, SampleButton } from '../ui'
import { ErrorLine } from './ApiUi'

type Kind = 'rent' | 'loan'
type Pkg = {
  id: string
  kind: Kind
  modelId: string
  bankId?: string
  rentPerDay?: number
  deposit?: number
  rate?: number
  term?: number
  downPct?: number
  rolledOut?: boolean
}

const KEY = 'gp-packages'
const SEED: Pkg[] = [
  { id: 'k1', kind: 'rent', modelId: 'm-tuk', rentPerDay: 9, deposit: 50 },
  {
    id: 'k2',
    kind: 'loan',
    modelId: 'm-dolphin',
    bankId: 'p-aba',
    rate: 8,
    term: 48,
    downPct: 10,
  },
]
function load(): Pkg[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as Pkg[]
  } catch {
    return SEED
  }
}

/** What the driver pays, in one line, for either kind of package. */
function price(p: Pkg) {
  const m = modelOf(p.modelId)
  if (p.kind === 'rent')
    return {
      main: usd2(p.rentPerDay ?? 0) + ' a day',
      note: (p.deposit ? usd(p.deposit) : 'No') + ' deposit',
    }
  const down = (m.price * (p.downPct ?? 0)) / 100
  return {
    main: usd2(monthly(m.price - down, p.rate ?? 0, p.term ?? 1)) + ' a month',
    note: `${usd(down)} down · ${p.term} months · ${p.rate}% a year`,
  }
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
        title="Package offer"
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
                  const m = modelOf(p.modelId)
                  const pr = price(p)
                  return (
                    <tr key={p.id}>
                      <th scope="row">{m.name}</th>
                      <td>{p.kind === 'loan' ? partnerName(db, p.bankId) : partnerName(db, m.maker)}</td>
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
                        <button className="gp-btn small outline" onClick={() => save(list.filter((x) => x.id !== p.id))} aria-label={'Remove ' + m.name}>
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
  const banks = db.partners.filter((p) => p.type === 'bank')
  const [kind, setKind] = useState<Kind | null>(null)
  const [how, setHow] = useState<'upload' | 'manual'>('manual')
  const [file, setFile] = useState('')
  const [f, setF] = useState({
    modelId: db.models[0]?.id ?? '',
    bankId: banks[0]?.id ?? '',
    rent: '',
    deposit: '',
    rate: '',
    term: '',
    down: '',
  })
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const autofill = () => setF({ ...f, rent: '9', deposit: '50', rate: '8', term: '48', down: '10' })

  const draft: Pkg =
    kind !== 'loan'
      ? {
          id: '',
          kind: 'rent',
          modelId: f.modelId,
          rentPerDay: Number(f.rent),
          deposit: Number(f.deposit || 0),
        }
      : {
          id: '',
          kind,
          modelId: f.modelId,
          bankId: f.bankId,
          rate: Number(f.rate),
          term: Number(f.term),
          downPct: Number(f.down || 0),
        }
  const valid = kind === null ? false : kind === 'rent' ? draft.rentPerDay! > 0 : draft.term! > 0 && Number.isFinite(draft.rate)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!kind) return
    if (!valid) return setError(kind === 'rent' ? 'Enter the rent a day.' : 'Enter the rate and the term.')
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
          <div className="gp-chips" role="group" aria-label="How to add">
            <button type="button" aria-pressed={how === 'upload'} onClick={() => setHow('upload')}>
              Upload document
            </button>
            <button type="button" aria-pressed={how === 'manual'} onClick={() => setHow('manual')}>
              Add manually
            </button>
          </div>
          {how === 'upload' && (
            <label className="pk-drop">
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  const name = e.target.files?.[0]?.name
                  if (name) {
                    setFile(name)
                    autofill()
                  }
                }}
              />
              <b>{file || 'Choose a file'}</b>
              <span>{file ? 'Details filled in below. Check them.' : 'The partner’s offer sheet, PDF or image'}</span>
            </label>
          )}
          <SampleButton onClick={autofill}>Autofill</SampleButton>
          <label className="gp-field">
            <span>Vehicle</span>
            <select value={f.modelId} onChange={set('modelId')}>
              {db.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {partnerName(db, m.maker)} · {usd(m.price)}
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
              Driver pays <b>{price(draft).main}</b> · {price(draft).note}
            </p>
          )}
          <ErrorLine>{error}</ErrorLine>
          <button className="gp-btn">Add package</button>
        </form>
      )}
    </Drawer>
  )
}
