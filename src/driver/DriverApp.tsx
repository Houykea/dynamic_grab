import { useCallback, useMemo, useState } from 'react'
import type { Mode, Nav, OfferId, OfferKey, Route, Wallets } from './types'
import { countPromo, isPromo } from '../promoFeed'
import { BottomNav, StatusBar } from './shell'
import type { Tab } from './shell'
import Home from './Home'
import { CashWallet, CreditWallet, Earnings, History, Incentives, Transfer, Txns, Wallet } from './Money'
import { Account, Bookings, Inbox } from './Other'
import { OfferScreen } from './offers'
import TryEV from './TryEV'
import type { TryStep } from './TryEV'
import { CURRENT_VEHICLE } from './vehicle'
import type { Vehicle } from './vehicle'
import Paycheck from './Paycheck'
import { DRIVER_START, RIDES, keptEV, keptLPG, nowTime } from './rides'
import type { DoneTrip, Ride } from './rides'
import type { LatLngTuple } from 'leaflet'
import type { ChargeState } from './chargeData'
import { initialCharge } from './chargeData'
import { ChargingScreen, UCApp, UCLink } from './Charging'
import { EVWelcome, GetHelp, Invite, Warranty } from './EVScreens'
import type { Layers } from './stations'
import type { ChargeRecord } from './partner/link'
import { addRecord, applyRecord } from './partner/link'
import { profileOf } from './partner/points'
import { logUse, pointById } from './partner/pointsStore'
import type { VehicleType } from './partner/network'
import { CHARGE_STATIONS, VEHICLE_LABEL, stationById, vehicleTypeOf } from './partner/network'
import type { Driver } from './partner/pricing'
import OperatorPortal from './OperatorPortal'
import { useT } from '../i18n'
import './driver.css'
import './ev.css'

const MAIN_TABS: Route[] = ['home', 'earnings', 'bookings', 'inbox', 'account']
const MONEY_TABS: Route[] = ['earnings', 'incentives', 'wallet']
const ALL: Route[] = [
  'home', 'earnings', 'history', 'incentives', 'wallet', 'credit', 'cash',
  'cashout', 'topup', 'txns', 'inbox', 'bookings', 'account', 'offer', 'tryev', 'paycheck',
  'evwelcome', 'charging', 'uclink', 'ucapp', 'ucadd', 'help', 'warranty', 'invite', 'cpo', 'roamops',
]

// A roaming network sends its final bill (OCPI CDR) a moment after the session ends
const CDR_DELAY_MS = 2000
// Sample models per vehicle type, for the demo vehicle switch on Account
const DEMO_MODEL: Record<VehicleType, string> = { '2W': 'Honda EM1 e:', '3W': 'Bajaj RE E-TEC', '4W': 'BYD Dolphin' }

// Demo EV used when the prototype opens straight into the EV driver app
const DEMO_EV: Vehicle = { kind: 'EV tuk-tuk', model: 'Bajaj RE E-TEC', plate: '2AB-1234', status: 'active' }

// Deep links for demos: /#wallet, /#tryev (petrol) · /#ev, /#ev-charging, /#ev-ucapp (EV driver) · /#cpo, /#roamops (operators)
const HASH = location.hash.slice(1)
const START_EV = HASH === 'ev' || HASH.startsWith('ev-') || HASH === 'cpo' || HASH === 'roamops'

