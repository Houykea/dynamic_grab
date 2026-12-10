import { useFocusEffect } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Modal, Pressable, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BannerImg, Carousel } from '@/components/banner'
import { EVCompare } from '@/components/compare'
import { BatteryFund } from '@/components/battery-fund'
import { DailyReward } from '@/components/daily-reward'
import { Icon, type IconName } from '@/components/icon'
import { LiveMap } from '@/components/map'
import { BottomNav, LangToggle } from '@/components/screen'
import { Pill } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Group, Row } from '@/components/ui/row'
import { Text } from '@/components/ui/text'
import { Tiles, type Tile } from '@/components/asset'
import { UC_PRICE, rate, totalSaved } from '@/data/chargeData'
import { EV_EXTRA_PER_TRIP, YESTERDAY_KEPT } from '@/data/ev'
import type { LatLngTuple } from '@/data/geo'
import { OFFERS } from '@/data/offerData'
import { MIN_WALLET } from '@/data/plans'
import { RIDES, fetchRoute } from '@/data/rides'
import { STATIONS, km, nearest, type Station } from '@/data/stations'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'
import { nav, openArticle, useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'
import { GetHelp, useDemoCall } from './ev'
import { JobOffer, TripPanel, type Phase } from './trip'

// A plain style, not the shadow-md class: that class adding itself when a driver switches to EV
// crashed the app on phones (react-native-css-interop fails while logging its warning).
const FLOATING = { boxShadow: '0 3px 10px rgba(0, 0, 0, 0.18)' }

type StationPhase = 'view' | 'going' | 'here'
type Drive = { id: 1 | 2 | 3; path: LatLngTuple[]; ms: number }

/** Point at fraction p (0..1) along a path. */
function pointAt(path: LatLngTuple[], p: number): LatLngTuple {
  const lengths = path.slice(1).map((b, i) => km(path[i], b))
  let left = p * lengths.reduce((s, x) => s + x, 0)
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] && lengths[i] > 0) {
      const f = left / lengths[i]
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]
    }
    left -= lengths[i]
  }
  return path[path.length - 1]
}

/** One cell of the map bar: big icon, one-line label. `on` = layer shown on the map. */
function MapControl({ icon, label, on, onPress }: { icon: IconName; label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className={cn('min-h-16 flex-1 items-center justify-center rounded-2xl border-2 px-0.5 py-1', on ? 'border-primary bg-primary-soft' : 'border-transparent')}
    >
      <Icon name={icon} size={28} color={on === false ? '#5E6670' : '#008F45'} />
      <Text weight={on ? 'bold' : 'semibold'} numberOfLines={1} adjustsFontSizeToFit className={cn('text-center text-xs', on ? 'text-primary' : 'text-ink')}>
        {label}
      </Text>
    </Pressable>
  )
}

function Chip({ icon, label, on, onPress }: { icon: IconName; label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className={cn('min-h-12 flex-row items-center gap-2 rounded-full border border-line px-4', on ? 'bg-primary' : 'bg-white')}
    >
      <Icon name={icon} size={22} color={on ? '#fff' : '#008F45'} />
      <Text weight="semibold" className={on ? 'text-white' : 'text-primary'}>
        {label}
      </Text>
    </Pressable>
  )
}

function Section({ title, children, collapsible }: { title: string; children: ReactNode; collapsible?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <View className="gap-2">
      <Pressable className="min-h-10 flex-row items-center justify-between" disabled={!collapsible} onPress={() => setOpen(!open)}>
        <Text weight="bold" className="text-lg">
          {title}
        </Text>
        {collapsible && <Icon name={open ? 'down' : 'chevron'} size={22} />}
      </Pressable>
      {open && children}
    </View>
  )
}

