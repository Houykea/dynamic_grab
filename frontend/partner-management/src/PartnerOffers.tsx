/** Grab staff: offers that arrived from partners through the API. Staff preview one as a driver sees it, then roll it out. */
import { useState } from 'react'
import type { ReactNode } from 'react'
import { usePortal } from '../../partner-web-portal/src/store'
import { day, usd, usd2 } from '../../partner-web-portal/src/data'
import { VEHICLE_LABEL } from '../../partner-web-portal/src/api'
import type { EvModel, LoanProduct } from '../../partner-web-portal/src/api'
import { linkTo } from '../../partner-web-portal/src/router'
import { Art, Badge, Drawer, Empty, Panel } from '../../partner-web-portal/src/ui'
import { ErrorLine, Facts, NeedsApi } from '../../partner-web-portal/src/sections/ApiUi'
import { papersOf } from '../../partner-web-portal/src/papers'
import { FileList } from '../../partner-web-portal/src/sections/FileParts'
import { useOfferFiles } from '../../partner-web-portal/src/sections/files'
import { TableSkeleton } from '../../partner-web-portal/src/sections/Skeleton'
import { lineOf, monthly, months, rateOf, stateOf, useRollouts } from './offers'
import type { OfferState, PartnerOffer } from './offers'

const STATE: Record<OfferState, { label: string; tone: 'green' | 'amber' | 'grey' | 'blue' }> = {
  check: { label: 'To check', tone: 'amber' },
  rolled: { label: 'Rolled out', tone: 'green' },
  testing: { label: 'Partner is testing', tone: 'blue' },
  off: { label: 'Switched off by partner', tone: 'grey' },
  stock: { label: 'No stock', tone: 'grey' },
}
const WHY_NOT: Partial<Record<OfferState, string>> = {
  testing: 'This partner is not live yet. Let them start first, then roll out the offer.',
  off: 'The partner switched this offer off. You can roll it out when they switch it on.',
  stock: 'The EV maker has none left. You can roll it out when there is stock.',
}
const ORDER: OfferState[] = ['check', 'rolled', 'testing', 'stock', 'off']
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'check', label: 'To check' },
  { id: 'rolled', label: 'Rolled out' },
] as const

const nameOf = (o: PartnerOffer) => (o.kind === 'loan' ? o.loan.name : o.ev.model_name)
const makerOf = (o: PartnerOffer) => (o.kind === 'loan' ? o.loan.bank_name : o.ev.maker_name)
type Props = { offers: PartnerOffer[]; loading: boolean; error: string; rollouts: ReturnType<typeof useRollouts> }

export function PartnerOffers({ offers, loading, error, rollouts }: Props) {
  const { toast } = usePortal()
  const { rolled, set } = rollouts
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const all = offers.map((o) => ({ o, state: stateOf(o, rolled) })).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || nameOf(a.o).localeCompare(nameOf(b.o)))
  const rows = all.filter((r) => filter === 'all' || r.state === filter)
  const open = all.find((r) => r.o.id === openId)
  const roll = (o: PartnerOffer, on: boolean) => {
    set(o.id, on)
    toast(on ? `${nameOf(o)} is marked as rolled out` : `${nameOf(o)} is back in "To check"`)
    setOpenId(null)
  }

  return (
    <NeedsApi skeleton={<TableSkeleton cols={6} />}>
      <p className="gp-note pk-note">
        For now, roll out is only a mark kept in this browser. Drivers already see every active offer from a live partner.
      </p>
      <ErrorLine>{error}</ErrorLine>
      {loading ? (
        <TableSkeleton cols={6} />
      ) : (
        <>
          <div className="gp-chips" role="group" aria-label="Filter offers">
            {FILTERS.map((f) => (
              <button key={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label} <span>{f.id === 'all' ? all.length : all.filter((r) => r.state === f.id).length}</span>
              </button>
            ))}
          </div>
          <Panel flush>
            {rows.length ? (
              <div className="px-scroll">
                <table className="px-table">
                  <thead>
                    <tr>
                      <th scope="col">Offer</th>
                      <th scope="col">Partner</th>
                      <th scope="col">Type</th>
                      <th scope="col">Driver pays</th>
                      <th scope="col">Status</th>
                      <th scope="col">
                        <span className="gp-sr">Preview</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ o, state }) => {
                      const line = lineOf(o)
                      return (
                        <tr key={o.id} onClick={() => setOpenId(o.id)}>
                          <th scope="row">{nameOf(o)}</th>
                          <td>{makerOf(o)}</td>
                          <td>
                            <Badge tone={o.kind === 'loan' ? 'green' : 'blue'}>{o.kind === 'loan' ? 'Loan' : 'EV'}</Badge>
                          </td>
                          <td>
                            {line.main}
                            <small>{line.note}</small>
                          </td>
                          <td>
                            <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
                          </td>
                          <td>
                            <button className={'gp-btn small' + (state === 'check' ? '' : ' outline')} onClick={() => setOpenId(o.id)} aria-label={'Preview ' + nameOf(o)}>
                              Preview
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : all.length ? (
              <Empty title={filter === 'check' ? 'Nothing to check' : 'Nothing rolled out yet'} />
            ) : (
              <Empty title="No offers from partners yet">They appear here when a bank adds a loan or an EV maker adds a model, in the portal or through the API.</Empty>
            )}
          </Panel>
        </>
      )}
      {open && <Preview key={open.o.id} o={open.o} state={open.state} rolledAt={rolled[open.o.id]} evs={offers.flatMap((x) => (x.kind === 'ev' ? [x.ev] : []))} onRoll={(on) => roll(open.o, on)} onClose={() => setOpenId(null)} />}
    </NeedsApi>
  )
}

