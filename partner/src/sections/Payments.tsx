/** What a driver paid after the handover. The bank (loan) or EV maker (rent) enters each payment it received. */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../store'
import { day, usd2 } from '../data'
import type { Repayment } from '../api'
import { useSend } from '../useApi'
import { Badge, Icon } from '../ui'
import { ErrorLine, Facts } from './ApiUi'

export const Paying = ({ r }: { r: Repayment }) =>
  r.left !== null && r.left <= 0 ? <Badge tone="green">Paid off</Badge> : r.behind > 0 ? <Badge tone="amber">{usd2(r.behind)} late</Badge> : <Badge tone="green">Up to date</Badge>

export function Payments({ id, r, canEnter }: { id: string; r: Repayment; canEnter: boolean }) {
  const { api, toast } = usePortal()
  const { busy, error, setError, send } = useSend()
  const [all, setAll] = useState(false)
  const [asked, setAsked] = useState<number | null>(null) // the payment that is about to be removed
  const remove = async (paymentId: number) => {
    if (await send(() => api.payment('/remove', { id, paymentId }))) toast('Payment removed')
    setAsked(null)
  }
  return (
    <>
      <div className="pay-head">
        <h3 className="gp-dh">Payments</h3>
        <Paying r={r} />
      </div>
      <Facts
        rows={[
          ['Daily payment', usd2(r.daily)],
          ['Paid', usd2(r.paid) + (r.total === null ? '' : ' of ' + usd2(r.total))],
          ...(r.left === null ? [] : ([['Still to pay', usd2(r.left)]] as [string, string][])),
        ]}
      />
      {canEnter && r.left !== 0 && <PaymentForm key={r.payments.length} id={id} r={r} busy={busy} setError={setError} send={send} />}
      <ErrorLine>{error}</ErrorLine>
      {r.payments.length > 0 && (
        <ul className="pay-list">
          {(all ? r.payments : r.payments.slice(0, 5)).map((p) => (
            <li key={p.id}>
              <span>
                <b>{usd2(p.amount)}</b>
                <small>
                  {day(p.date)}
                  {p.reference && `, ${p.reference}`}
                </small>
              </span>
              {canEnter &&
                (asked === p.id ? (
                  <span className="pay-ask">
                    <button type="button" className="gp-btn small outline" onClick={() => setAsked(null)}>
                      Keep
                    </button>
                    <button type="button" className="gp-btn small" disabled={busy} onClick={() => remove(p.id)}>
                      Remove
                    </button>
                  </span>
                ) : (
                  <button type="button" className="gp-iconbtn" aria-label={`Remove the payment of ${usd2(p.amount)}`} onClick={() => setAsked(p.id)}>
                    <Icon name="close" size={16} />
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
      {r.payments.length > 5 && (
        <button type="button" className="gp-btn small outline" onClick={() => setAll(!all)}>
          {all ? 'Show less' : `Show all ${r.payments.length}`}
        </button>
      )}
    </>
  )
}

type FormProps = { id: string; r: Repayment; busy: boolean; setError: (s: string) => void; send: (work: () => Promise<unknown>) => Promise<boolean> }
function PaymentForm({ id, r, busy, setError, send }: FormProps) {
  const { api, toast } = usePortal()
  const due = Math.min(r.behind || r.daily, r.left ?? Infinity)
  const [amount, setAmount] = useState(due.toFixed(2))
  const [date, setDate] = useState(r.today)
  const [reference, setReference] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!(Number(amount) > 0)) return setError('Enter the amount in USD.')
    if (await send(() => api.payment('', { id, amount: Number(amount), date, reference }))) toast(`${usd2(Number(amount))} added`)
  }
  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>Add a payment</h3>
      <div className="gp-two">
        <label className="gp-field">
          <span>Amount, USD</span>
          <input type="number" min={0.01} step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="gp-field">
          <span>Date</span>
          <input type="date" min={r.from} max={r.today} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      <label className="gp-field">
        <span>Receipt number (optional)</span>
        <input value={reference} maxLength={80} onChange={(e) => setReference(e.target.value)} />
      </label>
      <div className="px-actions">
        <button className="gp-btn" disabled={busy}>
          Add payment
        </button>
      </div>
    </form>
  )
}
