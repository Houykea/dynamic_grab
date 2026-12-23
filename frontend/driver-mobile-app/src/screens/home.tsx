// Home: the map, and a sheet over it. Going online, trips and stations are made up (demo/store);
// the loan and rental offers, the driver's request and the Inbox dot are real (lib/store).
import * as Location from 'expo-location'
import { useFocusEffect } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Modal, Pressable, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Carousel, useBanners } from '@/components/banner'
import { PictureBanner } from '@/demo/components/banner'
import { EVCompare } from '@/demo/components/compare'
import { BatteryFund } from '@/demo/components/battery-fund'
import { DailyReward } from '@/demo/components/daily-reward'
import { Icon, type IconName } from '@/components/icon'
import { LiveMap } from '@/components/map'
import { BottomNav, Tiles, type Tile } from '@/components/page'
import { DemoTag } from '@/demo/ui/tag'
import { Pill } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { Card } from '@/demo/ui/card'
import { Group, Row } from '@/demo/ui/row'
import { Text } from '@/components/text'
import { UC_PRICE, rate, totalSaved } from '@/demo/data/chargeData'
import { EV_EXTRA_PER_TRIP, YESTERDAY_KEPT } from '@/demo/data/ev'
import type { LatLngTuple } from '@/data/geo'
import { usd2 } from '@/data/loans'
import { MIN_WALLET } from '@/demo/data/plans'
import { RIDES, fetchRoute } from '@/demo/data/rides'
import { STATIONS, km, nearest, type Station } from '@/demo/data/stations'
import { riel } from '@/demo/data/types'
import { useT } from '@/lib/i18n'
import { useDriver, useView } from '@/lib/store'
import { nav as main } from '@/lib/nav'
import { nav, openArticle, useDemo } from '@/demo/store'
import { cn } from '@/lib/utils'
import { GetHelp } from '@/demo/screens/ev'
import { JobOffer, TripPanel, type Phase } from '@/demo/screens/trip'
import { newsOf } from '@/screens/inbox'
import { PLAN_TITLE, SAY, currentOf } from '@/screens/loans'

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

/** Opens the Inbox. The red dot means something there is waiting. */
function InboxBell() {
  const { t } = useT()
  const { hasNews: dot } = useDriver()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('Inbox')} onPress={() => nav.push('inbox')} className="h-12 w-12 items-center justify-center rounded-full border border-line bg-white">
      <Icon name="bell" size={24} color="#008F45" />
      {dot && <View className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-danger" />}
    </Pressable>
  )
}

function Section({ title, children, collapsible, demo }: { title: string; children: ReactNode; collapsible?: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <View className="gap-2">
      <Pressable className="min-h-10 flex-row items-center justify-between" disabled={!collapsible} onPress={() => setOpen(!open)}>
        <View className="flex-row items-center gap-2">
          <Text weight="bold" className="text-lg">
            {title}
          </Text>
          {demo && <DemoTag />}
        </View>
        {collapsible && <Icon name={open ? 'down' : 'chevron'} size={22} />}
      </Pressable>
      {open && children}
    </View>
  )
}

