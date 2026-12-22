/** Loan products (made by banks) and EV models (made by EV makers). Everyone sees the active ones; a partner changes only its own. */
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { usePortal } from '../store'
import { usd, usd2 } from '../data'
import { VEHICLE_LABEL } from '../api'
import type { ApiMe, EvModel, List, LoanProduct, VehicleType } from '../api'
import { useApi, useSend } from '../useApi'
import { Badge, Drawer, Empty, Icon, PageHead, Panel } from '../ui'
import { ErrorLine, NeedsApi } from './ApiUi'
import { TableSkeleton } from './Skeleton'

const Active = ({ on }: { on: boolean }) => <Badge tone={on ? 'green' : 'grey'}>{on ? 'Active' : 'Not active'}</Badge>

function Table({ cols, edit, children }: { cols: string[]; edit: boolean; children: ReactNode }) {
  return (
    <div className="px-scroll">
      <table className="px-table ax-static">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
            {edit && (
              <th scope="col">
                <span className="gp-sr">Edit</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
const EditCell = ({ name, onClick }: { name: string; onClick: () => void }) => (
  <td>
    <button className="gp-btn small outline" onClick={onClick} aria-label={'Edit ' + name}>
      Edit
    </button>
  </td>
)

export const LoanProductsTable = ({ rows, onEdit }: { rows: LoanProduct[]; onEdit?: (p: LoanProduct) => void }) => (
  <Table cols={['Product', 'Rate a year', 'Terms', 'Max amount', 'Driver needs', 'Status']} edit={!!onEdit}>
    {rows.map((p) => (
      <tr key={p.id}>
        <th scope="row">
          {p.name}
          <small>
            {p.bank_name}, {p.vehicle_types.map((v) => VEHICLE_LABEL[v].toLowerCase()).join(', ')}
          </small>
        </th>
        <td>
          {p.rate_min_pct} to {p.rate_max_pct}%
        </td>
        <td>{p.term_months.join(', ')} months</td>
        <td>{usd(p.max_amount_usd)}</td>
        <td>
          {p.min_months_on_grab} months on Grab, rating {p.min_rating}+
          <small>Pays {p.down_payment_pct}% first, repayment up to {p.max_share_pct}% of earnings</small>
          <small>{p.min_monthly_earnings_usd ? usd(p.min_monthly_earnings_usd) + ' a month or more' : 'No minimum earnings'}</small>
          {p.documents_needed.length > 0 && <small>{p.documents_needed.map((x) => x.replaceAll('_', ' ')).join(', ')}</small>}
        </td>
        <td>
          <Active on={p.is_active} />
        </td>
        {onEdit && <EditCell name={p.name} onClick={() => onEdit(p)} />}
      </tr>
    ))}
  </Table>
)

export const EvModelsTable = ({ rows, onEdit }: { rows: EvModel[]; onEdit?: (m: EvModel) => void }) => (
  <Table cols={['Model', 'Type', 'Price', 'Rent a day', 'Battery warranty', 'Stock', 'Status']} edit={!!onEdit}>
    {rows.map((m) => (
      <tr key={m.id}>
        <th scope="row">
          {m.model_name}
          <small>{m.maker_name}</small>
        </th>
        <td>{VEHICLE_LABEL[m.vehicle_type]}</td>
        <td>{usd(m.price_usd)}</td>
        <td>
          {m.rent_per_day_usd == null ? 'Not for rent' : usd2(m.rent_per_day_usd)}
          {m.rtb_per_day_usd != null && m.rtb_months != null && <small>To own: {usd2(m.rtb_per_day_usd)} for {m.rtb_months} months</small>}
        </td>
        <td>{m.battery_warranty_months == null ? '–' : m.battery_warranty_months + ' months'}</td>
        <td>{m.stock}</td>
        <td>
          <Active on={m.is_active} />
        </td>
        {onEdit && <EditCell name={m.model_name} onClick={() => onEdit(m)} />}
      </tr>
    ))}
  </Table>
)

/** The frame both catalog pages share: your own rows first, then everybody else's active ones. */
function CatalogPage<T extends { id: string }>(p: {
  path: string
  title: string
  sub: string
  canEdit: boolean
  add: string
  empty: string
  others: string
  ownerOf: (row: T) => string
  table: (rows: T[], onEdit?: (row: T) => void) => ReactNode
  form: (row: T | null, onClose: () => void, onSaved: () => void) => ReactNode
}) {
  const list = useApi<List<T>>(p.path)
  const me = useApi<ApiMe>('/v1/me')
  const { loading } = usePortal().api
  const [edit, setEdit] = useState<T | 'new' | null>(null)
  const myId = me.data?.partner.id
  const rows = list.data?.data ?? []
  const own = rows.filter((r) => p.ownerOf(r) === myId)
  const others = rows.filter((r) => p.ownerOf(r) !== myId)
  const error = list.error ?? me.error
  return (
    <>
      <PageHead
        title={p.title}
        sub={p.sub}
        actions={
          p.canEdit &&
          (list.data || list.loading || loading) && (
            <button className="gp-btn" disabled={!list.data} onClick={() => setEdit('new')}>
              <Icon name="plus" size={17} /> {p.add}
            </button>
          )
        }
      />
      <NeedsApi skeleton={<TableSkeleton cols={6} />}>
        <ErrorLine>{error}</ErrorLine>
        {list.data && myId ? (
          <>
            {p.canEdit && (
              <section className="ax-list">
                <h2 className="px-h2">Yours</h2>
                {own.length ? (
                  p.table(own, setEdit)
                ) : (
                  <Panel>
                    <Empty title="Nothing here yet">{p.empty}</Empty>
                  </Panel>
                )}
              </section>
            )}
            {others.length > 0 && (
              <section className="ax-list">
                {p.canEdit && <h2 className="px-h2">{p.others}</h2>}
                {p.table(others)}
              </section>
            )}
          </>
        ) : (
          !error && <TableSkeleton cols={6} />
        )}
      </NeedsApi>
      {edit && p.form(edit === 'new' ? null : edit, () => setEdit(null), list.reload)}
    </>
  )
}

export function LoanProducts() {
  const bank = usePortal().me!.type === 'bank'
  return (
    <CatalogPage<LoanProduct>
      path="/v1/loan-products"
      title="Loan products"
      sub={bank ? 'The loans Grab drivers can apply for. You change only your own.' : 'Loans drivers can use to buy your EVs.'}
      canEdit={bank}
      add="Add loan product"
      empty="Drivers can apply once you add a loan product."
      others="Other banks"
      ownerOf={(r) => r.bank_id}
      table={(rows, onEdit) => <LoanProductsTable rows={rows} onEdit={onEdit} />}
      form={(row, onClose, onSaved) => <LoanProductForm p={row} onClose={onClose} onSaved={onSaved} />}
    />
  )
}

export function EvModels() {
  const maker = usePortal().me!.type === 'oem'
  return (
    <CatalogPage<EvModel>
      path="/v1/ev-models"
      title="EV models"
      sub={maker ? 'Your price, rent and stock, as Grab drivers see them.' : 'The EVs drivers can buy with your loans.'}
      canEdit={maker}
      add="Add EV model"
      empty="Drivers can choose your EVs once you add a model."
      others="Other EV makers"
      ownerOf={(r) => r.maker_id}
      table={(rows, onEdit) => <EvModelsTable rows={rows} onEdit={onEdit} />}
      form={(row, onClose, onSaved) => <EvModelForm m={row} onClose={onClose} onSaved={onSaved} />}
    />
  )
}

/* ---------------- forms: the fields of LoanProductInput and EvModelInput ---------------- */
type FormProps = { onClose: () => void; onSaved: () => void }
/** Saves with POST (new) or PATCH (existing), then closes. */
function useSave(path: string, id: string | undefined, { onClose, onSaved }: FormProps) {
  const { api, toast } = usePortal()
  const { busy, error, setError, send } = useSend()
  const save = async (body: object, said: string) => {
    if (!(await send(() => api.call(id ? 'PATCH' : 'POST', path + (id ? '/' + id : ''), body)))) return
    toast(said)
    onSaved()
    onClose()
  }
  return { busy, error, setError, save }
}
const bad = (ns: (number | null)[]) => ns.some((n) => n !== null && Number.isNaN(n))

function LoanProductForm({ p, ...props }: { p: LoanProduct | null } & FormProps) {
  const { busy, error, setError, save } = useSave('/v1/loan-products', p?.id, props)
  const [f, setF] = useState({
    name: p?.name ?? '',
    min: String(p?.rate_min_pct ?? ''),
    max: String(p?.rate_max_pct ?? ''),
    terms: p?.term_months.join(', ') ?? '',
    amount: String(p?.max_amount_usd ?? ''),
    months: String(p?.min_months_on_grab ?? 0),
    earn: String(p?.min_monthly_earnings_usd ?? 0),
    docs: p?.documents_needed.map((x) => x.replaceAll('_', ' ')).join(', ') ?? '',
    down: String(p?.down_payment_pct ?? 10),
    share: String(p?.max_share_pct ?? 35),
    rating: String(p?.min_rating ?? 4.5),
    answer: String(p?.answer_days ?? 2),
    types: p?.vehicle_types ?? (['tuktuk'] as VehicleType[]),
    active: p?.is_active ?? true,
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const split = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (![f.name, f.min, f.max, f.terms, f.amount].every((x) => x.trim())) return setError('Fill in the name, both rates, the terms and the maximum amount.')
    const body = {
      name: f.name.trim(),
      rate_min_pct: Number(f.min),
      rate_max_pct: Number(f.max),
      term_months: split(f.terms).map(Number),
      max_amount_usd: Number(f.amount),
      min_months_on_grab: Number(f.months),
      min_monthly_earnings_usd: Number(f.earn),
      documents_needed: split(f.docs).map((x) => x.toLowerCase().replaceAll(' ', '_')),
      down_payment_pct: Number(f.down),
      max_share_pct: Number(f.share),
      min_rating: Number(f.rating),
      answer_days: Number(f.answer),
      vehicle_types: f.types,
      is_active: f.active,
    }
    if (bad([...body.term_months, body.rate_min_pct, body.rate_max_pct, body.max_amount_usd])) return setError('Use numbers for the rates, terms and amount.')
    if (!f.types.length) return setError('Choose at least one vehicle type.')
    save(body, p ? 'Loan product saved' : 'Loan product added')
  }
  return (
    <Drawer title={p ? 'Edit loan product' : 'Add a loan product'} onClose={props.onClose}>
      <form className="gp-form plain" onSubmit={submit} noValidate>
        <label className="gp-field">
          <span>Name</span>
          <input value={f.name} maxLength={120} onChange={set('name')} />
        </label>
        <div className="gp-two">
          <label className="gp-field">
            <span>Lowest rate, % a year</span>
            <input type="number" step={0.1} min={0} max={100} value={f.min} onChange={set('min')} />
          </label>
          <label className="gp-field">
            <span>Highest rate, % a year</span>
            <input type="number" step={0.1} min={0} max={100} value={f.max} onChange={set('max')} />
          </label>
        </div>
        <label className="gp-field">
          <span>Terms in months</span>
          <input value={f.terms} onChange={set('terms')} />
          <small>Separate with commas, for example 12, 24, 36</small>
        </label>
        <label className="gp-field">
          <span>Maximum amount, USD</span>
          <input type="number" min={1} value={f.amount} onChange={set('amount')} />
        </label>
        <div className="gp-two">
          <label className="gp-field">
            <span>Driver pays first, % of the price</span>
            <input type="number" min={0} max={90} value={f.down} onChange={set('down')} />
          </label>
          <label className="gp-field">
            <span>Days until you answer</span>
            <input type="number" min={1} max={60} value={f.answer} onChange={set('answer')} />
          </label>
        </div>
        <fieldset className="ax-types">
          <legend>For these vehicles</legend>
          {(Object.keys(VEHICLE_LABEL) as VehicleType[]).map((v) => (
            <label key={v} className="ax-check">
              <input type="checkbox" checked={f.types.includes(v)} onChange={(e) => setF({ ...f, types: e.target.checked ? [...f.types, v] : f.types.filter((x) => x !== v) })} /> {VEHICLE_LABEL[v]}
            </label>
          ))}
        </fieldset>
        <div className="gp-two">
          <label className="gp-field">
            <span>Minimum rating</span>
            <input type="number" min={0} max={5} step={0.1} value={f.rating} onChange={set('rating')} />
          </label>
          <label className="gp-field">
            <span>Highest repayment, % of earnings</span>
            <input type="number" min={1} max={100} value={f.share} onChange={set('share')} />
          </label>
        </div>
        <div className="gp-two">
          <label className="gp-field">
            <span>Minimum months on Grab</span>
            <input type="number" min={0} value={f.months} onChange={set('months')} />
          </label>
          <label className="gp-field">
            <span>Minimum monthly earnings, USD</span>
            <input type="number" min={0} value={f.earn} onChange={set('earn')} />
          </label>
        </div>
        <label className="gp-field">
          <span>Documents needed (optional)</span>
          <input value={f.docs} onChange={set('docs')} />
          <small>Separate with commas</small>
        </label>
        <label className="ax-check">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active: drivers can apply
        </label>
        <ErrorLine>{error}</ErrorLine>
        <button className="gp-btn" disabled={busy}>
          {p ? 'Save changes' : 'Add loan product'}
        </button>
      </form>
    </Drawer>
  )
}

function EvModelForm({ m, ...props }: { m: EvModel | null } & FormProps) {
  const { busy, error, setError, save } = useSave('/v1/ev-models', m?.id, props)
  const [f, setF] = useState({
    name: m?.model_name ?? '',
    type: m?.vehicle_type ?? ('tuktuk' as VehicleType),
    price: String(m?.price_usd ?? ''),
    warranty: String(m?.battery_warranty_months ?? ''),
    rent: String(m?.rent_per_day_usd ?? ''),
    rtb: String(m?.rtb_per_day_usd ?? ''),
    rtbMonths: String(m?.rtb_months ?? ''),
    trial: String(m?.trial_days ?? 0),
    deposit: String(m?.deposit_usd ?? 0),
    range: String(m?.range_km ?? ''),
    battery: String(m?.battery_kwh ?? ''),
    stock: String(m?.stock ?? 0),
    active: m?.is_active ?? true,
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.name.trim() || !f.price.trim()) return setError('Fill in the model name and price.')
    const orNull = (s: string) => (s.trim() ? Number(s) : null)
    const body = {
      model_name: f.name.trim(),
      vehicle_type: f.type,
      price_usd: Number(f.price),
      battery_warranty_months: orNull(f.warranty),
      rent_per_day_usd: orNull(f.rent),
      rtb_per_day_usd: orNull(f.rtb),
      rtb_months: orNull(f.rtbMonths),
      trial_days: Number(f.trial),
      deposit_usd: Number(f.deposit),
      range_km: orNull(f.range),
      battery_kwh: orNull(f.battery),
      stock: Number(f.stock),
      is_active: f.active,
    }
    if (bad([body.price_usd, body.stock, body.battery_warranty_months, body.rent_per_day_usd])) return setError('Use numbers for the price, rent, stock and warranty.')
    if ((body.rtb_per_day_usd === null) !== (body.rtb_months === null)) return setError('Rent to buy needs both a daily price and a number of months.')
    save(body, m ? 'EV model saved' : 'EV model added')
  }
  return (
    <Drawer title={m ? 'Edit EV model' : 'Add an EV model'} onClose={props.onClose}>
      <form className="gp-form plain" onSubmit={submit} noValidate>
        <label className="gp-field">
          <span>Model name</span>
          <input value={f.name} maxLength={120} onChange={set('name')} />
        </label>
        <label className="gp-field">
          <span>Vehicle type</span>
          <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as VehicleType })}>
            {Object.entries(VEHICLE_LABEL).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="gp-two">
          <label className="gp-field">
            <span>Price, USD</span>
            <input type="number" min={1} value={f.price} onChange={set('price')} />
          </label>
          <label className="gp-field">
            <span>Stock</span>
            <input type="number" min={0} value={f.stock} onChange={set('stock')} />
          </label>
        </div>
        <label className="gp-field">
          <span>Rent a day, USD (optional)</span>
          <input type="number" min={0} step={0.01} value={f.rent} onChange={set('rent')} />
          <small>Leave empty if it is not for rent</small>
        </label>
        <div className="gp-two">
          <label className="gp-field">
            <span>Rent to buy a day, USD (optional)</span>
            <input type="number" min={0} step={0.01} value={f.rtb} onChange={set('rtb')} />
          </label>
          <label className="gp-field">
            <span>Months until the driver owns it</span>
            <input type="number" min={1} value={f.rtbMonths} onChange={set('rtbMonths')} />
          </label>
        </div>
        <div className="gp-two">
          <label className="gp-field">
            <span>Free trial, days</span>
            <input type="number" min={0} value={f.trial} onChange={set('trial')} />
          </label>
          <label className="gp-field">
            <span>Deposit, USD</span>
            <input type="number" min={0} value={f.deposit} onChange={set('deposit')} />
          </label>
        </div>
        <div className="gp-two">
          <label className="gp-field">
            <span>Range in km (optional)</span>
            <input type="number" min={1} value={f.range} onChange={set('range')} />
          </label>
          <label className="gp-field">
            <span>Battery in kWh (optional)</span>
            <input type="number" min={0} step={0.1} value={f.battery} onChange={set('battery')} />
          </label>
        </div>
        <label className="gp-field">
          <span>Battery warranty in months (optional)</span>
          <input type="number" min={0} value={f.warranty} onChange={set('warranty')} />
        </label>
        <label className="ax-check">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active: drivers can choose it
        </label>
        <ErrorLine>{error}</ErrorLine>
        <button className="gp-btn" disabled={busy}>
          {m ? 'Save changes' : 'Add EV model'}
        </button>
      </form>
    </Drawer>
  )
}
