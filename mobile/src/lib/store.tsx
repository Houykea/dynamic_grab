import { router, type Href } from 'expo-router'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { MIN_WALLET, PLAN_MODELS, PLANS, dailyRiel, settle, totalDays, type Journey, type Plan, type Way } from '@/data/plans'
import { grabPriceAt, initialCharge, networkOf, type ChargeSession, type ChargeState, type NetworkId } from '@/data/chargeData'
import { FUND_PER_TRIP, FUND_SAVED } from '@/data/ev'
import { DEFAULT_SETTINGS, EV_TYPES, INCOME_REPORT, type EvType } from '@/data/partners'
import { addSession, applyLoan, applyMaker, readPortal, saveDriver, sendReport, type PortalView } from './portal'
import type { MakerPlan, Model, Offer, Package } from '@/data/loans'
import { readShared, writeShared, type Repair } from './sync'
import type { LatLngTuple } from '@/data/geo'
import { DRIVER_START, RIDES, keptEV, keptLPG, nowTime, type DoneTrip, type Ride } from '@/data/rides'
import { STATIONS, type Layers } from '@/data/stations'
import { riel, type Mode, type Nav, type OfferId, type Route, type Wallets } from '@/data/types'
import { CURRENT_VEHICLE, type Vehicle } from '@/data/vehicle'

export type TryStep = 'own' | 'options' | 'register' | 'done'

// EV models on the Grab website, as the app names them: [model, kind]
const PICKED: Record<string, [string, string]> = {
  'm-tuk': ['ONiON EV tuk-tuk', 'EV tuk-tuk'],
  'm-moto': ['ONiON EV moto', 'EV motorbike'],
  'm-dolphin': ['BYD Dolphin', 'EV car'],
  'm-atto3': ['BYD Atto 3', 'EV car'],
}
const DEMO_EV: Vehicle = { kind: 'EV tuk-tuk', model: 'Bajaj RE E-TEC', plate: '2AB-1234', status: 'active' }

const href = (r: Route) => (r === 'home' ? '/' : `/${r}`) as Href
const home = () => {
  if (router.canDismiss()) router.dismissAll()
}

export const nav: Nav = {
  push: (r) => router.push(href(r)),
  pop: () => (router.canGoBack() ? router.back() : router.replace('/')),
  reset: (r) => {
    home()
    if (r !== 'home') router.push(href(r))
  },
  offer: (id) => router.push({ pathname: '/offer', params: { id } }),
  apply: (id) => router.push({ pathname: '/apply', params: { id } }),
  partner: (id) => router.push({ pathname: '/partner', params: { id } }),
  loan: (id, term) => router.push({ pathname: '/loan', params: { id, term: String(term) } }),
  makerOffer: (id, plan) => router.push({ pathname: '/makeroffer', params: { id, plan } }),
}

export const openArticle = (id: string) => router.push({ pathname: '/article', params: { id } })

export type Txn = [name: string, date: string, amount: string]

const FIRST_TXNS: Txn[] = [
  ['Credit top-up', '8 May · 09:12', '+៛20,000'],
  ['Trip earnings', '8 May · 11:19', '+៛2,921'],
  ['Trip earnings', '8 May · 10:57', '+៛2,921'],
  ['Commission', '7 May · 18:40', '-៛1,200'],
  ['Credit top-up', '5 May · 08:03', '+៛10,000'],
]