/* ---------------- preview: the cards of the driver app (screens/ev-offers.tsx and loan-request.tsx there), then the partner's own numbers ---------------- */
function Preview({ o, state, rolledAt, evs, onRoll, onClose }: { o: PartnerOffer; state: OfferState; rolledAt?: string; evs: EvModel[]; onRoll: (on: boolean) => void; onClose: () => void }) {
  const { files, error } = useOfferFiles()
  const own = files?.[o.id]
  return (
    <Drawer
      title={nameOf(o)}
      sub={`From ${makerOf(o)}, changed ${day((o.kind === 'loan' ? o.loan : o.ev).updated_at)}`}
      onClose={onClose}
      footer={
        state === 'rolled' ? (
          <button className="gp-btn outline" onClick={() => onRoll(false)}>
            Undo roll out
          </button>
        ) : state === 'check' ? (
          <button className="gp-btn" onClick={() => onRoll(true)}>
            Roll out to driver app
          </button>
        ) : state === 'testing' ? (
          <a className="gp-btn outline" {...linkTo('/partner/app/partners/' + o.partnerId)}>
            See this partner
          </a>
        ) : undefined
      }
    >
      <p>
        <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
        {state === 'rolled' && rolledAt && <span className="gd-muted">on {day(rolledAt)}</span>}
      </p>
      {WHY_NOT[state] && <p className="gd-muted">{WHY_NOT[state]}</p>}
      <ErrorLine>{error}</ErrorLine>
      {own && (
        <section className="pk-pic">
          <h3>Files</h3>
          <FileList files={own} />
        </section>
      )}
      {o.kind === 'loan' ? <LoanPreview l={o.loan} evs={evs} /> : <EvPreview m={o.ev} />}
    </Drawer>
  )
}

const Phone = ({ children }: { children: ReactNode }) => (
  <figure className="pk-phone">
    <figcaption>In the driver app</figcaption>
    <div>{children}</div>
  </figure>
)
const Mark = ({ name }: { name: string }) => (
  <span className="pk-mark" aria-hidden>
    {name.slice(0, 1).toUpperCase()}
  </span>
)

/** The app speaks to the driver. */
const forDriver = (s: string) => s.replace('their face', 'your face').replace('backs them', 'backs you')

