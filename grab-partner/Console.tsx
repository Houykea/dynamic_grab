import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { linkTo, navigate } from './router'
import { usePortal } from './store'
import { TYPE_LABEL } from './data'
import type { DB, PartnerType } from './data'
import { Icon, Logo } from './ui'
import { BankApplications, BankOverview, BankPortfolio } from './sections/Bank'
import { OemOrders, OemOverview, OemStock, OemWarranty } from './sections/Oem'
import { ChargeDrivers, ChargeOverview, ChargeSessions, ChargeStations } from './sections/Charge'
import { AdminDrivers, AdminOverview, AdminPartners, isStuck } from './sections/Admin'
import { Controls } from './sections/Controls'
import { Promotions, Settlements, Team } from './sections/Shared'
import { ApiDocs, DevPortal } from './sections/Developers'
import { isApiType, statusOf } from './onboard'

type Item = { id: string; label: string; icon: string; view: () => ReactNode; count?: (db: DB, me: string) => number }

const SHARED: Item[] = [
  { id: 'promotions', label: 'Promotions', icon: 'megaphone', view: () => <Promotions />, count: (db, me) => db.promotions.filter((p) => p.partnerId === me && p.status === 'sent_back').length },
  { id: 'settlements', label: 'Settlements', icon: 'receipt', view: () => <Settlements /> },
  { id: 'team', label: 'Team', icon: 'team', view: () => <Team /> },
]

/** Every bank and manufacturer connects through the API. */
const DEV: Item[] = [
  { id: 'developers', label: 'Developers', icon: 'lock', view: () => <DevPortal /> },
  { id: 'docs', label: 'API docs', icon: 'file', view: () => <ApiDocs /> },
]

const NAV: Record<PartnerType, Item[]> = {
  bank: [
    { id: 'overview', label: 'Overview', icon: 'grid', view: () => <BankOverview /> },
    { id: 'applications', label: 'Loan applications', icon: 'inbox', view: () => <BankApplications />, count: (db, me) => db.drivers.filter((d) => d.bankId === me && d.stage === 'bank_review').length },
    { id: 'portfolio', label: 'Loan portfolio', icon: 'bank', view: () => <BankPortfolio /> },
    ...SHARED,
  ],
  oem: [
    { id: 'overview', label: 'Overview', icon: 'grid', view: () => <OemOverview /> },
    { id: 'orders', label: 'Vehicle orders', icon: 'car', view: () => <OemOrders />, count: (db, me) => db.drivers.filter((d) => ['ordered', 'prep', 'ready'].includes(d.stage) && db.models.find((m) => m.id === d.modelId)?.maker === me).length },
    { id: 'warranty', label: 'Warranty claims', icon: 'shield', view: () => <OemWarranty />, count: (db, me) => db.claims.filter((c) => c.status === 'open' && db.models.find((m) => m.id === db.drivers.find((d) => d.id === c.driverId)?.modelId)?.maker === me).length },
    { id: 'stock', label: 'Stock', icon: 'box', view: () => <OemStock /> },
    ...SHARED,
  ],
  charging: [
    { id: 'overview', label: 'Overview', icon: 'grid', view: () => <ChargeOverview /> },
    { id: 'drivers', label: 'Grab drivers', icon: 'people', view: () => <ChargeDrivers /> },
    { id: 'sessions', label: 'Charging sessions', icon: 'bolt', view: () => <ChargeSessions /> },
    { id: 'stations', label: 'Stations', icon: 'pin', view: () => <ChargeStations /> },
    ...SHARED,
  ],
  // Grab manages everything: drivers, what the driver app shows, partners, promotions and payments
  admin: [
    { id: 'overview', label: 'Overview', icon: 'grid', view: () => <AdminOverview /> },
    { id: 'drivers', label: 'Drivers', icon: 'people', view: () => <AdminDrivers />, count: (db) => db.drivers.filter((d) => d.stage === 'lead' || isStuck(d)).length },
    { id: 'controls', label: 'Driver app settings', icon: 'gear', view: () => <Controls /> },
    { id: 'partners', label: 'Partners', icon: 'bank', view: () => <AdminPartners />, count: (db) => db.partners.filter((p) => p.status === 'golive_requested').length },
    { id: 'promotions', label: 'Promotions', icon: 'megaphone', view: () => <Promotions />, count: (db) => db.promotions.filter((p) => p.status === 'review').length },
    { id: 'settlements', label: 'Settlements', icon: 'receipt', view: () => <Settlements />, count: (db) => db.settlements.filter((s) => s.status === 'confirmed').length },
  ],
}

export default function Console({ section }: { section: string }) {
  const { me, db, signOut } = usePortal()
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    if (!me) navigate('/partner/login', { replace: true })
  }, [me])
  if (!me) return null

  // Partners still onboarding see only the developer portal; live banks and manufacturers get it beside their console.
  const items = !isApiType(me.type) ? NAV[me.type] : statusOf(me) === 'live' ? [...NAV[me.type], ...DEV] : [...DEV, ...SHARED.filter((i) => i.id === 'team')]
  const item = items.find((i) => i.id === section) ?? items[0]

  return (
    <div className="gp-console">
      <aside className={'gp-side' + (menu ? ' open' : '')}>
        <a {...linkTo('/partner')} className="gp-brandlink">
          <Logo light />
        </a>
        <div className="gp-me">
          <span className={'gp-org ' + me.type}>{me.initials}</span>
          <span>
            <b>{me.name}</b>
            <small>{TYPE_LABEL[me.type]}</small>
          </span>
        </div>
        <nav aria-label="Portal" onClick={() => setMenu(false)}>
          {items.map((i) => {
            const n = i.count?.(db, me.id)
            return (
              <a key={i.id} {...linkTo('/partner/app/' + i.id)} aria-current={i.id === item.id ? 'page' : undefined}>
                <Icon name={i.icon} size={19} />
                <span>{i.label}</span>
                {!!n && <em>{n}</em>}
              </a>
            )
          })}
        </nav>
        <div className="gp-side-foot">
          <a href="/" target="_blank" rel="noopener">
            <Icon name="car" size={17} /> Open driver app
          </a>
          <button
            onClick={() => {
              signOut()
              navigate('/partner/login')
            }}
          >
            <Icon name="out" size={17} /> Switch account
          </button>
        </div>
      </aside>
      {menu && <div className="gp-side-scrim" onClick={() => setMenu(false)} />}
      <div className="gp-main">
        <div className="gp-topbar">
          <button className="gp-iconbtn" aria-label="Open menu" onClick={() => setMenu(true)}>
            <Icon name="menu" />
          </button>
          <Logo />
        </div>
        <main className="gp-content" key={item.id}>
          {item.view()}
        </main>
      </div>
    </div>
  )
}