function StationPanel({ station, dist, phase, onGo, onClose }: { station: Station; dist: number; phase: StationPhase; onGo: () => void; onClose: () => void }) {
  const { t } = useT()
  const { charge, chargingIncluded, grabPrice } = useDriver()
  const call = useDemoCall()
  const isCharge = station.kind === 'charge'

  if (phase === 'going')
    return (
      <>
        <Text weight="semibold">{`${t('Going to')} ${t(station.name)}`}</Text>
        <Text weight="bold" className="text-3xl">{`${Math.max(2, Math.round(dist * 3.5))} ${t('min')}`}</Text>
        <Button variant="outline" label="Cancel" onPress={onClose} />
      </>
    )

  if (phase === 'here')
    return (
      <>
        <Text weight="bold" className="text-lg">{`${t("You're at")} ${t(station.name)}`}</Text>
        <Text className="text-muted">{isCharge ? (chargingIncluded ? 'Charging included in your rent' : 'Open Charge+ and scan the charger.') : 'Show your Grab ID at the desk. Warranty repairs are ៛0.'}</Text>
        {!isCharge ? <Button label="My warranty" onPress={() => nav.push('warranty')} /> : !chargingIncluded && <Button variant="uc" icon="scan" label="Open Charge+" onPress={() => nav.push('ucapp')} />}
        <Button variant="outline" label="Close" onPress={onClose} />
      </>
    )

  return (
    <>
      <Text weight="bold" className="text-lg">
        {station.name}
      </Text>
      <Text className="text-muted">{`${t(isCharge ? 'Charge+' : 'Warranty partner')} · ${dist.toFixed(1)} ${t('km ·')} ${t(station.hours)}`}</Text>
      {isCharge ? (
        <>
          <View className="flex-row justify-between">
            <Text weight="bold" className={station.free ? 'text-primary' : 'text-danger'}>{`${station.free}/${station.total} ${t('free now')}`}</Text>
            <Text weight="bold">{chargingIncluded ? t('Included') : `${rate(charge.linked ? grabPrice : UC_PRICE)}/kWh`}</Text>
          </View>
          <Text className="text-sm text-muted">{station.plugs!.join(' · ')}</Text>
          <Pill label={station.fits ? '✓ Fits your EV' : 'Car plugs only'} tone={station.fits ? 'green' : 'grey'} />
          {!charge.linked && !chargingIncluded && <Button variant="soft" icon="link" label={`${t('Link Charge+ to pay')} ${rate(grabPrice)}`} onPress={() => nav.push('charging')} />}
        </>
      ) : (
        <Text>{`✓ ${t('Warranty repairs ៛0')}\n✓ ${t('Battery and motor check')}`}</Text>
      )}
      <View className="flex-row gap-2">
        <Button variant="outline" className="flex-1" label="Close" onPress={onClose} />
        {isCharge ? <Button variant="outline" label="Help" onPress={() => nav.push('help')} /> : <Button variant="outline" icon="phone" label="Call" onPress={call} />}
        <Button className="flex-1" label="Go" disabled={isCharge && !station.fits} onPress={onGo} />
      </View>
    </>
  )
}