export default function DriverApp() {
  const { t } = useT()
  const [stack, setStack] = useState<Route[]>(() => {
    const h = (HASH.startsWith('ev-') ? HASH.slice(3) : HASH) as Route
    return ALL.includes(h) && h !== 'home' ? ['home', h] : ['home']
  })
  const [mode, setMode] = useState<Mode>(START_EV ? 'ev' : 'petrol')
  const ev = mode === 'ev'
  const [charge, setCharge] = useState<ChargeState>(initialCharge)
  const [layers, setLayers] = useState<Layers>({ charge: true, service: true, partners: false })
  const [chargeAt, setChargeAt] = useState('c2') // station the driver is at (UnifyCharge app)
  const [wallets, setWallets] = useState<Wallets>({ credit: 37100, cash: 65904 })
  const [offerId, setOfferId] = useState<OfferKey>('trade')
  const [interest, setInterest] = useState<OfferKey[]>([])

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
  const [vehicle, setVehicle] = useState<Vehicle>(START_EV ? DEMO_EV : CURRENT_VEHICLE)
  const [tryStep, setTryStep] = useState<TryStep>('own') // kept here so 'back' from an offer returns to the same step
  const saveLead = useCallback(() => setLeadAt((t) => t ?? new Date().toISOString()), [])

  const evTrips = trips.filter((t) => t.tags.includes('EV')).length
  // The EV plan the driver last asked for; the demo EV driver is renting
  const plan = [...interest].reverse().find((id): id is Exclude<OfferId, 'charge'> => id !== 'charge' && !isPromo(id)) ?? 'rent'

  // ---- petrol → EV switch ----
  const approveEV = () => {
    setVehicle((v) => ({ ...v, status: 'active' }))
    setMode('ev')
    setStack(['home', 'evwelcome'])
  }
  const switchMode = (m: Mode) => {
    setMode(m)
    setVehicle(m === 'ev' ? (vehicle.kind.startsWith('EV') ? { ...vehicle, status: 'active' } : DEMO_EV) : CURRENT_VEHICLE)
    setStack(m === 'ev' ? ['home', 'evwelcome'] : ['home'])
  }

  // ---- UnifyCharge (Option C) ----
  const onLinked = useCallback(() => {
    setCharge((c) => ({ ...c, linked: true }))
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)) // close the UnifyCharge page, back to where linking started
  }, [])
  // Grab tells UnifyCharge who is an active EV driver; vehicle type only changes plug fit and the daily cap
  const vehicleType = vehicleTypeOf(vehicle)
  const profile = useMemo(() => profileOf(vehicle.model, vehicleType), [vehicle.model, vehicleType])
  const driver: Driver = { linked: charge.linked, active: ev && vehicle.status === 'active', vehicleType, profile }

  // Swap / socket points are paid from the Cash Wallet (not the UnifyCharge balance); Grab logs the use for its discount cost
  const onPayPoint = (r: ChargeRecord) => {
    setWallets((w) => ({ ...w, cash: w.cash - r.paid }))
    setCharge((c) => ({ ...c, sessions: addRecord(c.sessions, r) }))
    const p = pointById(r.stationId)
    if (p) logUse({ pointId: p.id, method: p.method, source: p.source, paid: r.paid, saved: r.saved })
  }

  // Session ends: direct (OCPP) stations bill at once; roaming (OCPI) waits for the partner network's CDR.
  // The record is applied once even if it arrives twice (webhook retry).
  const onFinish = (r: ChargeRecord) => {
    const apply = () => setCharge((c) => applyRecord(c, r))
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (r.network === 'roaming') setTimeout(apply, reduce ? 300 : CDR_DELAY_MS)
    else apply()
  }
  const onDriverPos = (p: LatLngTuple) => {
    setDriverPos(p)
    const st = CHARGE_STATIONS.find((x) => x.pos === p)
    if (st) setChargeAt(st.id)
  }
  const setVehicleType = (vt: VehicleType) => setVehicle((v) => ({ ...v, kind: VEHICLE_LABEL[vt], model: DEMO_MODEL[vt] }))

  const completeRide = (r: Ride) => {
    const amt = ev ? keptEV(r) : keptLPG(r)
    setTrips((t) => [{ time: nowTime(), place: `${r.pickup.name} → ${r.dropoff.name}`, amt, tags: ev ? [r.pay, 'EV'] : [r.pay] }, ...t])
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
      if (isPromo(id)) countPromo(id, 'taps') // partner sees the tap in the portal
      setOfferId(id)
      setStack((s) => [...s, 'offer'])
    },
  }

  // Home-level tabs (as in the driver app's main screen)
  const mainTabs: Tab[] = [
    { key: 'home', label: t('Home'), icon: 'home', onClick: () => nav.reset('home') },
    { key: 'earnings', label: t('Earnings'), icon: 'chart', onClick: () => nav.reset('earnings') },
    { key: 'bookings', label: t('Bookings'), icon: 'calendar', onClick: () => nav.reset('bookings') },
    { key: 'inbox', label: t('Inbox'), icon: 'chat', onClick: () => nav.reset('inbox'), badge: ev && !charge.linked },
    { key: 'account', label: t('Account'), icon: 'user', onClick: () => nav.reset('account') },
  ]
  // Earnings area has its own 3-tab bar: Earnings · Incentives · Wallet
  const moneyTabs: Tab[] = [
    { key: 'earnings', label: t('Earnings'), icon: 'chart', onClick: () => nav.reset('earnings') },
    { key: 'incentives', label: t('Incentives'), icon: 'diamond', onClick: () => nav.reset('incentives') },
    { key: 'wallet', label: t('Wallet'), icon: 'wallet', onClick: () => nav.reset('wallet') },
  ]

  const transfer = (m: 'cashout' | 'topup' | 'charge') => (amt: number) => {
    setWallets((w) => (m === 'topup' ? { credit: w.credit + amt, cash: w.cash - amt } : { ...w, cash: w.cash - amt }))
    if (m === 'charge') setCharge((c) => ({ ...c, balance: c.balance + amt }))
  }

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
          mode={mode}
          charge={charge}
          layers={layers}
          driver={driver}
          onLayers={setLayers}
          onDriverPos={onDriverPos}
          evTrips={evTrips}
          cash={wallets.cash}
          onPayPoint={onPayPoint}
        />
      )
      break
    case 'earnings':
      screen = <Earnings nav={nav} kept={kept} count={trips.length} ev={ev} />
      break
    case 'history':
      screen = <History nav={nav} trips={trips} ev={ev} />
      break
    case 'incentives':
      screen = <Incentives nav={nav} ev={ev} evTrips={evTrips} trips={trips.length} />
      break
    case 'wallet':
      screen = <Wallet nav={nav} w={wallets} charge={ev ? charge : undefined} />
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
      screen = <Inbox nav={nav} leadSaved={!!leadAt} charge={ev ? charge : undefined} />
      break
    case 'bookings':
      screen = <Bookings nav={nav} />
      break
    case 'account':
      screen = <Account nav={nav} vehicle={vehicle} mode={mode} onMode={switchMode} onVehicleType={setVehicleType} charge={charge} onUnlink={() => setCharge((c) => ({ ...c, linked: false }))} plan={plan} />
      break
    case 'paycheck':
      screen = <Paycheck nav={nav} ride={lastRide} onDone={() => nav.reset('home')} ev={ev} />
      break
    case 'tryev':
      screen = <TryEV nav={nav} vehicle={vehicle} onLead={saveLead} onRegisterEV={setVehicle} step={tryStep} setStep={setTryStep} onApprove={approveEV} />
      break
    case 'offer':
      screen = (
        <OfferScreen
          key={offerId}
          nav={nav}
          id={offerId}
          interested={interest.includes(offerId)}
          onInterest={(id) => {
            if (isPromo(id)) countPromo(id, 'leads') // lead for the partner
            setInterest((l) => [...l, id])
          }}
        />
      )
      break
    case 'evwelcome':
      screen = <EVWelcome nav={nav} vehicle={vehicle} />
      break
    case 'charging':
      screen = <ChargingScreen nav={nav} c={charge} model={vehicle.model} profile={profile} />
      break
    case 'uclink':
      screen = <UCLink nav={nav} vehicleType={vehicleType} onLinked={onLinked} />
      break
    case 'ucapp':
      screen = (
        <UCApp
          nav={nav}
          c={charge}
          station={stationById(chargeAt)!}
          driver={driver}
          onFinish={onFinish}
          onTopUpOther={(amt) => setCharge((c) => ({ ...c, balance: c.balance + amt }))}
        />
      )
      break
    case 'ucadd':
      screen = <Transfer key="ucadd" nav={nav} w={wallets} mode="charge" toBalance={charge.balance} onDone={transfer('charge')} />
      break
    case 'help':
      screen = <GetHelp nav={nav} />
      break
    case 'warranty':
      screen = <Warranty nav={nav} vehicle={vehicle} />
      break
    case 'invite':
      screen = <Invite nav={nav} />
      break
  }

  // Operator portals are websites, shown full width instead of the phone
  if (route === 'cpo' || route === 'roamops')
    return <OperatorPortal tab={route} onTab={(t) => setStack((s) => [...s.slice(0, -1), t])} onBack={() => (stack.length > 1 ? nav.pop() : nav.reset('home'))} />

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
