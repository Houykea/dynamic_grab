/** Loan products (made by banks) and EV models (made by EV makers). A bank sees its own loans and the EVs; an EV maker sees its own EVs and the loans. */
import { Fragment, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { usePortal } from '../store'
import { usd, usd2 } from '../data'
import { VEHICLE_LABEL, sendFile, server } from '../api'
import type { EvModel, List, LoanProduct } from '../api'
import { useApi, useSend } from '../useApi'
import { Badge, Empty, Icon, PageHead, Panel } from '../ui'
import { ErrorLine, Facts, NeedsApi } from './ApiUi'
import type { FactRow } from './ApiUi'
import { FormDrawer } from './FormParts'
import { EvFields, LoanFields } from './OfferFields'
import { FileList, FilesField } from './FileParts'
import { onServer, useOfferFiles } from './files'
import type { DraftFile, FileInfo } from './files'
import { evForm, loanForm, readEv, readLoan } from './offerForm'
import { OffersSkeleton } from './Skeleton'
import { offersChanged } from '../steps'

type Figure = { label: string; value: ReactNode; note?: string; quiet?: boolean; warn?: boolean }
type Rules = { title: string; rows: FactRow[] }

/** One offer: the numbers to compare on top, the rules under them. The same places on every card, so offers line up. */
function OfferCard(p: { name: string; sub: string; active: boolean; figures: Figure[]; rules: Rules[]; files?: DraftFile[]; onEdit?: () => void }) {
  return (
    <article className="of-card" aria-label={p.name}>
      <header className="of-head">
        <div>
          <h2>{p.name}</h2>
          <p>{p.sub}</p>
        </div>
        <Badge tone={p.active ? 'green' : 'grey'}>{p.active ? 'Active' : 'Not active'}</Badge>
        {p.onEdit && (
          <button className="gp-btn small outline" onClick={p.onEdit} aria-label={'Edit ' + p.name}>
            Edit
          </button>
        )}
      </header>
      <dl className="of-figures">
        {p.figures.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd className={f.warn ? 'warn' : f.quiet ? 'quiet' : undefined}>
              {f.value}
              {f.note && <small>{f.note}</small>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="of-rules">
        {p.rules.map((r) => (
          <section key={r.title}>
            <h3>{r.title}</h3>
            <Facts rows={r.rows} />
          </section>
        ))}
      </div>
      {!!p.files?.length && (
        <section className="of-files">
          <h3>Files</h3>
          <FileList files={p.files} />
        </section>
      )}
    </article>
  )
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function LoanCard({ p, files, onEdit }: { p: LoanProduct; files?: DraftFile[]; onEdit?: () => void }) {
  const vehicles = sentence(p.vehicle_types.map((v) => VEHICLE_LABEL[v].toLowerCase()).join(', '))
  const apply: FactRow[] = [
    ['Time on Grab', p.min_months_on_grab ? count(p.min_months_on_grab, 'month') + ' or more' : 'Any'],
    ['Rating', p.min_rating ? p.min_rating + ' or more' : 'Any'],
    ['Earnings', p.min_monthly_earnings_usd ? usd(p.min_monthly_earnings_usd) + ' a month or more' : 'Any'],
  ]
  if (p.documents_needed.length) apply.push(['Papers', sentence(p.documents_needed.map((x) => x.replaceAll('_', ' ').replace(/\bid\b/, 'ID')).join(', '))])
  return (
    <OfferCard
      name={p.name}
      // A bank sees only its own loans here, so its name would repeat on every card
      sub={onEdit ? vehicles : `${p.bank_name} · ${vehicles}`}
      active={p.is_active}
      files={files}
      onEdit={onEdit}
      figures={[
        { label: 'Interest a year', value: p.rate_min_pct === p.rate_max_pct ? `${p.rate_min_pct}%` : `${p.rate_min_pct} to ${p.rate_max_pct}%` },
        { label: 'Biggest loan', value: usd(p.max_amount_usd) },
        { label: 'Time to pay back', value: p.term_months.length === 1 ? count(p.term_months[0], 'month') : p.term_months.join(', ') + ' months' },
        { label: 'Answer within', value: count(p.answer_days, 'day') },
      ]}
      rules={[
        { title: 'Who can apply', rows: apply },
        {
          title: 'What the driver pays',
          rows: [
            ['First payment', p.down_payment_pct ? `${p.down_payment_pct}% of the price` : 'None'],
            ['Most to repay', `${p.max_share_pct}% of earnings`],
          ],
        },
      ]}
    />
  )
}

export function EvCard({ m, files, onEdit }: { m: EvModel; files?: DraftFile[]; onEdit?: () => void }) {
  const type = VEHICLE_LABEL[m.vehicle_type]
  const toOwn = m.rtb_per_day_usd != null && m.rtb_months != null
  return (
    <OfferCard
      name={m.model_name}
      sub={onEdit ? type : `${m.maker_name} · ${type}`}
      active={m.is_active}
      files={files}
      onEdit={onEdit}
      figures={[
        { label: 'Price', value: usd(m.price_usd) },
        m.rent_per_day_usd == null ? { label: 'Rent a day', value: 'Not for rent', quiet: true } : { label: 'Rent a day', value: usd2(m.rent_per_day_usd) },
        toOwn
          ? { label: 'Rent to buy a day', value: usd2(m.rtb_per_day_usd!), note: `Driver owns it after ${count(m.rtb_months!, 'month')}` }
          : { label: 'Rent to buy a day', value: 'Not offered', quiet: true },
        { label: 'Stock', value: m.stock ? count(m.stock, 'EV') : 'None left', warn: !m.stock },
      ]}
      rules={[
        {
          title: 'Battery',
          rows: [
            ['Range', m.range_km == null ? '–' : m.range_km + ' km'],
            ['Size', m.battery_kwh == null ? '–' : m.battery_kwh + ' kWh'],
            ['Warranty', m.battery_warranty_months == null ? '–' : count(m.battery_warranty_months, 'month')],
          ],
        },
        {
          title: 'When renting',
          rows: [
            ['Free trial', m.trial_days ? count(m.trial_days, 'day') : 'None'],
            ['Deposit', m.deposit_usd ? usd(m.deposit_usd) : 'None'],
          ],
        },
      ]}
    />
  )
}

/** The frame both catalog pages share. The API sends your own rows, or what the other side offers. */
function CatalogPage<T extends { id: string }>(p: {
  path: string
  title: string
  sub: string
  canEdit: boolean
  add: string
  empty: string
  card: (row: T, files: DraftFile[] | undefined, onEdit?: () => void) => ReactNode
  form: (row: T | null, props: FormProps) => ReactNode
}) {
  const list = useApi<List<T>>(p.path)
  const { files, error: noFiles, reload } = useOfferFiles()
  const { loading } = usePortal().api
  const [edit, setEdit] = useState<T | 'new' | null>(null)
  const rows = list.data?.data ?? []
  return (
    <>
      <PageHead
        title={p.title}
        sub={p.sub}
        actions={
          p.canEdit &&
          (list.data || list.loading || loading) && (
            <button className="gp-btn" disabled={!list.data || !files} onClick={() => setEdit('new')}>
              <Icon name="plus" size={17} /> {p.add}
            </button>
          )
        }
      />
      <NeedsApi skeleton={<OffersSkeleton />}>
        <ErrorLine>{list.error ?? noFiles}</ErrorLine>
        {list.data && files ? (
          rows.length ? (
            <div className="of-list">
              {rows.map((row) => (
                <Fragment key={row.id}>{p.card(row, files[row.id], p.canEdit ? () => setEdit(row) : undefined)}</Fragment>
              ))}
            </div>
          ) : (
            <Panel>
              <Empty title="Nothing here yet">{p.empty}</Empty>
            </Panel>
          )
        ) : (
          !list.error && <OffersSkeleton />
        )}
      </NeedsApi>
      {edit &&
        p.form(edit === 'new' ? null : edit, {
          files: (edit !== 'new' && files?.[edit.id]) || [],
          onClose: () => setEdit(null),
          onSaved: () => {
            list.reload()
            reload()
          },
        })}
    </>
  )
}

export function LoanProducts() {
  const bank = usePortal().me!.type === 'bank'
  return (
    <CatalogPage<LoanProduct>
      path="/v1/loan-products"
      title="Loan offers"
      sub={bank ? 'The loans drivers can ask for.' : 'Loans that help drivers buy your EVs.'}
      canEdit={bank}
      add="Add loan offer"
      empty="Drivers can apply after you add a loan offer."
      card={(p, files, onEdit) => <LoanCard p={p} files={files} onEdit={onEdit} />}
      form={(row, props) => <LoanProductForm p={row} {...props} />}
    />
  )
}

export function EvModels() {
  const maker = usePortal().me!.type === 'oem'
  return (
    <CatalogPage<EvModel>
      path="/v1/ev-models"
      title="EV models"
      sub={maker ? 'The EVs drivers can choose.' : 'The EVs drivers can buy with your loans.'}
      canEdit={maker}
      add="Add EV model"
      empty="Drivers can choose your EVs once you add a model."
      card={(m, files, onEdit) => <EvCard m={m} files={files} onEdit={onEdit} />}
      form={(row, props) => <EvModelForm m={row} {...props} />}
    />
  )
}

/* ---------------- forms: the fields of LoanProductInput and EvModelInput ---------------- */
/** `files`: what the offer has on the server when the form opens. */
type FormProps = { files: DraftFile[]; onClose: () => void; onSaved: () => void }
/** Saves with POST (new) or PATCH (existing), then the files, then closes. */
function useSave(path: string, first: string | undefined, { files: before, onClose, onSaved }: FormProps) {
  const { api, toast } = usePortal()
  const { busy, error, setError, send } = useSend()
  // When a file fails, the offer is already saved: the next try must not add it again, or send the other files twice
  const [id, setId] = useState(first)
  const [stored, setStored] = useState(before)
  const [files, setFiles] = useState(before)

  const saveFiles = async (offerId: string) => {
    for (const f of stored.filter((x) => !files.some((y) => y.id === x.id))) {
      await server('/offer/files/remove', { id: f.id })
      setStored((old) => old.filter((x) => x.id !== f.id))
    }
    for (const f of files) {
      if (!f.blob) continue
      const saved = onServer(
        await sendFile<FileInfo>(offerId, f.name, f.blob).catch((e: Error) => {
          throw new Error(`The offer is saved, but ${f.name} is not. ${e.message}`)
        }),
      )
      setStored((old) => [...old, saved])
      setFiles((old) => old.map((x) => (x.id === f.id ? saved : x)))
    }
  }
  const save = async (body: object, said: string) => {
    const done = await send(async () => {
      const offer = await api.call<{ id: string }>(id ? 'PATCH' : 'POST', path + (id ? '/' + id : ''), body)
      setId(offer.id)
      await saveFiles(offer.id)
    })
    onSaved()
    offersChanged()
    if (!done) return
    toast(said)
    onClose()
  }
  return { busy, error, setError, save, files, setFiles }
}

function LoanProductForm({ p, ...props }: { p: LoanProduct | null } & FormProps) {
  const { busy, error, setError, save, files, setFiles } = useSave('/v1/loan-products', p?.id, props)
  const [f, setF] = useState(() => loanForm(p))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const read = readLoan(f)
    if (!read.body) return setError(read.error)
    save(read.body, p ? 'Loan offer saved' : 'Loan offer added')
  }
  return (
    <FormDrawer title={p ? 'Edit loan offer' : 'Add a loan offer'} save={p ? 'Save changes' : 'Add loan offer'} busy={busy} error={error} onSubmit={submit} onClose={props.onClose}>
      <LoanFields f={f} setF={setF}>
        <FilesField files={files} setFiles={setFiles} />
      </LoanFields>
    </FormDrawer>
  )
}

function EvModelForm({ m, ...props }: { m: EvModel | null } & FormProps) {
  const { busy, error, setError, save, files, setFiles } = useSave('/v1/ev-models', m?.id, props)
  const [f, setF] = useState(() => evForm(m))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const read = readEv(f)
    if (!read.body) return setError(read.error)
    save(read.body, m ? 'EV model saved' : 'EV model added')
  }
  return (
    <FormDrawer title={m ? 'Edit EV model' : 'Add an EV model'} save={m ? 'Save changes' : 'Add EV model'} busy={busy} error={error} onSubmit={submit} onClose={props.onClose}>
      <EvFields f={f} setF={setF}>
        <FilesField files={files} setFiles={setFiles} />
      </EvFields>
    </FormDrawer>
  )
}
