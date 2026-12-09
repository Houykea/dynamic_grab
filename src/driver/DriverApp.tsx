import { useCallback, useState } from 'react'
import type { Nav, OfferId, PledgeState, Route, Wallets } from './types'
import { initialPledge } from './types'
import { BottomNav, StatusBar } from './shell'
import type { Tab } from './shell'
import Home from './Home'
import { CashWallet, CreditWallet, Earnings, History, Incentives, Transfer, Txns, Wallet } from './Money'
import { Account, Bookings, Inbox } from './Other'
import EVPledge from '../EVPledge'
import { OfferScreen } from './offers'
import TryEV from './TryEV'
import type { TryStep } from './TryEV'
import { CURRENT_VEHICLE } from './vehicle'
import type { Vehicle } from './vehicle'
import Paycheck from './Paycheck'
import { DRIVER_START, RIDES, keptLPG, nowTime } from './rides'
import type { DoneTrip, Ride } from './rides'
import type { LatLngTuple } from 'leaflet'
import './driver.css'

const MAIN_TABS: Route[] = ['home', 'earnings', 'bookings', 'inbox', 'account']
const MONEY_TABS: Route[] = ['earnings', 'incentives', 'wallet']
const ALL: Route[] = [
  'home', 'earnings', 'history', 'incentives', 'wallet', 'credit', 'cash',
  'cashout', 'topup', 'txns', 'inbox', 'bookings', 'account', 'pledge', 'offer', 'tryev', 'paycheck',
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

  // Today's trips (first two from the video), mock rides and where the driver is now
  const [trips, setTrips] = useState<DoneTrip[]>([
    { time: '11:19 AM', place: 'Sen Sok market → Toul Kork', amt: 2921, tags: ['Digital pay', 'Promo'] },
    { time: '10:57 AM', place: 'Street 504 → Chroy Changvar', amt: 2921, tags: ['Digital pay'] },
  ])
  const [rideIdx, setRideIdx] = useState(0)
  const [driverPos, setDriverPos] = useState<LatLngTuple>(DRIVER_START)
  const [lastRide, setLastRide] = useState<Ride>(RIDES[0])
  const kept = trips.reduce((s, t) => s + t.amt, 0)

  // Lead + vehicle on the driver's profile
  const [leadAt, setLeadAt] = useState<string | null>(null)
  const [vehicle, setVehicle] = useState<Vehicle>(CURRENT_VEHICLE)
  const [tryStep, setTryStep] = useState<TryStep>('own') // kept here so 'back' from an offer returns to the same step
  const saveLead = useCallback(() => setLeadAt((t) => t ?? new Date().toISOString()), [])

  const completeRide = (r: Ride) => {
    setTrips((t) => [{ time: nowTime(), place: `${r.pickup.name} → ${r.dropoff.name}`, amt: keptLPG(r), tags: [r.pay] }, ...t])
    setLastRide(r)
    setDriverPos(r.dropoff.pos)
    setRideIdx((i) => i + 1)
    setStack(['home', 'paycheck'])
  }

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
      screen = (
        <Home
          key={rideIdx}
          nav={nav}
          kept={kept}
          trips={trips.length}
          driverPos={driverPos}
          ride={RIDES[rideIdx % RIDES.length]}
          onComplete={completeRide}
        />
      )
      break
    case 'earnings':
      screen = <Earnings nav={nav} kept={kept} count={trips.length} />
      break
    case 'history':
      screen = <History nav={nav} trips={trips} />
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
      screen = <Inbox nav={nav} pledgeRead={pledgeRead} onReadPledge={() => setPledgeRead(true)} leadSaved={!!leadAt} />
      break
    case 'bookings':
      screen = <Bookings nav={nav} />
      break
    case 'account':
      screen = <Account nav={nav} vehicle={vehicle} />
      break
    case 'paycheck':
      screen = <Paycheck nav={nav} ride={lastRide} onDone={() => nav.reset('home')} />
      break
    case 'tryev':
      screen = <TryEV nav={nav} vehicle={vehicle} onLead={saveLead} onRegisterEV={setVehicle} step={tryStep} setStep={setTryStep} />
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