/** The demo's app state: same behaviour as the web prototype, nothing is saved or sent. */
function useDriverState(resetDemo: () => void) {
  const [online, setOnline] = useState(true)
  const [auto, setAuto] = useState(false)
  const [booked, setBooked] = useState<string[]>([])
  const [txns, setTxns] = useState<Txn[]>(FIRST_TXNS)
  const [sent, setSent] = useState<Record<string, string[]>>({})
  const addTxn = (name: string, amount: string) => setTxns((l) => [[name, `Today · ${nowTime()}`, amount], ...l])
  const [mode, setMode] = useState<Mode>('petrol')
  const ev = mode === 'ev'
  const [charge, setCharge] = useState<ChargeState>(initialCharge)
  const [layers, setLayers] = useState<Layers>({ charge: true, service: true })
  const [chargePlace, setChargePlace] = useState('Aeon Mall 1')
  const [wallets, setWallets] = useState<Wallets>({ credit: 60000, cash: 65904 })
  const [interest, setInterest] = useState<OfferId[]>([])
  const [trips, setTrips] = useState<DoneTrip[]>([
    { time: '11:19 AM', place: 'Sen Sok market → Toul Kork', amt: 2921, tags: ['Digital pay', 'Promo'] },
    { time: '10:57 AM', place: 'Street 504 → Chroy Changvar', amt: 2921, tags: ['Digital pay'] },
  ])
  const [rideIdx, setRideIdx] = useState(0)
  const [driverPos, setDriverPos] = useState<LatLngTuple>(DRIVER_START)
  const [lastRide, setLastRide] = useState<Ride>(RIDES[0])
  const [leadSaved, setLeadSaved] = useState(false)
  const [vehicle, setVehicle] = useState<Vehicle>(CURRENT_VEHICLE)
  const [tryStep, setTryStep] = useState<TryStep>('own')
  const [journey, setJourney] = useState<Journey | null>(null)
  // A renter's application to own: rent carries on until the new EV is collected
  const [application, setApplication] = useState<Journey | null>(null)
  // Only a fully paid tuk-tuk can be traded in. The demo driver still has a loan.
  const [tuktukPaidOff, setTuktukPaidOff] = useState(false)
  // Which plan the EV is on. A driver with their own EV has no journey.
  const plan: Plan = journey?.way ?? 'mine'

  const saveLead = useCallback(() => setLeadSaved(true), [])

  // Battery Fund: a driver new to the EV starts at zero; only EV trips add to it
  const [fundStart, setFundStart] = useState(0)
  const fundToday = trips.filter((t) => t.tags.includes('EV')).length * FUND_PER_TRIP
  const fund = fundStart + fundToday

  // Live link to the web dashboards: the charging discount comes in, wallet and repairs go out
  const [repair, setRepair] = useState<Repair | null>(null)
  // Live link to the Grab website: this driver's request and where it is
  const [portal, setPortal] = useState<PortalView | null>(null)
  // The driver agreed and Grab made the income report: it can go to a partner
  const [reportMade, setReportMade] = useState(false)
  // Presenter tools (switch petrol/EV, approve now, reset): hidden until a long press on the version in Settings
  const [tools, setTools] = useState(false)
  // Which EV the driver looks at: starts with what they drive today (a tuk-tuk)
  const [evType, setEvType] = useState<EvType>('tuktuk')
  useEffect(() => {
    const read = async () => {
      const v = await readPortal()
      if (v) setPortal(v)
    }
    read()
    const timer = setInterval(read, 2500)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    const read = async () => {
      const shared = await readShared()
      if (!shared) return
      // only the fleet's answer to our own request
      if (shared.repair) setRepair((r) => (r && r.id === shared.repair!.id ? shared.repair : r))    }
    read()
    const timer = setInterval(read, 2500)
    return () => clearInterval(timer)
  }, [])
  const owed = journey?.owed ?? 0
  const lateDays = journey?.lateDays ?? 0
  useEffect(() => {
    writeShared({ driver: ev ? { name: 'Dara', plan: PLANS[plan][0], credit: wallets.credit, minWallet: MIN_WALLET, owed, lateDays, fund } : null })
  }, [ev, plan, wallets.credit, owed, lateDays, fund])
  /** Returns false when the fleet could not be reached. */
  const askRepair = async (problem: string) => {
    const next: Repair = { id: String(Date.now()), problem, status: 'requested' }
    if (!(await writeShared({ repair: next }))) return false
    setRepair(next)
    return true
  }
  /** Sends the income report to Grab. Returns false when the Grab website could not be reached. */
  const sendLead = async (way: Way, partner: string) => {
    const t = EV_TYPES.find((x) => x.id === evType)!
    const v = await sendReport(way, partner, INCOME_REPORT, t.model, t.label)
    if (v) setPortal(v)
    return !!v
  }
  /** Applies for a loan package. Returns false when the Grab website could not be reached. */
  const applyFor = async (k: Package) => {
    const v = await applyLoan(k, INCOME_REPORT)
    if (v) {
      setPortal(v)
      setReportMade(true)
    }
    return !!v
  }
  /** Asks the maker for rent or rent to buy. Returns false when the Grab website could not be reached. */
  const applyOffer = async (o: Offer, plan: MakerPlan, model: Model) => {
    const v = await applyMaker(o, plan, model, INCOME_REPORT)
    if (v) {
      setPortal(v)
      setReportMade(true)
    }
    return !!v
  }
  const portalDriver = portal?.driver
  const settings = portal?.settings ?? DEFAULT_SETTINGS
  const onLinked = useCallback(() => {
    setCharge((c) => ({ ...c, linked: true }))
    // The charging partner the driver picked sees this driver as linked
    const net = networkOf(charge.network)
    if (portalDriver?.stage === 'active')
      saveDriver({ ...portalDriver, stage: 'linked', ucAccount: net.account + '-APP', chargeId: net.id }, `Linked the ${net.name} account in the driver app`).then((v) => v && setPortal(v))
    nav.pop() // close the partner page, back to where linking started
  }, [portalDriver, charge.network])

  const goEV = () => {
    setMode('ev')
    nav.reset('evwelcome')
  }
  // The driver already had an EV and registered it
  const approveEV = () => {
    setVehicle((v) => ({ ...v, status: 'active' }))
    setFundStart(0)
    setJourney(null)
    setApplication(null)
    goEV()
  }
  // Step "pick up / get your EV" of the rent and loan journeys
  const collectEV = (model: string, kind = 'EV tuk-tuk') => {
    // switching from rent keeps what is already saved
    if (!ev) setFundStart(0)
    setVehicle((v) => ({ kind, model, plate: v.plate, status: 'active' }))
    // Switching from rent: the rented EV goes back in the same visit and rent stops
    setJourney((j) => {
      const next = application ?? j
      return next && { ...next, stage: 'driving' }
    })
    setApplication(null)
    goEV()
  }
  /** The maker has handed over the EV: the driver starts driving on that plan. */
  const pickUpEV = () => {
    const d = portal?.driver
    if (!d || (d.stage !== 'active' && d.stage !== 'linked')) return
    setApplication(null)
    // A loan is paid to the bank directly, so the EV is simply the driver's own here
    // Rent and rent to buy are paid to the maker each day; a loan is paid to the bank
    setJourney(d.plan !== 'loan' ? { way: 'rent', stage: 'driving', daysPaid: 0 } : null)
    // The EV the maker handed over, as named on the Grab website
    const picked = PICKED[d.modelId]
    collectEV(picked?.[0] ?? PLAN_MODELS[0], picked?.[1])
  }
  // The app follows the live record: once the maker records the handover, the app is in EV mode,
  // also when it is opened again later. Charging stays linked if the record says so.
  const stage = portalDriver?.stage
  const lastStage = useRef(stage)
  useEffect(() => {
    const was = lastStage.current
    lastStage.current = stage
    const onRoad = (s?: string) => s === 'active' || s === 'linked'
    if (onRoad(stage) && !onRoad(was) && !ev) pickUpEV()
    if (stage === 'linked' && was !== 'linked')
      setCharge((c) => (c.linked ? c : { ...c, linked: true, network: (portalDriver?.chargeId as NetworkId | undefined) ?? c.network }))
    // only when the stage changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])
  // Digital fares first, then the Credit Wallet. What neither covers carries over.
  const payDaily = () => {
    if (!journey || journey.stage !== 'driving') return
    const total = totalDays(journey)
    const newDay = !total || journey.daysPaid < total
    const due = (newDay ? dailyRiel(journey) : 0) + (journey.owed ?? 0)
    const fromCash = Math.min(wallets.cash, due)
    const fromCredit = Math.min(wallets.credit, due - fromCash)
    const paid = fromCash + fromCredit
    if (paid) {
      setWallets((w) => ({ credit: w.credit - fromCredit, cash: w.cash - fromCash }))
      addTxn('EV daily payment', `-${riel(paid)}`)
    }
    const owed = due - paid
    const lateDays = owed ? (journey.lateDays ?? 0) + 1 : 0
    setJourney(settle({ ...journey, lateDays }, owed, journey.daysPaid + (newDay ? 1 : 0)))
  }
  /** Money coming in clears what is owed first. Returns how much of it was used. */
  const payOwed = (amt: number) => {
    const take = Math.min(journey?.owed ?? 0, amt)
    if (!journey || !take) return 0
    addTxn('EV payment owed', `-${riel(take)}`)
    setJourney(settle(journey, journey.owed! - take))
    return take
  }
  const finishPayments = () => setJourney((j) => j && { ...j, stage: 'owned', daysPaid: totalDays(j), owed: 0, lateDays: 0 })
  // Renting ends: return the EV, or keep it on the own-as-you-drive terms
  const returnEV = () => {
    setJourney(application) // a pending application to own carries on
    setApplication(null)
    setVehicle(CURRENT_VEHICLE)
    setMode('petrol')
    nav.reset('home')
  }
  const switchMode = (m: Mode) => {
    setMode(m)
    setVehicle(m === 'ev' ? (vehicle.kind.startsWith('EV') ? { ...vehicle, status: 'active' } : DEMO_EV) : CURRENT_VEHICLE)
    // The demo EV driver has been driving for a while
    if (m === 'ev') setFundStart(FUND_SAVED)
    // The demo EV driver bought their EV with a bank loan, directly with the bank
    setJourney(null)
    setApplication(null)
    nav.reset(m === 'ev' ? 'evwelcome' : 'home')
  }
  const completeRide = (r: Ride) => {
    const amt = ev ? keptEV(r) : keptLPG(r)
    // Grab holds digital fares, so they go to the Cash Wallet (less anything owed). Cash stays with the driver.
    if (r.pay === 'Digital pay') {
      const share = r.fare - r.commission
      addTxn('Trip earnings', `+${riel(share)}`)
      const used = payOwed(share)
      setWallets((w) => ({ ...w, cash: w.cash + share - used }))
    }
    setTrips((t) => [{ time: nowTime(), place: `${r.pickup.name} → ${r.dropoff.name}`, amt, tags: ev ? [r.pay, 'EV'] : [r.pay] }, ...t])
    setLastRide(r)
    setDriverPos(r.dropoff.pos)
    setRideIdx((i) => i + 1)
    nav.push('paycheck')
  }
  const arriveAt = (p: LatLngTuple) => {
    setDriverPos(p)
    const st = STATIONS.find((x) => x.pos === p)
    if (st?.kind === 'charge') setChargePlace(st.name)
  }
  const transfer = (m: 'cashout' | 'topup' | 'charge', amt: number) => {
    addTxn({ cashout: 'Cash out', topup: 'Credit top-up', charge: 'Charging top-up' }[m], `${m === 'topup' ? '+' : '-'}${riel(amt)}`)
    const used = m === 'topup' ? payOwed(amt) : 0
    setWallets((w) => (m === 'topup' ? { credit: w.credit + amt - used, cash: w.cash - amt } : { ...w, cash: w.cash - amt }))
    if (m === 'charge') setCharge((c) => ({ ...c, balance: c.balance + amt }))
  }
  const topUpOther = (amt: number) => {
    addTxn('Credit top-up', `+${riel(amt)}`)
    const used = payOwed(amt)
    setWallets((w) => ({ ...w, credit: w.credit + amt - used }))
  }

  return {
    /** Grab's settings for the app, from the Grab website */
    settings,
    discount: settings.discount,
    grabPrice: grabPriceAt(settings.discount),
    fund,
    fundToday,
    repair,
    askRepair,
    portal,
    reportMade,
    tools,
    setTools,
    evType,
    setEvType,
    makeReport: () => setReportMade(true),
    sendLead,
    applyFor,
    applyOffer,
    pickUpEV,
    mode,
    ev,
    switchMode,
    approveEV,
    charge,
    onLinked,
    unlink: () => setCharge((c) => ({ ...c, linked: false })),
    /** Pick which charging network to link, then open its login page */
    linkNetwork: (network: NetworkId) => {
      setCharge((c) => ({ ...c, network }))
      nav.push('uclink')
    },
    onPaid: (s: ChargeSession) => {
      setCharge((c) => ({ ...c, balance: c.balance - s.paid, sessions: [s, ...c.sessions] }))
      // The charging partner records it at the Grab price
      if (portalDriver?.stage === 'linked') addSession(s.place, s.kwh)
    },
    addToCharge: (amt: number) => setCharge((c) => ({ ...c, balance: c.balance + amt })),
    chargePlace,
    layers,
    setLayers,
    wallets,
    canBook: wallets.credit >= MIN_WALLET,
    transfer,
    topUpOther,
    txns,
    online,
    setOnline,
    auto,
    setAuto,
    booked,
    toggleBooking: (k: string) => setBooked((b) => (b.includes(k) ? b.filter((x) => x !== k) : [...b, k])),
    sent,
    sendChat: (name: string, text: string) => setSent((s) => ({ ...s, [name]: [...(s[name] ?? []), text] })),
    resetDemo,
    interest,
    addInterest: (id: OfferId) => setInterest((l) => [...l, id]),
    plan,
    journey,
    tuktukPaidOff,
    payOffTuktuk: () => setTuktukPaidOff(true),
    // Renting covers charging: no charging prices or promotions for renters
    chargingIncluded: ev && journey?.way === 'rent',
    setJourney,
    application,
    setApplication,
    collectEV,
    payDaily,
    finishPayments,
    returnEV,
    trips,
    kept: trips.reduce((s, t) => s + t.amt, 0),
    evTrips: trips.filter((t) => t.tags.includes('EV')).length,
    rideIdx,
    driverPos,
    arriveAt,
    lastRide,
    completeRide,
    leadSaved,
    saveLead,
    vehicle,
    setVehicle,
    tryStep,
    setTryStep,
  }
}

const Store = createContext<ReturnType<typeof useDriverState> | null>(null)

function State({ children, resetDemo }: { children: ReactNode; resetDemo: () => void }) {
  return <Store.Provider value={useDriverState(resetDemo)}>{children}</Store.Provider>
}

export function DriverProvider({ children }: { children: ReactNode }) {
  // A new key throws the demo state away and starts again
  const [run, setRun] = useState(0)
  const resetDemo = useCallback(() => {
    nav.reset('home')
    setRun((n) => n + 1)
  }, [])
  return (
    <State key={run} resetDemo={resetDemo}>
      {children}
    </State>
  )
}

export function useDriver() {
  const s = useContext(Store)
  if (!s) throw new Error('useDriver must be used inside DriverProvider')
  return s
}
