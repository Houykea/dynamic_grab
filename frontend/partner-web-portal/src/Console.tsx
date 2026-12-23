import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { linkTo, navigate } from './router'
import { usePortal } from './store'
import { TYPE_LABEL } from './data'
import type { DB, PartnerType } from './data'
import { Icon, Logo } from './ui'
import { BankDashboard, BankPortfolio, MakerDashboard } from './sections/Applications'
import { EvModels, LoanProducts } from './sections/Catalog'
import { EventsPage } from './sections/Events'
import { GrabDashboard } from '../../partner-management/src/Dashboard'
import { AdminPackages } from '../../partner-management/src/Packages'
import { AdminDrivers, AdminPartners } from '../../partner-management/src/Admin'
import { Accounts, SignUps } from '../../partner-management/src/People'
import { Password } from './sections/Password'
import { GetStarted } from './sections/Developers'
import { ApiDocs } from './sections/ApiDocs'
import { STATUS_LABEL, isApiType, statusOf } from './onboard'

type Item = { id: string; label: string; icon: string; view: () => ReactNode; count?: (db: DB, me: string, signups: number) => number }

/** Every bank and EV maker connects through the API. */
const START: Item = { id: 'developers', label: 'Connect your system', icon: 'lock', view: () => <GetStarted /> }
const DOCS: Item = { id: 'docs', label: 'API docs', icon: 'file', view: () => <ApiDocs /> }
const EVENTS: Item = { id: 'events', label: 'Activity log', icon: 'bolt', view: () => <EventsPage /> }
const MODELS: Item = { id: 'models', label: 'EV models', icon: 'car', view: () => <EvModels /> }
const PRODUCTS: Item = { id: 'products', label: 'Loan offers', icon: 'receipt', view: () => <LoanProducts /> }
/** The daily work of each account. Every page reads or changes something in the partner API or its database. */
const NAV: Record<PartnerType, Item[]> = {
  bank: [
    { id: 'dashboard', label: 'Applications', icon: 'inbox', view: () => <BankDashboard />, count: (db) => db.drivers.filter((d) => d.stage === 'bank_review').length },
    { id: 'portfolio', label: 'Active loans', icon: 'bank', view: () => <BankPortfolio /> },
    PRODUCTS,
    MODELS,
  ],
  oem: [
    { id: 'dashboard', label: 'Applications', icon: 'inbox', view: () => <MakerDashboard />, count: (db) => db.drivers.filter((d) => ['maker_review', 'ordered', 'prep', 'ready'].includes(d.stage)).length },
    MODELS,
    PRODUCTS,
  ],
  admin: [
    { id: 'dashboard', label: 'Dashboard', icon: 'grid', view: () => <GrabDashboard /> },
    { id: 'partners', label: 'Partners', icon: 'bank', view: () => <AdminPartners />, count: (db) => db.partners.filter((p) => p.status === 'golive_requested').length },
    { id: 'packages', label: 'Package offers', icon: 'receipt', view: () => <AdminPackages /> },
    { id: 'drivers', label: 'Applications', icon: 'inbox', view: () => <AdminDrivers /> },
    { id: 'signups', label: 'Driver accounts', icon: 'people', view: () => <SignUps />, count: (_db, _me, signups) => signups },
    { id: 'accounts', label: 'Portal accounts', icon: 'lock', view: () => <Accounts /> },
  ],
}

const PASSWORD: Item = { id: 'password', label: 'Change password', icon: 'lock', view: () => <Password /> }

export default function Console({ section }: { section: string }) {
  const { session, me, db, signOut, signups, api, other } = usePortal()
  const [open, setOpen] = useState(false) // the sidebar on phones

  useEffect(() => {
    if (session === null) navigate('/partner/login', { replace: true })
  }, [session])
  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])
  if (other)
    return (
      <div className="gp-site gp-ob-invite">
        <main className="gp-form" role="alert">
          <Logo />
          <h1>{other}</h1>
          <p className="gp-fine">
            This tab was open as {me?.type === 'admin' ? 'Grab staff' : (me?.name ?? session?.name)}. A browser can use one account at a time. If you just changed something here, it was not saved.
          </p>
          <button className="gp-btn" onClick={() => location.assign('/partner/app')}>
            Open that account
          </button>
          <button className="gp-btn outline" onClick={() => signOut()}>
            Sign out and use another account
          </button>
          <p className="gp-fine">To use two accounts at once, open one of them in a private window.</p>
        </main>
      </div>
    )
  if (!me) return null

  // Partners still onboarding see only how to connect. Once live, that sits under "Developer" below the daily work.
  const joining = isApiType(me.type) && statusOf(me) !== 'live'
  const main = joining ? [{ ...START, label: 'Get started' }, me.type === 'bank' ? PRODUCTS : MODELS, DOCS] : NAV[me.type]
  const developer = isApiType(me.type) && !joining ? [EVENTS, START, DOCS] : []
  const items = [...main, ...developer, PASSWORD]
  const item = items.find((i) => i.id === section) ?? items[0]

  const link = (i: Item) => {
    const n = api.connected ? i.count?.(db, me.id, signups) : 0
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
            <small>{isApiType(me.type) && statusOf(me) !== 'live' ? STATUS_LABEL[statusOf(me)] : session!.name || TYPE_LABEL[me.type]}</small>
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
            {api.connected && !api.error ? 'Connected' : api.loading ? 'Connecting' : 'Not connected'}
          </p>
          <a {...linkTo('/partner/app/password')} aria-current={item.id === 'password' ? 'page' : undefined}>
            <Icon name="lock" size={17} /> Change password
          </a>
          <button
            onClick={() => signOut()}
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
