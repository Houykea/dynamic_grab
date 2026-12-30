// The made-up side of the app: going online, trips, wallet, charging, bookings and chats. Grab has no service behind these yet.
// The server keeps what the driver does here (lib/activity), but the rides, prices and money are not real, and
// nothing here is ever mixed into what the server says about requests (lib/store). Screens that show it carry the Demo tag.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { router, type Href } from 'expo-router'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/text'
import { grabPriceAt, initialCharge, type ChargeSession, type ChargeState, type NetworkId } from '@/demo/data/chargeData'
import { FUND_PER_TRIP, FUND_SAVED } from '@/demo/data/ev'
import { DEFAULT_SETTINGS, type EvType } from '@/demo/data/partners'
import { MIN_WALLET } from '@/demo/data/plans'
import { DRIVER_START, FIRST_TRIPS, FIRST_TXNS, RIDES, keptEV, keptLPG, nowTime, type DoneTrip, type Ride, type Txn } from '@/demo/data/rides'
import { STATIONS, type Layers } from '@/demo/data/stations'
import { riel, type Nav, type OfferId, type Route, type Wallets } from '@/demo/data/types'
import { CURRENT_VEHICLE, DEMO_EV, type Vehicle } from '@/demo/data/vehicle'
import type { LatLngTuple } from '@/data/geo'
import { clearActivity, useSaved } from '@/lib/activity'
import { nav as main } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'
import { VEHICLES } from '@/screens/auth'
import { currentOf } from '@/screens/loans'

export type TryStep = 'ways' | 'register' | 'done'

const href = (r: Route) => (r === 'home' ? '/' : `/${r}`) as Href

export const nav: Nav = {
  push: (r) => router.push(href(r)),
  pop: main.back,
  reset: (r) => {
    if (router.canDismiss()) router.dismissAll()
    router.replace(href(r))
  },
  offer: (id) => router.push({ pathname: '/offer', params: { id } } as unknown as Href),
  apply: (id) => router.push({ pathname: '/apply', params: { id } } as unknown as Href),
  partner: (id) => router.push({ pathname: '/partner', params: { id } } as unknown as Href),
}
export const openArticle = (id: string) => router.push({ pathname: '/article', params: { id } } as unknown as Href)

/** Said when a button would call, order or send something for real. */
const NOTHING_SENT = 'This is a demo. Nothing was sent.'

