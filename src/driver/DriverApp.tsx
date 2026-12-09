import { useState } from 'react'
import type { Nav, OfferId, PledgeState, Route, Wallets } from './types'
import { initialPledge } from './types'
import { BottomNav, StatusBar } from './shell'
import type { Tab } from './shell'
import Home from './Home'
import { CashWallet, CreditWallet, Earnings, History, Incentives, Transfer, Txns, Wallet } from './Money'
import { Account, Bookings, Inbox } from './Other'
import EVPledge from '../EVPledge'
import { OfferScreen, TryEV } from './offers'
import './driver.css'

const MAIN_TABS: Route[] = ['home', 'earnings', 'bookings', 'inbox', 'account']
const MONEY_TABS: Route[] = ['earnings', 'incentives', 'wallet']
const ALL: Route[] = [
  'home', 'earnings', 'history', 'incentives', 'wallet', 'credit', 'cash',
  'cashout', 'topup', 'txns', 'inbox', 'bookings', 'account', 'pledge', 'offer', 'tryev',
]

export default function DriverApp() {
  // Optional deep link for demos, e.g. /#wallet or /#pledge
  const [stack, setStack] = useState<Route[]>(() => {
    const h = location.hash.slice(1) as Route
    return ALL.includes(h) && h !== 'home' ? ['home', h] : ['home']
  })
  const [wallets, setWallets] = useState<Wallets>({ credit: 37100, cash: 65904 })
  const [pledge, setPledge] = useState<PledgeState>(initialPledge)
  const [pledgeRead, setPledgeRead] = useState(false)
  const [offerId, setOfferId] = useState<OfferId>('trade')
  const [interest, setInterest] = useState<OfferId[]>([])

  const route = stack[stack.length - 1]
  const nav: Nav = {
    push: (r) => setStack((s) => [...s, r]),
    pop: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    reset: (r) => setStack(r === 'home' ? ['home'] : ['home', r]),
    offer: (id) => {
      setOfferId(id)
      setStack((s) => [...s, 'offer'])
    },
  }

  // Home-level tabs (as in the driver app's main screen)
  const mainTabs: Tab[] = [
    { key: 'home', label: 'Home', icon: 'home', onClick: () => nav.reset('home') },
    { key: 'earnings', label: 'Earnings', icon: 'chart', onClick: () => nav.reset('earnings') },
    { key: 'bookings', label: 'Bookings', icon: 'calendar', onClick: () => nav.reset('bookings') },
    { key: 'inbox', label: 'Inbox', icon: 'chat', onClick: () => nav.reset('inbox'), badge: !pledgeRead },
    { key: 'account', label: 'Account', icon: 'user', onClick: () => nav.reset('account') },
  ]
  // Earnings area has its own 3-tab bar: Earnings · Incentives · Wallet
  const moneyTabs: Tab[] = [
    { key: 'earnings', label: 'Earnings', icon: 'chart', onClick: () => nav.reset('earnings') },
    { key: 'incentives', label: 'Incentives', icon: 'diamond', onClick: () => nav.reset('incentives') },
    { key: 'wallet', label: 'Wallet', icon: 'wallet', onClick: () => nav.reset('wallet') },
  ]

  const transfer = (mode: 'cashout' | 'topup') => (amt: number) =>
    setWallets((w) => (mode === 'topup' ? { credit: w.credit + amt, cash: w.cash - amt } : { ...w, cash: w.cash - amt }))

  let screen
  switch (route) {
    case 'home':
      screen = <Home nav={nav} />
      break
    case 'earnings':
      screen = <Earnings nav={nav} />
      break
    case 'history':
      screen = <History nav={nav} />
      break
    case 'incentives':
      screen = <Incentives nav={nav} />
      break
    case 'wallet':
      screen = <Wallet nav={nav} w={wallets} pledge={pledge} />
      break
    case 'credit':
      screen = <CreditWallet nav={nav} w={wallets} />
      break
    case 'cash':
      screen = <CashWallet nav={nav} w={wallets} />
      break
    case 'cashout':
      screen = <Transfer key="cashout" nav={nav} w={wallets} mode="cashout" onDone={transfer('cashout')} />
      break
    case 'topup':
      screen = <Transfer key="topup" nav={nav} w={wallets} mode="topup" onDone={transfer('topup')} />
      break
    case 'txns':
      screen = <Txns nav={nav} />
      break
    case 'inbox':
      screen = <Inbox nav={nav} pledgeRead={pledgeRead} onReadPledge={() => setPledgeRead(true)} />
      break
    case 'bookings':
      screen = <Bookings nav={nav} />
      break
    case 'account':
      screen = <Account nav={nav} />
      break
    case 'tryev':
      screen = <TryEV nav={nav} />
      break
    case 'offer':
      screen = (
        <OfferScreen
          key={offerId}
          nav={nav}
          id={offerId}
          interested={interest.includes(offerId)}
          onInterest={(id) => setInterest((l) => [...l, id])}
        />
      )
      break
    case 'pledge':
      screen = <EVPledge s={pledge} set={setPledge} onBack={() => (stack.length > 1 ? nav.pop() : nav.reset('wallet'))} />
      break
  }

  // Which bottom bar to show
  const inMoney = MONEY_TABS.includes(route)
  const inMain = MAIN_TABS.includes(route) && route !== 'earnings' && route !== 'bookings'

  return (
    <div className="d-stage">
      <div className="d-phone">
        <StatusBar />
        <div className="d-screen">{screen}</div>
        {inMoney && <BottomNav tabs={moneyTabs} active={route} />}
        {inMain && <BottomNav tabs={mainTabs} active={route} />}
      </div>
    </div>
  )
}