function StationPanel({ station, dist, phase, onGo, onClose }: { station: Station; dist: number; phase: StationPhase; onGo: () => void; onClose: () => void }) {
  const { t } = useT()
  const { charge, chargingIncluded, grabPrice, nothingSent: call } = useDemo()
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
  const { charge, kept, trips, evTrips, driverPos, chargingIncluded, grabPrice } = useDemo()
  const fuelSaved = evTrips * EV_EXTRA_PER_TRIP + totalSaved(charge)
  return (
    <>
      {!charge.linked && !chargingIncluded && <Button variant="soft" icon="link" label={`${t('Link Charge+ to pay')} ${rate(grabPrice)}/kWh`} onPress={() => nav.push('charging')} />}
      <Section title="Nearest charging" demo>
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
      <Section title="Today's highlights" demo>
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
        <PictureBanner name="invite" />
      </Section>
      <Section title="News" demo>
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

/** Real: what Grab, the bank or the EV maker did last, and whatever needs the driver now. */
function MyRequest() {
  const { t, date } = useT()
  const view = useView()
  const { requests, record, profile } = view
  const mine = currentOf(requests)
  const behind = mine?.repayment?.behind ?? 0
  const latest = newsOf(view).at(0)
  if (profile.status === 'sent_back')
    return (
      <Group>
        <Row icon="user" title="Check your details" sub={t('Grab sent this back to you')} onPress={() => main.tab('smartloan')} />
      </Group>
    )
  if (profile.status === 'pending')
    return (
      <Group>
        <Row icon="shield" title="Grab is checking your account" sub="You will see loans and rentals when Grab is done." onPress={() => main.tab('smartloan')} />
      </Group>
    )
  if (!record) return null
  return (
    <Group>
      {mine && (
        <Row
          icon="bank"
          title={`${t(PLAN_TITLE[mine.plan])} · ${mine.partner}`}
          sub={behind > 0 ? t('{amt} to pay now', { amt: usd2(behind) }) : t(SAY[mine.stage], { p: mine.partner, maker: mine.maker })}
          onPress={() => main.tab('smartloan')}
        />
      )}
      {latest && <Row icon="bell" title={t(latest.text, latest.vars)} sub={date(latest.at)} onPress={main.inbox} />}
    </Group>
  )
}

function PetrolSheet() {
  const { t } = useT()
  const { kept, trips } = useDemo()
  const [showHi, setShowHi] = useState(true)
  return (
    <>
      <Section title="Switch to EV">
        <Carousel items={useBanners()} last={<PictureBanner name="charging" />} />
      </Section>
      <Section title="Today's highlights" collapsible demo>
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
      <Section title="News" collapsible demo>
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
  { asset: 'chat', label: 'Messages', onPress: () => nav.push('inbox') },
]

function HomeView() {
  const { ev, layers, setLayers, driverPos, rideIdx, completeRide, arriveAt, chargingIncluded, discount } = useDemo()
  const { top } = useSafeAreaInsets()
  const ride = RIDES[rideIdx % RIDES.length]
  const { online, setOnline, auto, setAuto, canBook, wallets } = useDemo()
  const { t } = useT()
  const [focused, setFocused] = useState(false)
  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      return () => setFocused(false)
    }, []),
  )
  const [recenter, setRecenter] = useState(0)
  const [me, setMe] = useState<LatLngTuple | null>(null)
  // The driver's own place is asked for only when they tap Re-center, and stays on this phone
  const findMe = async () => {
    try {
      if ((await Location.requestForegroundPermissionsAsync()).granted) {
        const { coords } = await Location.getCurrentPositionAsync({})
        setMe([coords.latitude, coords.longitude])
      }
    } catch {
      // no place: the map goes back to the tuk-tuk
    }
    setRecenter((n) => n + 1)
  }

  // A job: tap passenger → offer → pickup → drop-off → pay-check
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
      <StatusBar style="dark" />
      <View className="flex-1 overflow-hidden">
        <LiveMap
          driver={carPos}
          me={me}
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
            <View className="flex-1 items-start">
              <DemoTag />
            </View>
            <InboxBell />
          </View>
          {!canBook && !onTrip && <Button variant="danger" label={t('Top up {amt} to get bookings', { amt: riel(MIN_WALLET - wallets.credit) })} onPress={() => nav.push('credit')} />}
          {ev ? (
            <View className="flex-row gap-1 rounded-3xl border border-line bg-white p-1.5" style={FLOATING}>
              {!panel && <MapControl icon="bolt" label="Charging" on={layers.charge} onPress={() => setLayers({ ...layers, charge: !layers.charge })} />}
              {!panel && <MapControl icon="wrench" label="Service" on={layers.service} onPress={() => setLayers({ ...layers, service: !layers.service })} />}
              <MapControl icon="shield" label="Help" onPress={() => (onTrip ? setHelpOver(true) : nav.push('help'))} />
              <MapControl icon="pin" label="Re-center" onPress={findMe} />
            </View>
          ) : (
            <View pointerEvents="box-none" className="items-end">
              <View className="w-24 rounded-3xl border border-line bg-white p-1.5" style={FLOATING}>
                <MapControl icon="pin" label="Re-center" onPress={findMe} />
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
                <DemoTag />
                <Switch value={auto} onValueChange={setAuto} trackColor={{ true: '#008F45' }} />
              </View>
              <Tiles items={ev ? EV_TILES.map((x) => (x.badge ? { ...x, badge: chargingIncluded || !discount ? undefined : `-${discount}%` } : x)) : PETROL_TILES} />
              <MyRequest />
              {ev ? <EVSheet onPick={pickStation} /> : <PetrolSheet />}
            </BottomSheetScrollView>
          </BottomSheet>
        )}

        {/* Job and station panels replace the sheet */}
        {panel && (
          <View className="absolute bottom-0 left-0 right-0 gap-3 rounded-t-3xl border border-line bg-white p-4">
            <DemoTag />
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
      <BottomNav active="index" />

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
  const { rideIdx } = useDemo()
  return <HomeView key={rideIdx} />
}
