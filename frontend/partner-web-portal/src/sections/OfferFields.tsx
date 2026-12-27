/** The fields of a loan offer and of an EV model, shared by the partners' forms and Grab staff's package form. */
import type { ReactNode } from 'react'
import { VEHICLE_LABEL } from '../api'
import type { VehicleType } from '../api'
import { ActiveBox, Field, Group } from './FormParts'
import { MONTHS } from './offerForm'
import type { EvForm, EvPart, LoanForm } from './offerForm'
import { PAPERS } from '../papers'

/** `children`: what a form adds before the Active box. */
export function LoanFields({ f, setF, children }: { f: LoanForm; setF: (f: LoanForm) => void; children?: ReactNode }) {
  const set = (k: keyof LoanForm) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <>
      <Group title="The loan">
        <Field label="Name" value={f.name} maxLength={120} onChange={set('name')} />
        <div className="gp-two">
          <Field label="Lowest interest" unit="% a year" type="number" step={0.1} min={0} max={100} value={f.min} onChange={set('min')} />
          <Field label="Highest interest" unit="% a year" type="number" step={0.1} min={0} max={100} value={f.max} onChange={set('max')} />
        </div>
        <div className="gp-two">
          <Field label="Biggest loan" before="$" type="number" min={1} value={f.amount} onChange={set('amount')} />
          <Field label="Answer within" unit="days" type="number" min={1} max={60} value={f.answer} onChange={set('answer')} />
        </div>
      </Group>
      <Group title="Months to pay back">
        <p className="gp-fine">Tick every choice you allow. The driver picks one of them in the app.</p>
        <fieldset className="cf-types">
          <legend className="gp-sr">Months the driver can choose</legend>
          {MONTHS.map((n) => (
            <label key={n}>
              <input type="checkbox" checked={f.months_on.includes(n)} onChange={(e) => setF({ ...f, months_on: e.target.checked ? [...f.months_on, n] : f.months_on.filter((x) => x !== n) })} /> {n} months
            </label>
          ))}
        </fieldset>
        <Field label="Other months (optional)" hint="Separate with commas: 30, 42" inputMode="numeric" value={f.terms} onChange={set('terms')} />
      </Group>
      <Group title="What the driver pays">
        <div className="gp-two">
          <Field label="First payment" unit="% of price" type="number" min={0} max={90} value={f.down} onChange={set('down')} />
          <Field label="Most to repay" unit="% of earnings" type="number" min={1} max={100} value={f.share} onChange={set('share')} />
        </div>
      </Group>
      <Group title="Who can apply">
        <fieldset className="cf-types">
          <legend>Vehicles</legend>
          {(Object.keys(VEHICLE_LABEL) as VehicleType[]).map((v) => (
            <label key={v}>
              <input type="checkbox" checked={f.types.includes(v)} onChange={(e) => setF({ ...f, types: e.target.checked ? [...f.types, v] : f.types.filter((x) => x !== v) })} /> {VEHICLE_LABEL[v]}
            </label>
          ))}
        </fieldset>
        <div className="gp-two">
          <Field label="Time on Grab, at least" unit="months" type="number" min={0} value={f.months} onChange={set('months')} />
          <Field label="Rating, at least" unit="out of 5" type="number" min={0} max={5} step={0.1} value={f.rating} onChange={set('rating')} />
        </div>
        <Field label="Earnings, at least" before="$" unit="a month" type="number" min={0} value={f.earn} onChange={set('earn')} />
      </Group>
      <Group title="Papers the driver needs">
        <fieldset className="cf-types cf-papers">
          <legend className="gp-sr">Papers</legend>
          {PAPERS.map((p) => (
            <label key={p.id}>
              <input type="checkbox" checked={f.papers.includes(p.id)} onChange={(e) => setF({ ...f, papers: e.target.checked ? [...f.papers, p.id] : f.papers.filter((x) => x !== p.id) })} />
              <span>
                {p.label}
                <small>{[p.photo && 'photo in the app', p.original && 'original at the bank'].filter(Boolean).join(', ')}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <Field label="Other papers (optional)" hint="Separate with commas. The driver brings these to the bank." value={f.docs} onChange={set('docs')} />
      </Group>
      {children}
      <ActiveBox on={f.active} set={(active) => setF({ ...f, active })} text="Drivers can apply for this loan" />
    </>
  )
}

export function RentFields({ f, setF }: { f: EvForm; setF: (f: EvForm) => void }) {
  const set = (k: keyof EvForm) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <Group title="Rent">
      <Field label="Rent (optional)" before="$" unit="a day" hint="The driver can give it back any time" type="number" min={0} step={0.01} value={f.rent} onChange={set('rent')} />
      <div className="gp-two">
        <Field label="Rent to buy (optional)" before="$" unit="a day" type="number" min={0} step={0.01} value={f.rtb} onChange={set('rtb')} />
        <Field label="Driver owns it after" unit="months" type="number" min={1} value={f.rtbMonths} onChange={set('rtbMonths')} />
      </div>
      <div className="gp-two">
        <Field label="Free trial" unit="days" type="number" min={0} value={f.trial} onChange={set('trial')} />
        <Field label="Deposit" before="$" type="number" min={0} value={f.deposit} onChange={set('deposit')} />
      </div>
    </Group>
  )
}

/** `part`: only what that way of getting the EV needs. Without it, everything. */
export function EvFields({ f, setF, part, children }: { f: EvForm; setF: (f: EvForm) => void; part?: EvPart; children?: ReactNode }) {
  const set = (k: keyof EvForm) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <>
      <Group title="The EV">
        <Field label="Model name" value={f.name} maxLength={120} onChange={set('name')} />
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
          <Field label={part === 'rent' ? 'Price of the EV' : 'Price'} hint={part === 'rent' ? 'Drivers can also buy it with a loan' : undefined} before="$" type="number" min={1} value={f.price} onChange={set('price')} />
          <Field label="Stock" unit="EVs" type="number" min={0} value={f.stock} onChange={set('stock')} />
        </div>
      </Group>
      {part !== 'sale' && <RentFields f={f} setF={setF} />}
      <Group title="Battery">
        <div className="gp-two">
          <Field label="Range (optional)" unit="km" type="number" min={1} value={f.range} onChange={set('range')} />
          <Field label="Size (optional)" unit="kWh" type="number" min={0} step={0.1} value={f.battery} onChange={set('battery')} />
        </div>
        <Field label="Warranty (optional)" unit="months" type="number" min={0} value={f.warranty} onChange={set('warranty')} />
      </Group>
      {children}
      <ActiveBox on={f.active} set={(active) => setF({ ...f, active })} text="Drivers can choose this EV" />
    </>
  )
}
