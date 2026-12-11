import { useState } from 'react'
import type { ChargeStation, Operator } from './partner/network'
import { CHARGE_STATIONS, OPERATORS, operatorOf } from './partner/network'
import type { PriceError } from './partner/rules'
import { activeRule, discountPct, portalStations, tariffId, toOcpiTariff, validatePrice } from './partner/rules'
import { cpoEnd, cpoSave, ocpiDelete, ocpiPut, resetUcNet, useUcNet } from './partner/ucnet'
import { rate } from './chargeData'
import './op.css'

/**
 * Operator side of the demo (not seen by drivers). Two systems, as in real life:
 *  - UnifyCharge CPO Portal: operators of DIRECT stations (chargers on OCPP to UnifyCharge)
 *    set their own Grab price per station.
 *  - A roaming network's own back office (here "VoltNet"): its chargers run on its own software;
 *    it sends its Grab price to UnifyCharge as an OCPI Tariff. UnifyCharge shows those read-only.
 * Saves land in the shared UnifyCharge store, so the driver map updates at once (also in another tab).
 */
export type PortalTab = 'cpo' | 'roamops'

const ERR: Record<PriceError, string> = {
  required: 'Enter a Grab price.',
  'not-positive': 'Must be above ៛0.',
  'not-lower': 'Must be below the normal price.',
}
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000)
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`
}

export default function OperatorPortal({ tab, onTab, onBack }: { tab: PortalTab; onTab: (t: PortalTab) => void; onBack: () => void }) {
  return (
    <div className="op">
      <header className="op-top">
        <button className="op-back" onClick={onBack}>
          ← Driver app
        </button>
        <nav className="op-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'cpo'} onClick={() => onTab('cpo')}>
            UnifyCharge CPO Portal <small>direct stations · OCPP</small>
          </button>
          <button role="tab" aria-selected={tab === 'roamops'} onClick={() => onTab('roamops')}>
            VoltNet back office <small>roaming network · OCPI</small>
          </button>
        </nav>
        <span className="op-view">Operator view · not seen by drivers</span>
      </header>
      <main className="op-main">{tab === 'cpo' ? <CpoPortal /> : <RoamOps />}</main>
      <footer className="op-foot">
        Sample data. Prices are KHR per kWh. Grab price applies only to accounts linked from Grab (tag GRAB_EV).
        <button className="op-reset" onClick={resetUcNet}>
          Reset demo prices
        </button>
      </footer>
    </div>
  )
}

/* ---------------- UnifyCharge CPO Portal (direct stations) ---------------- */
function CpoPortal() {
  const { rules } = useUcNet()
  const direct = OPERATORS.filter((o) => o.network === 'direct')
  const [opId, setOpId] = useState(direct[0].id)
  const mine = portalStations(opId, CHARGE_STATIONS)
  const roaming = CHARGE_STATIONS.filter((s) => s.network === 'roaming')
  return (
    <>
      <div className="op-head">
        <div>
          <h1>Grab partner prices</h1>
          <p>Set the price Grab EV drivers pay at each of your stations. Every save is a new version; sessions already running keep their price.</p>
        </div>
        <label className="op-field">
          <span>Signed in as</span>
          <select value={opId} onChange={(e) => setOpId(e.target.value)}>
            {direct.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="op-grid">
        {mine.map((s) => (
          <PriceCard key={opId + s.id} s={s} onSave={(p) => cpoSave(s.id, p)} onOff={() => cpoEnd(s.id)} saveLabel="Save" />
        ))}
      </div>

      <h2 className="op-h2">Roaming stations on UnifyCharge</h2>
      <p className="op-sub">Run on partner networks' own software, linked by OCPI. Their operator sets the Grab price in their own system; shown here read-only.</p>
      <div className="op-table">
        {roaming.map((s) => {
          const r = activeRule(rules, s.id)
          return (
            <div key={s.id} className="op-row">
              <span className="op-badge blue">ROAMING</span>
              <b>{s.name}</b>
              <span className="op-mut">{operatorOf(s).name}</span>
              <span>{r ? `${rate(r.price)} (−${discountPct(r.price, s.normalPrice)}%) · v${r.version} via OCPI` : 'Not a Grab partner'}</span>
            </div>
          )
        })}
      </div>
    </>
  )
}

/* ---------------- Roaming network back office (VoltNet) ---------------- */
function RoamOps() {
  const { ocpi } = useUcNet()
  const net: Operator = OPERATORS.find((o) => o.network === 'roaming')!
  const mine = CHARGE_STATIONS.filter((s) => s.operatorId === net.id)
  return (
    <>
      <div className="op-head">
        <div>
          <h1>{net.name} · Grab partner prices</h1>
          <p>
            Your chargers run on your own platform. To appear on UnifyCharge with a ROAMING badge you share locations and tariffs over OCPI. A Grab price is sent as a
            tariff for accounts tagged GRAB_EV.
          </p>
        </div>
        <span className="op-badge blue big">OCPI 2.2.1 · party KH*{net.partyId}</span>
      </div>
      <div className="op-grid">
        {mine.map((s) => (
          <PriceCard
            key={s.id}
            s={s}
            saveLabel="Send to UnifyCharge (OCPI)"
            onSave={(p) => ocpiPut(toOcpiTariff(s.id, net.partyId, p, Date.now()))}
            onOff={() => ocpiDelete(net.partyId, tariffId(s.id))}
          />
        ))}
      </div>
      <h2 className="op-h2">Sent to UnifyCharge</h2>
      {ocpi.length === 0 ? (
        <p className="op-sub">Nothing sent yet. Save a price above to send a tariff.</p>
      ) : (
        <div className="op-log">
          {ocpi.map((m) => (
            <details key={m.at + m.path} open={m === ocpi[0]}>
              <summary>
                <span className={'op-method ' + m.method.toLowerCase()}>{m.method}</span> {m.path} <span className="op-mut">· {ago(m.at)} · 200 OK</span>
              </summary>
              {m.body && <pre>{JSON.stringify(m.body, null, 2)}</pre>}
            </details>
          ))}
        </div>
      )}
    </>
  )
}

/* ---------------- one station: partner switch + Grab price ---------------- */
function PriceCard({ s, onSave, onOff, saveLabel }: { s: ChargeStation; onSave: (p: number) => void; onOff: () => void; saveLabel: string }) {
  const { rules } = useUcNet()
  const rule = activeRule(rules, s.id)
  const [on, setOn] = useState(rule !== null)
  const [text, setText] = useState(rule ? String(rule.price) : '')
  const [touched, setTouched] = useState(false)
  const price = text.trim() === '' ? null : Number(text)
  const check = validatePrice(price, s.normalPrice)
  const changed = !rule || price !== rule.price
  const history = (rules[s.id] ?? []).length

  const toggle = () => {
    if (on && rule) onOff()
    setOn(!on)
    setTouched(false)
  }
  return (
    <section className={'op-card' + (on ? '' : ' off')}>
      <header>
        <div>
          <h3>{s.name}</h3>
          <span className="op-mut">
            {s.area} · {s.connectors.map((c) => c.label).join(', ')}
          </span>
        </div>
        <label className="op-switch">
          <input type="checkbox" checked={on} onChange={toggle} />
          <span>{on ? 'Grab partner' : 'Not a partner'}</span>
        </label>
      </header>
      <div className="op-prices">
        <span>
          <small>Normal price</small>
          <b>{rate(s.normalPrice)}</b>
        </span>
        {on ? (
          <label className="op-field">
            <small>Grab price</small>
            <span className="op-input">
              ៛
              <input
                inputMode="decimal"
                value={text}
                aria-invalid={touched && !check.ok}
                onChange={(e) => {
                  setText(e.target.value.replace(/[^0-9.]/g, ''))
                  setTouched(true)
                }}
              />
              {check.ok && <em>−{discountPct(price!, s.normalPrice)}%</em>}
            </span>
          </label>
        ) : (
          <span className="op-mut">Drivers pay the normal price here.</span>
        )}
      </div>
      {on && touched && !check.ok && <p className="op-err">{ERR[check.error]}</p>}
      {on && (
        <div className="op-actions">
          <button
            className="op-btn"
            disabled={!check.ok || !changed}
            onClick={() => {
              onSave(price!)
              setTouched(false)
            }}
          >
            {saveLabel}
          </button>
          <span className="op-mut">
            {rule ? `Live: ${rate(rule.price)} · v${rule.version} · ${ago(rule.validFrom)}${history > 1 ? ` · ${history} versions` : ''}` : 'Not live yet'}
          </span>
        </div>
      )}
    </section>
  )
}