export function LoanPreview({ l, evs, heading = 'What the bank sent' }: { l: LoanProduct; evs: EvModel[]; heading?: string }) {
  const fits = evs.filter((m) => m.is_active && l.vehicle_types.includes(m.vehicle_type))
  const terms = [...l.term_months].sort((a, b) => a - b)
  const [evId, setEvId] = useState('')
  const [term, setTerm] = useState(terms[terms.length - 1])
  const ev = fits.find((m) => m.id === evId) ?? fits[0]
  const papers = papersOf(l.documents_needed)
  // The same sums as packageOf() in the driver app
  const loan = ev ? Math.min(ev.price_usd * (1 - l.down_payment_pct / 100), l.max_amount_usd) : 0
  return (
    <>
      {ev ? (
        <>
          <div className="gp-two">
            <label className="gp-field">
              <span>Try it with this EV</span>
              <select value={ev.id} onChange={(e) => setEvId(e.target.value)}>
                {fits.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.model_name}, {usd(m.price_usd)}
                  </option>
                ))}
              </select>
            </label>
            <label className="gp-field">
              <span>For how long</span>
              <select value={term} onChange={(e) => setTerm(Number(e.target.value))}>
                {terms.map((t) => (
                  <option key={t} value={t}>
                    {months(t)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Phone>
            <div className="pk-card">
              <div className="pk-top">
                <Mark name={l.bank_name} />
                <span>
                  <b>{l.bank_name}</b>
                  <small>
                    {l.name} · {rateOf(l)} a year
                  </small>
                </span>
              </div>
              <p className="pk-price">
                {l.rate_max_pct > l.rate_min_pct && 'from '}
                <b>{usd2(monthly(loan, l.rate_min_pct, term) / 30)}</b> a day
              </p>
              <dl className="pk-stats">
                <div>
                  <dt>Pay first</dt>
                  <dd>{usd(ev.price_usd - loan)}</dd>
                </div>
                <div>
                  <dt>Months</dt>
                  <dd>{term}</dd>
                </div>
              </dl>
            </div>
            <div className="pk-card pk-needs">
              <b>What you need for this loan</b>
              {papers.some((p) => p.photo) && (
                <section>
                  <b>Add photos in the app</b>
                  <ul>
                    {papers.filter((p) => p.photo).map((p) => (
                      <li key={p.id}>{forDriver(p.label)}</li>
                    ))}
                  </ul>
                </section>
              )}
              <section>
                <b>Sent for you</b>
                <ul>
                  <li>Grab earnings report</li>
                  <li>Price paper for the EV</li>
                </ul>
              </section>
              <section>
                <b>Take to {l.bank_name} after it says yes</b>
                <ul>
                  {papers.some((p) => p.original) && <li>The original papers</li>}
                  <li>Money you pay first: {usd(ev.price_usd - loan)}</li>
                </ul>
              </section>
              <span className="pk-cta">Request loan</span>
            </div>
          </Phone>
        </>
      ) : (
        <p className="gd-muted">There is no EV of this type yet, so a driver cannot use this loan.</p>
      )}
      <h3 className="gp-dh">{heading}</h3>
      <div className="pk-facts">
        <Facts
          rows={[
            ['Interest a year', rateOf(l)],
            ['Biggest loan', usd(l.max_amount_usd)],
            ['Driver can choose', terms.join(', ') + ' months'],
            ['Driver pays first', l.down_payment_pct + '%'],
            ['For', l.vehicle_types.map((v) => VEHICLE_LABEL[v]).join(', ')],
            ['Time with Grab', months(l.min_months_on_grab) + ' or more'],
            ['Rating', l.min_rating + ' or more'],
            ['Earns a month', l.min_monthly_earnings_usd ? usd(l.min_monthly_earnings_usd) + ' or more' : 'Any'],
            ['Most of earnings', l.max_share_pct + '%'],
            ['Papers', papers.map((p) => p.label).join('; ') || 'None'],
            ['Answer in', `${l.answer_days} ${l.answer_days === 1 ? 'day' : 'days'}`],
          ]}
        />
      </div>
    </>
  )
}

export function EvPreview({ m, heading = 'What the EV maker sent' }: { m: EvModel; heading?: string }) {
  const plans = [
    ...(m.rent_per_day_usd ? [{ art: 'calendar' as const, title: 'Rent', line: 'Give it back any time', price: m.rent_per_day_usd }] : []),
    ...(m.rtb_per_day_usd && m.rtb_months ? [{ art: 'crown' as const, title: 'Rent to buy', line: `Yours after ${months(m.rtb_months)}`, price: m.rtb_per_day_usd }] : []),
  ]
  return (
    <>
      <Phone>
        {plans.length ? (
          <>
            <div className="pk-card">
              <div className="pk-top">
                <Mark name={m.maker_name} />
                <span>
                  <b>{m.maker_name}</b>
                  <small>{[m.model_name, m.range_km && `${m.range_km} km`].filter(Boolean).join(' · ')}</small>
                </span>
              </div>
              <p className="pk-price">
                <b>{usd2(plans[0].price)}</b> a day
              </p>
              <dl className="pk-stats">
                {plans[0].title === 'Rent' ? (
                  <div>
                    <dt>Free trial</dt>
                    <dd>{m.trial_days ? `${m.trial_days} days` : 'None'}</dd>
                  </div>
                ) : (
                  <div>
                    <dt>Yours after</dt>
                    <dd>{months(m.rtb_months!)}</dd>
                  </div>
                )}
                <div>
                  <dt>Deposit</dt>
                  <dd>{m.deposit_usd ? usd(m.deposit_usd) : 'None'}</dd>
                </div>
              </dl>
            </div>
            {plans.length > 1 && <b>Give it back, or keep it?</b>}
            {plans.length > 1 && plans.map((p) => (
              <div key={p.title} className="pk-card pk-plan">
                <Art name={p.art} size={36} />
                <span>
                  <b>{p.title}</b>
                  <small>{p.line}</small>
                </span>
                <span className="pk-price">
                  <b>{usd2(p.price)}</b>
                  <small>a day</small>
                </span>
              </div>
            ))}
          </>
        ) : (
          <div className="pk-card">
            <b>You cannot rent this EV. Try a bank loan.</b>
          </div>
        )}
      </Phone>
      <h3 className="gp-dh">{heading}</h3>
      <div className="pk-facts">
        <Facts
          rows={[
            ['Type', VEHICLE_LABEL[m.vehicle_type]],
            ['Price', usd(m.price_usd)],
            ['Rent a day', m.rent_per_day_usd ? usd2(m.rent_per_day_usd) : 'Not for rent'],
            ['Rent to buy', m.rtb_per_day_usd && m.rtb_months ? `${usd2(m.rtb_per_day_usd)} a day, ${months(m.rtb_months)}` : 'No'],
            ['Range', m.range_km ? m.range_km + ' km' : null],
            ['Battery', m.battery_kwh ? m.battery_kwh + ' kWh' : null],
            ['Battery warranty', m.battery_warranty_months ? months(m.battery_warranty_months) : null],
            ['In stock', m.stock],
          ]}
        />
      </div>
    </>
  )
}