function EVSheet({ onPick }: { onPick: (s: Station) => void }) {
  const { t } = useT()
  const { charge, kept, trips, evTrips, driverPos, chargingIncluded, grabPrice } = useDriver()
  const fuelSaved = evTrips * EV_EXTRA_PER_TRIP + totalSaved(charge)
  return (
    <>
      {!charge.linked && !chargingIncluded && <Button variant="soft" icon="link" label={`${t('Link Charge+ to pay')} ${rate(grabPrice)}/kWh`} onPress={() => nav.push('charging')} />}
      <Section title="Nearest charging">
        <Group>
          {nearest(driverPos, 'charge', 3).map((s) => (
            <Row
              key={s.id}
              icon="bolt"
              title={s.name}
              sub={`${s.km.toFixed(1)} ${t('km ·')} ${s.fits ? `${s.free}/${s.total} free` : t('Car plugs only')}`}
              right={<Text weight="bold" className={charge.linked || chargingIncluded ? 'text-primary' : ''}>{chargingIncluded ? 'Included' : rate(charge.linked ? grabPrice : UC_PRICE)}</Text>}
              onPress={() => onPick(s)}
            />
          ))}
        </Group>
      </Section>
      <Section title="Today's highlights">
        <Card className="gap-1">
          <Text className="text-muted">You earned today</Text>
          <Text weight="bold" className="text-3xl">
            {riel(kept)}
          </Text>
          {kept > YESTERDAY_KEPT && <Text className="text-primary">{`👏 ${riel(kept - YESTERDAY_KEPT)} ${t('more than yesterday')}`}</Text>}
          <Text className="text-sm text-muted">
            {fuelSaved > 0 ? `${t('You saved')} ${riel(fuelSaved)} ${t('on fuel')}` : `${t('Each trip saves about')} ${riel(EV_EXTRA_PER_TRIP)} ${t('on fuel')}`}
          </Text>
        </Card>
      </Section>
      <Section title="Invite friends">
        <Pressable onPress={() => nav.push('invite')}>
          <BannerImg src="/banners/invite_friends.png" alt="Invite a friend to drive an EV and get 40,000 riel" />
        </Pressable>
      </Section>
      <Section title="News">
        <DailyReward trips={trips.length} onPress={() => nav.reset('incentives')} />
        {!chargingIncluded && <BatteryFund />}
        <Group>
          <Row icon="gift" title="EV bonus this week: ៛20,000" sub="Finish 30 trips by Sunday. EV drivers only." onPress={() => nav.reset('incentives')} />
        </Group>
      </Section>
      <Group>
        <Row icon="wrench" tone="service" title="Broken down? Get help" sub="24/7 hotline · tow · warranty ៛0" onPress={() => nav.push('help')} />
      </Group>
    </>
  )
}

function PetrolSheet() {
  const { t } = useT()
  const { kept, trips } = useDriver()
  const [showHi, setShowHi] = useState(true)
  return (
    <>
      <Section title="Switch to EV">
        <Carousel offers={OFFERS} onOpen={nav.offer} />
      </Section>
      <Section title="Today's highlights" collapsible>
        {showHi ? (
          <Card className="gap-3">
            <Text>{`👏 ${t('Nice! You earned')} ${riel(kept - YESTERDAY_KEPT)} ${t('more than yesterday.')}`}</Text>
            <EVCompare kept={kept} trips={trips.length} />
            <Button variant="soft" icon="bolt" label="Try out EV" onPress={() => nav.push('tryev')} />
            <Button variant="outline" label="Close" onPress={() => setShowHi(false)} />
          </Card>
        ) : (
          <Text className="text-muted">No more highlights today.</Text>
        )}
      </Section>
      <Section title="News" collapsible>
        <Group>
          <Row icon="bulb" tone="grey" title="Rainy afternoon, more requests" sub="Go online 4–7 PM near Chroy Changvar to earn more." onPress={() => openArticle('earn')} />
        </Group>
      </Section>
    </>
  )
}

const EV_TILES: Tile[] = [
  { asset: 'bolt', label: 'Charging', badge: '-15%', onPress: () => nav.push('charging') },
  { asset: 'wrench', label: 'Get help', onPress: () => nav.push('help') },
  { asset: 'shield', label: 'My warranty', onPress: () => nav.push('warranty') },
  { asset: 'wallet', label: 'Wallet', onPress: () => nav.reset('wallet') },
]

const PETROL_TILES: Tile[] = [
  { asset: 'tuktuk', label: 'Try out EV', badge: 'EV', onPress: () => nav.push('tryev') },
  { asset: 'wallet', label: 'Wallet', onPress: () => nav.reset('wallet') },
  { asset: 'gift', label: 'Incentives', onPress: () => nav.reset('incentives') },
  { asset: 'chat', label: 'Messages', onPress: () => nav.reset('inbox') },
]