function useDemoState(restart: () => void) {
  const { profile, requests } = useView()
  const { hasNews } = useDriver()
  // Real: the EV this driver picked up, if they have one. The rest of the app follows it.
  const mine = requests.find((r) => r.stage === 'active') ?? null
  // Hidden switch (long press on the version in Settings), to look at the EV side without an EV
  const [tools, setTools] = useState(false)
  const [look, setLook] = useState<boolean | null>(null)
  const ev = look ?? !!mine

  const [online, setOnline] = useState(true)
  const [auto, setAuto] = useState(false)
  const [booked, setBooked] = useState<string[]>([])
  const [txns, setTxns] = useState<Txn[]>(FIRST_TXNS)
  const [sent, setSent] = useState<Record<string, string[]>>({})
  const addTxn = (name: string, amount: string) => setTxns((l) => [[name, `Today · ${nowTime()}`, amount], ...l])
  const [charge, setCharge] = useState<ChargeState>(initialCharge)
  const [layers, setLayers] = useState<Layers>({ charge: true, service: true })
  const [chargePlace, setChargePlace] = useState('Aeon Mall 1')
  const [wallets, setWallets] = useState<Wallets>({ credit: 60000, cash: 65904 })
  const [interest, setInterest] = useState<OfferId[]>([])
  const [trips, setTrips] = useState<DoneTrip[]>(FIRST_TRIPS)
  const [rideIdx, setRideIdx] = useState(0)
  const [driverPos, setDriverPos] = useState<LatLngTuple>(DRIVER_START)
  const [lastRide, setLastRide] = useState<Ride>(RIDES[0])
  const [added, setAdded] = useState<Vehicle | null>(null)
  const [tryStep, setTryStep] = useState<TryStep>('ways')
  const [evType, setEvType] = useState<EvType>(profile.vehicle)
  const [repairAsked, setRepairAsked] = useState(false)
  const fundToday = trips.filter((t) => t.tags.includes('EV')).length * FUND_PER_TRIP

  // What the server keeps, so it is still there on the next visit or another phone
  useSaved(
    { online, auto, booked, txns, sent, charge, wallets, interest, trips, rideIdx, driverPos, lastRide, layers, chargePlace, repairAsked, added },
    { online: setOnline, auto: setAuto, booked: setBooked, txns: setTxns, sent: setSent, charge: setCharge, wallets: setWallets, interest: setInterest, trips: setTrips, rideIdx: setRideIdx, driverPos: setDriverPos, lastRide: setLastRide, layers: setLayers, chargePlace: setChargePlace, repairAsked: setRepairAsked, added: setAdded },
  )

  // The real vehicle where we know it; the plate is made up until an EV is handed over
  const vehicle: Vehicle =
    ev && mine
      ? { kind: 'EV', model: mine.model, plate: mine.handover?.plate ?? '', status: 'active' }
      : ev
        ? DEMO_EV
        : (added ?? { ...CURRENT_VEHICLE, kind: VEHICLES.find(([v]) => v === profile.vehicle)![1] })

  // Shown for a moment over the page
  const [note, setNote] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const say = useCallback((text: string) => {
    clearTimeout(timer.current)
    setNote(text)
    timer.current = setTimeout(() => setNote(''), 3000)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  // The welcome page: once for each EV the driver picks up
  const welcome = mine?.id
  useEffect(() => {
    if (!welcome) return
    const key = `ev-welcome-${welcome}`
    AsyncStorage.getItem(key).then((seen) => {
      if (seen) return
      AsyncStorage.setItem(key, '1')
      nav.push('evwelcome')
    })
  }, [welcome])

  const completeRide = (r: Ride) => {
    const amt = ev ? keptEV(r) : keptLPG(r)
    // Grab holds digital fares, so they go to the Cash Wallet. Cash stays with the driver.
    if (r.pay === 'Digital pay') {
      const share = r.fare - r.commission
      addTxn('Trip earnings', `+${riel(share)}`)
      setWallets((w) => ({ ...w, cash: w.cash + share }))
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
    setWallets((w) => (m === 'topup' ? { credit: w.credit + amt, cash: w.cash - amt } : { ...w, cash: w.cash - amt }))
    if (m === 'charge') setCharge((c) => ({ ...c, balance: c.balance + amt }))
  }
  const topUpOther = (amt: number) => {
    addTxn('Credit top-up', `+${riel(amt)}`)
    setWallets((w) => ({ ...w, credit: w.credit + amt }))
  }
  const onLinked = useCallback(() => {
    setCharge((c) => ({ ...c, linked: true }))
    nav.pop() // close the network's page, back to where linking started
  }, [])

  const settings = DEFAULT_SETTINGS
  // Renting covers charging: no charging prices or promotions for renters
  const chargingIncluded = ev && !!mine && mine.plan !== 'loan'
  return {
    note,
    say,
    nothingSent: () => say(NOTHING_SENT),
    settings,
    discount: settings.discount,
    grabPrice: grabPriceAt(settings.discount),
    fund: (look && !mine ? FUND_SAVED : 0) + fundToday,
    fundToday,
    repairAsked,
    askRepair: () => {
      setRepairAsked(true)
      say(NOTHING_SENT)
    },
    tools,
    setTools,
    ev,
    /** The real request behind the driver's EV, or null */
    mine,
    switchMode: (on: boolean) => {
      setLook(on)
      nav.reset('home')
      if (on) nav.push('evwelcome')
    },
    restart,
    evType,
    setEvType,
    charge,
    onLinked,
    unlink: () => setCharge((c) => ({ ...c, linked: false })),
    /** Pick which charging network to link, then open its login page */
    linkNetwork: (network: NetworkId) => {
      setCharge((c) => ({ ...c, network }))
      nav.push('uclink')
    },
    onPaid: (s: ChargeSession) => setCharge((c) => ({ ...c, balance: c.balance - s.paid, sessions: [s, ...c.sessions] })),
    /** A swap or socket use: paid from the Cash Wallet, not the charging balance */
    payPoint: (s: ChargeSession) => {
      addTxn(s.place, `-${riel(s.paid)}`)
      setWallets((w) => ({ ...w, cash: w.cash - s.paid }))
      setCharge((c) => ({ ...c, sessions: [s, ...c.sessions] }))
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
    interest,
    addInterest: (id: OfferId) => setInterest((l) => [...l, id]),
    chargingIncluded,
    trips,
    kept: trips.reduce((s, t) => s + t.amt, 0),
    evTrips: trips.filter((t) => t.tags.includes('EV')).length,
    rideIdx,
    driverPos,
    arriveAt,
    lastRide,
    completeRide,
    vehicle,
    setVehicle: setAdded,
    tryStep,
    setTryStep,
    hasNews,
    /** A request the bank or the maker is working on, for the "View my request" shortcuts */
    request: currentOf(requests),
  }
}

const Store = createContext<ReturnType<typeof useDemoState> | null>(null)

function State({ children, restart }: { children: ReactNode; restart: () => void }) {
  const state = useDemoState(restart)
  return (
    <Store.Provider value={state}>
      {children}
      {!!state.note && (
        <View pointerEvents="none" accessibilityRole="alert" className="absolute bottom-28 left-4 right-4 items-center">
          <View className="rounded-2xl bg-ink px-4 py-3">
            <Text weight="semibold" className="text-center" style={{ color: '#fff' }}>
              {state.note}
            </Text>
          </View>
        </View>
      )}
    </Store.Provider>
  )
}

/** Inside the sign-in. Another driver on the same phone starts fresh. */
export function DemoProvider({ children }: { children: ReactNode }) {
  const { profile } = useView()
  const [run, setRun] = useState(0)
  const restart = useCallback(() => {
    nav.reset('home')
    clearActivity().finally(() => setRun((n) => n + 1))
  }, [])
  return (
    <State key={`${profile.phone} ${run}`} restart={restart}>
      {children}
    </State>
  )
}

export function useDemo() {
  const s = useContext(Store)
  if (!s) throw new Error('useDemo must be used inside DemoProvider')
  return s
}
