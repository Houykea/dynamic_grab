// The same building blocks as the mobile app: green header, rounded cards,
// pill buttons, line icons for controls and the app's 3D art for pictures.
import battery from '../mobile/assets/icons3d/battery.png'
import bolt from '../mobile/assets/icons3d/bolt.png'
import chart from '../mobile/assets/icons3d/chart.png'
import gift from '../mobile/assets/icons3d/gift.png'
import money from '../mobile/assets/icons3d/money.png'
import phone from '../mobile/assets/icons3d/phone.png'
import pin from '../mobile/assets/icons3d/pin.png'
import tuktuk from '../mobile/assets/icons3d/tuktuk.png'
import wrench from '../mobile/assets/icons3d/wrench.png'

const ASSETS = { battery, bolt, chart, gift, money, phone, pin, tuktuk, wrench }

export function Asset({ name, size = 48 }) {
  return <img className="asset" src={ASSETS[name]} width={size} height={size} alt="" />
}

const ICONS = {
  home: 'M3 10.5 12 3l9 7.5M5 9v11h14V9M10 20v-6h4v6',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  chart: 'M4 20V4M4 20h16M9 16v-5M14 16V8M19 16v-3',
}

export function Icon({ name, size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  )
}

export const riel = (n) => '៛' + Math.round(n).toLocaleString('en-US')
/** Price per kWh, keeping the half riel, e.g. ៛637.5 */
export const perKwh = (n) => '៛' + n.toLocaleString('en-US', { maximumFractionDigits: 1 })
export const usd = (n) => '$' + Math.round(n).toLocaleString('en-US')

const TONES = {
  live: 'good', approved: 'good', Idle: 'good', done: 'good', EV: 'good', Verified: 'good',
  pending: 'warn', Charging: 'info', 'On trip': 'info', 'on trip': 'info', booked: 'warn',
  'In service': 'warn', Invited: 'warn', declined: 'bad', requested: 'bad', 'Needs repair': 'bad',
}

export function Tag({ children }) {
  return <span className={'tag ' + (TONES[children] ?? '')}>{children}</span>
}

export function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((i) => (
        <button key={i} role="tab" aria-selected={value === i} className={value === i ? 'on' : ''} onClick={() => onChange(i)}>
          {i}
        </button>
      ))}
    </div>
  )
}

export function Card({ title, children, className = '' }) {
  return (
    <section className={'card ' + className}>
      {title && <h3>{title}</h3>}
      {children}
    </section>
  )
}

/** Page heading with a picture, for the two dashboards. */
export function PageHead({ asset, title, sub }) {
  return (
    <div className="pagehead">
      <span className="circle">
        <Asset name={asset} size={46} />
      </span>
      <div>
        <h2>{title}</h2>
        <p className="muted">{sub}</p>
      </div>
    </div>
  )
}

/** An iPhone showing a mobile app screen: green header, scrolling body, bottom tabs. */
export function Phone({ title, right, tabs, children }) {
  return (
    <div className="phone">
      <i className="island" />
      <div className="screen">
        <div className="statusbar">
          <b>9:41</b>
          <span>
            <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" aria-hidden>
              <path d="M0 9h3v3H0zM5 6h3v6H5zM10 3h3v9h-3zM15 0h3v12h-3z" />
            </svg>
            <svg width="27" height="13" viewBox="0 0 27 13" fill="currentColor" aria-hidden>
              <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" />
              <rect x="2" y="2" width="17" height="9" rx="2" />
              <rect x="25" y="4" width="2" height="5" rx="1" />
            </svg>
          </span>
        </div>
        <div className="phone-head">
          <b>{title}</b>
          {right}
        </div>
        <div className="phone-body">{children}</div>
        {tabs}
        <i className="homebar" />
      </div>
    </div>
  )
}

export function PhoneTabs({ items, value, onChange }) {
  return (
    <nav className="phone-tabs" role="tablist">
      {items.map(([label, icon]) => (
        <button key={label} role="tab" aria-selected={value === label} className={value === label ? 'on' : ''} onClick={() => onChange(label)}>
          <span>
            <Icon name={icon} />
          </span>
          {label}
        </button>
      ))}
    </nav>
  )
}

export function Table({ head, rows, empty = 'Nothing yet.' }) {
  if (!rows.length) return <p className="muted">{empty}</p>
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, ...cells]) => (
            <tr key={key}>
              {cells.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Battery({ level }) {
  if (level == null) return <span className="muted">—</span>
  return (
    <span className="battery">
      <span className="bar">
        <span className={level <= 35 ? 'low' : ''} style={{ width: level + '%' }} />
      </span>
      {level}%
    </span>
  )
}