function HomeView() {
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []))
  const { ev, layers, setLayers, driverPos, rideIdx, completeRide, arriveAt, chargingIncluded, discount } = useDriver()
  const { top } = useSafeAreaInsets()
  const ride = RIDES[rideIdx % RIDES.length]
  const { online, setOnline, auto, setAuto, canBook, wallets } = useDriver()
  const { t } = useT()
  const [focused, setFocused] = useState(false)
  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      return () => setFocused(false)
    }, []),
  )
  const [recenter, setRecenter] = useState(0)

  // mock job: tap passenger → offer → pickup → drop-off → pay-check
  const [phase, setPhase] = useState<Phase>('idle')
  const [toPickup, setToPickup] = useState<LatLngTuple[] | null>(null)
  const [tripPath, setTripPath] = useState<LatLngTuple[] | null>(null)
  const [helpOver, setHelpOver] = useState(false)
  const onTrip = phase !== 'idle'

  // EV: tap a station → panel → Go → "You're at"
  const [station, setStation] = useState<Station | null>(null)
  const [stPhase, setStPhase] = useState<StationPhase>('view')
  const [stRoute, setStRoute] = useState<LatLngTuple[] | null>(null)
  const token = useRef(0)

  // the car moving along a path
  const [drive, setDrive] = useState<Drive | null>(null)
  const [progress, setProgress] = useState(0)
  const [carPos, setCarPos] = useState<LatLngTuple>(driverPos)

  useEffect(() => {
    if (!drive) return
    const started = Date.now()
    setProgress(0)
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - started) / drive.ms)
      setProgress(p)
      setCarPos(pointAt(drive.path, p))
      if (p < 1) return
      clearInterval(id)
      if (drive.id === 3) {
        setStPhase('here')
        if (station) arriveAt(station.pos)
      } else setPhase(drive.id === 1 ? 'atPickup' : 'atDrop')
      setDrive(null)
    }, 120)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drive])

  const openOffer = () => {
    // straight lines first, replaced by road routes when they arrive
    setToPickup([driverPos, ride.pickup.pos])
    setTripPath([ride.pickup.pos, ride.dropoff.pos])
    setPhase('offer')
    fetchRoute(driverPos, ride.pickup.pos).then(setToPickup).catch(() => {})
    fetchRoute(ride.pickup.pos, ride.dropoff.pos).then(setTripPath).catch(() => {})
  }
  const decline = useCallback(() => setPhase('idle'), [])
  const accept = () => {
    setPhase('toPickup')
    setDrive({ id: 1, path: toPickup!, ms: 4500 })
  }

  const pickStation = (s: Station) => {
    if (onTrip) return
    const t = ++token.current
    setStation(s)
    setStPhase('view')
    setStRoute([driverPos, s.pos])
    fetchRoute(driverPos, s.pos)
      .then((r) => t === token.current && setStRoute(r))
      .catch(() => {})
  }
  const closeStation = () => {
    token.current++
    if (stPhase === 'going') {
      setDrive(null)
      setCarPos(driverPos)
    }
    setStation(null)
    setStRoute(null)
  }

  // Auto-accept: while online and looking at the map, the next job comes and is taken
  useEffect(() => {
    if (!auto || !online || !canBook || !focused || station) return
    if (phase !== 'idle' && phase !== 'offer') return
    const id = setTimeout(phase === 'idle' ? openOffer : accept, phase === 'idle' ? 2500 : 1500)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, online, canBook, focused, station, phase])

  const route = useMemo(() => {
    if (station) return stRoute
    if (phase === 'offer' && toPickup && tripPath) return [...toPickup, ...tripPath]
    if (phase === 'toPickup' || phase === 'atPickup') return toPickup
    if (phase === 'toDrop' || phase === 'atDrop') return tripPath
    return null
  }, [station, stRoute, phase, toPickup, tripPath])

  const stations = ev && !onTrip ? STATIONS.filter((s) => layers[s.kind] || s.id === station?.id) : []
  const panel = onTrip || station

  return (
    <View className="flex-1 bg-white">
      <View className="flex-1">
        <LiveMap
          driver={carPos}
          passenger={online && canBook && !onTrip && !station ? { pos: ride.pickup.pos, name: ride.passenger } : null}
          onPassengerTap={openOffer}
          route={route}
          dropoff={onTrip ? ride.dropoff.pos : null}
          stations={stations}
          onStationTap={pickStation}
          recenter={recenter}
          bottomPad={320}
        />

        {/* Status and language on top, then one even bar of map controls */}
        <View pointerEvents="box-none" className="absolute left-3 right-3 gap-2" style={{ top: top + 8 }}>
          <View pointerEvents="box-none" className="flex-row items-center justify-between gap-2">
            <Chip icon="power" label={online ? "You're online" : "You're offline"} on={online} onPress={() => setOnline(!online)} />
            <LangToggle />
          </View>
          {!canBook && !onTrip && <Button variant="danger" label={t('Top up {amt} to get bookings', { amt: riel(MIN_WALLET - wallets.credit) })} onPress={() => nav.push('credit')} />}
          {ev ? (
            <View className="flex-row gap-1 rounded-3xl border border-line bg-white p-1.5" style={FLOATING}>
              {!panel && <MapControl icon="bolt" label="Charging" on={layers.charge} onPress={() => setLayers({ ...layers, charge: !layers.charge })} />}
              {!panel && <MapControl icon="wrench" label="Service" on={layers.service} onPress={() => setLayers({ ...layers, service: !layers.service })} />}
              <MapControl icon="shield" label="Help" onPress={() => (onTrip ? setHelpOver(true) : nav.push('help'))} />
              <MapControl icon="pin" label="Re-center" onPress={() => setRecenter((n) => n + 1)} />
            </View>
          ) : (
            <View pointerEvents="box-none" className="items-end">
              <View className="w-24 rounded-3xl border border-line bg-white p-1.5" style={FLOATING}>
                <MapControl icon="pin" label="Re-center" onPress={() => setRecenter((n) => n + 1)} />
              </View>
            </View>
          )}
        </View>

        {!panel && (
          <BottomSheet snapPoints={['12%', '55%', '80%']} index={1} enableDynamicSizing={false}>
            <BottomSheetScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
              <View className="min-h-12 flex-row items-center gap-2">
                <Icon name="bolt" size={22} color="#008F45" />
                <Text weight="semibold" className="flex-1">
                  {auto ? 'Auto-accept is on' : 'Accept jobs automatically'}
                </Text>
                <Switch value={auto} onValueChange={setAuto} trackColor={{ true: '#008F45' }} />
              </View>
              <Tiles items={ev ? EV_TILES.map((x) => (x.badge ? { ...x, badge: chargingIncluded || !discount ? undefined : `-${discount}%` } : x)) : PETROL_TILES} />
              {ev ? <EVSheet onPick={pickStation} /> : <PetrolSheet />}
            </BottomSheetScrollView>
          </BottomSheet>
        )}

        {/* Job and station panels replace the sheet */}
        {panel && (
          <View className="absolute bottom-0 left-0 right-0 gap-3 rounded-t-3xl border border-line bg-white p-4">
            {phase === 'offer' && <JobOffer ride={ride} onDecline={decline} onAccept={accept} />}
            {onTrip && phase !== 'offer' && (
              <TripPanel
                ride={ride}
                phase={phase}
                progress={progress}
                onStart={() => {
                  setPhase('toDrop')
                  setDrive({ id: 2, path: tripPath!, ms: 7000 })
                }}
                onComplete={() => completeRide(ride)}
              />
            )}
            {station && !onTrip && (
              <StationPanel
                station={station}
                dist={km(driverPos, station.pos)}
                phase={stPhase}
                onClose={closeStation}
                onGo={() => {
                  setStPhase('going')
                  setDrive({ id: 3, path: stRoute!, ms: 5000 })
                }}
              />
            )}
          </View>
        )}
      </View>
      <BottomNav kind="main" active="home" />

      {helpOver && onTrip && (
        <Modal animationType="slide" onRequestClose={() => setHelpOver(false)}>
          <GetHelp overTrip onClose={() => setHelpOver(false)} />
        </Modal>
      )}
    </View>
  )
}

/** Remounted after each completed ride, so the next request starts clean. */
export function Home() {
  const { rideIdx } = useDriver()
  return <HomeView key={rideIdx} />
}
