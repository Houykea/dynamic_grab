import { usePortal } from '../store'
import { APP_DIRECTORY, DEFAULT_SETTINGS, EV_TYPE_LABEL } from '../data'
import type { EvType, Settings } from '../data'
import { PageHead, Panel } from '../ui'

const TYPES = Object.keys(EV_TYPE_LABEL) as EvType[]

/** Grab's controls for the driver app: who drivers see, the benefits, and who can make an income report. */
export function Controls() {
  const { db, mutate } = usePortal()
  const s = db.settings ?? DEFAULT_SETTINGS
  const set = (change: (x: Settings) => void, msg: string) =>
    mutate((x) => {
      x.settings = { ...DEFAULT_SETTINGS, ...x.settings }
      change(x.settings)
    }, msg)
  const typesOf = (id: string) => s.serves[id] ?? APP_DIRECTORY.find((p) => p.id === id)!.types
  // drivers in the programme who meet the report rules today (trips over 6 months from the last 30 days)
  const fits = db.drivers.filter((d) => d.tenure * 12 >= s.minMonths && d.trips30 * 6 >= s.minTrips && d.rating >= s.minRating).length

  const num = (label: string, key: keyof Settings, unit: string, step = 1) => (
    <label className="gp-field compact">
      <span>{label}</span>
      <span className="gp-num">
        <input
          type="number"
          min={0}
          step={step}
          value={s[key] as number}
          onChange={(e) => {
            const v = Number(e.target.value)
            if (!Number.isNaN(v)) set((x) => ((x[key] as number) = v), '')
          }}
        />
        <small>{unit}</small>
      </span>
    </label>
  )

  return (
    <>
      <PageHead title="Driver app settings" sub="What drivers see in the Grab driver app. Every change reaches drivers' phones within seconds." />

      <Panel title="Partners in the driver app" action={<span className="gp-fine">Hide a partner or change the EV types it serves</span>} flush>
        <div className="gp-tablewrap">
          <table className="gp-table">
            <thead>
              <tr>
                <th>Partner</th>
                <th>Role</th>
                <th>EV types</th>
                <th>In the app</th>
              </tr>
            </thead>
            <tbody>
              {APP_DIRECTORY.map((p) => {
                const on = !s.off.includes(p.id)
                const types = typesOf(p.id)
                return (
                  <tr key={p.id} className={'static' + (on ? '' : ' gp-muted')}>
                    <td>
                      <b>{p.name}</b>
                    </td>
                    <td>{p.role}</td>
                    <td>
                      <div className="gp-chips" role="group" aria-label={`EV types for ${p.name}`}>
                        {TYPES.map((t) => (
                          <button
                            key={t}
                            aria-pressed={types.includes(t)}
                            onClick={() =>
                              set((x) => {
                                const now = types.includes(t) ? types.filter((y) => y !== t) : [...types, t]
                                x.serves = { ...x.serves, [p.id]: TYPES.filter((y) => now.includes(y)) }
                              }, `${p.name}: ${types.includes(t) ? 'no longer shown for' : 'now shown for'} ${EV_TYPE_LABEL[t].toLowerCase()}s`)
                            }
                          >
                            {EV_TYPE_LABEL[t]}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      <button
                        className={'gp-switch' + (on ? ' on' : '')}
                        role="switch"
                        aria-checked={on}
                        aria-label={`Show ${p.name} in the driver app`}
                        onClick={() => set((x) => (x.off = on ? [...x.off, p.id] : x.off.filter((y) => y !== p.id)), `${p.name} ${on ? 'hidden from' : 'shown in'} the driver app`)}
                      >
                        <i />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="gp-cols">
        <Panel title="EV driver benefits">
          <div className="gp-form plain">
            {num('Charging discount', 'discount', '% off')}
            {num('Daily reward: EV trips a day', 'dailyGoal', 'trips')}
            {num('Daily reward amount', 'dailyReward', 'riel', 1000)}
          </div>
          <p className="gp-fine">Drivers see the new charging price and daily reward in the app right away.</p>
        </Panel>
        <Panel title="Who can make an income report">
          <div className="gp-form plain">
            {num('Driving with Grab at least', 'minMonths', 'months')}
            {num('Trips in the last 6 months, at least', 'minTrips', 'trips', 50)}
            {num('Rating at least', 'minRating', '★', 0.1)}
          </div>
          <p className="gp-fine">
            {fits} of {db.drivers.length} drivers in the programme meet these rules today. Drivers below them see what they still need.
          </p>
        </Panel>
      </div>
    </>
  )
}
