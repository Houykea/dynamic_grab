import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { linkTo, navigate } from '../router'
import { DEMO } from './demo'
import { usePortal } from './store'
import { TYPE_LABEL } from './data'
import type { DB, PartnerType } from './data'
import { Icon, Logo } from './ui'
import { StartDemo } from './DemoGuide'
import { BankDashboard, BankPortfolio, MakerDashboard } from './sections/Applications'
import { EvModels, LoanProducts } from './sections/Catalog'
import { EventsPage } from './sections/Events'
import { GrabDashboard } from './sections/Dashboard'
import { AdminDrivers, AdminPartners } from './sections/Admin'
import { AdminOnboarding } from './sections/Onboard'
import { GetStarted } from './sections/Developers'
import { ApiDocs } from './sections/ApiDocs'
import { apiStatusOf } from './api'
import { STATUS_LABEL, isApiType, statusOf } from './onboard'

type Item = { id: string; label: string; icon: string; view: () => ReactNode; count?: (db: DB, me: string) => number }

/** Every bank and EV maker connects through the API. */
const START: Item = { id: 'developers', label: 'API connection', icon: 'lock', view: () => <GetStarted /> }
const DOCS: Item = { id: 'docs', label: 'API docs', icon: 'file', view: () => <ApiDocs /> }
const EVENTS: Item = { id: 'events', label: 'Events and webhooks', icon: 'bolt', view: () => <EventsPage /> }
const MODELS: Item = { id: 'models', label: 'EV models', icon: 'car', view: () => <EvModels /> }
const PRODUCTS: Item = { id: 'products', label: 'Loan products', icon: 'receipt', view: () => <LoanProducts /> }
/** The daily work of each account. Every page reads or changes something in the partner API or its database. */
const NAV: Record<PartnerType, Item[]> = {
  bank: [
    { id: 'dashboard', label: 'Applications', icon: 'inbox', view: () => <BankDashboard />, count: (db, me) => db.drivers.filter((d) => d.bankId === me && d.stage === 'bank_review').length },
    { id: 'portfolio', label: 'Loan portfolio', icon: 'bank', view: () => <BankPortfolio /> },
    PRODUCTS,
    MODELS,
  ],
  oem: [
    { id: 'dashboard', label: 'Applications', icon: 'inbox', view: () => <MakerDashboard />, count: (db, me) => db.drivers.filter((d) => ['sent_to_maker', 'approved', 'ordered', 'preparing', 'ready'].includes(apiStatusOf(d)) && db.models.find((m) => m.id === d.modelId)?.maker === me).length },
    MODELS,
    PRODUCTS,
  ],
  admin: [
    { id: 'dashboard', label: 'Dashboard', icon: 'grid', view: () => <GrabDashboard /> },
    { id: 'onboarding', label: 'Onboarding', icon: 'lock', view: () => <AdminOnboarding />, count: (db) => db.partners.filter((p) => p.status === 'golive_requested').length },
    { id: 'partners', label: 'Partners', icon: 'bank', view: () => <AdminPartners /> },
    { id: 'drivers', label: 'Drivers', icon: 'people', view: () => <AdminDrivers />, count: (db) => db.drivers.filter((d) => d.stage === 'lead').length },
  ],
}

export default function Console({ section }: { section: string }) {
  const { me, db, signOut, reset, api } = usePortal()
  const [open, setOpen] = useState(false) // the sidebar on phones

  useEffect(() => {
    if (!me) navigate('/partner/login', { replace: true })
  }, [me])
  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])
  if (!me) return null

  // Partners still onboarding see only how to connect. Once live, that sits under "Developer" below the daily work.
  const joining = isApiType(me.type) && statusOf(me) !== 'live'
  const main = joining ? [{ ...START, label: 'Get started' }, DOCS] : NAV[me.type]
  const developer = isApiType(me.type) && !joining ? [EVENTS, START, DOCS] : []
  const items = [...main, ...developer]
  const item = items.find((i) => i.id === section) ?? items[0]

  const link = (i: Item) => {
    const n = api.connected || DEMO ? i.count?.(db, me.id) : 0
    return (
      <a key={i.id} {...linkTo('/partner/app/' + i.id)} aria-current={i.id === item.id ? 'page' : undefined}>
        <Icon name={i.icon} size={18} />
        <span>{i.label}</span>
        {!!n && <em>{n}</em>}
      </a>
    )
  }

  return (
    <div className="gp-console sb-console">
      <header className="sb-mobilebar">
        <button className="gp-iconbtn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Icon name="menu" />
        </button>
        <Logo />
        <span className={'gp-org ' + me.type}>{me.initials}</span>
      </header>
      {open && <div className="sb-scrim" onClick={() => setOpen(false)} />}

      <aside className={'sb-side' + (open ? ' open' : '')} aria-label="Portal" onClick={(e) => (e.target as HTMLElement).closest('a,button') && setOpen(false)}>
        <a {...linkTo('/partner')} className="sb-brand" aria-label="Grab EV Partners home">
          <Logo />
        </a>
        <div className="sb-me">
          <span className={'gp-org ' + me.type}>{me.initials}</span>
          <span>
            <b>{me.name}</b>
            <small>{isApiType(me.type) && statusOf(me) !== 'live' ? STATUS_LABEL[statusOf(me)] : TYPE_LABEL[me.type]}</small>
          </span>
        </div>

        <nav className="sb-nav">{main.map(link)}</nav>

        {developer.length > 0 && (
          <>
            <p className="sb-title">Developer</p>
            <nav className="sb-nav">{developer.map(link)}</nav>
          </>
        )}

        <div className="sb-foot">
          <p className={'sb-link' + (api.connected ? (api.error ? ' warn' : ' on') : api.loading ? '' : ' warn')} title={api.error} role="status">
            {api.connected && !api.error ? 'Partner API connected' : api.loading ? 'Connecting' : 'Partner API not answering'}
          </p>
          {DEMO && (
            <>
              <StartDemo className="">
                <Icon name="arrow" size={17} /> Start guided demo
              </StartDemo>
              <a href="/" target="_blank" rel="noopener">
                <Icon name="car" size={17} /> Open driver app
              </a>
              <button onClick={reset}>
                <Icon name="refresh" size={17} /> Reset demo data
              </button>
            </>
          )}
          <button
            onClick={() => {
              signOut()
              navigate('/partner/login')
            }}
          >
            <Icon name="out" size={17} /> Sign out
          </button>
        </div>
      </aside>

      <main className="ob-content sb-main" key={me.id + item.id}>
        {item.view()}
      </main>
    </div>
  )
}
