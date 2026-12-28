// Home: the map, and a sheet over it. Going online, trips and stations are made up (demo/store);
// the loan and rental offers, the driver's request and the Inbox dot are real (lib/store).
import * as Location from 'expo-location'
import { useFocusEffect } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Modal, Platform, Pressable, View, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Banner, Slides, SwitchBanner, useBanners } from '@/components/banner'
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
import { useView } from '@/lib/store'
import { nav as main, wayOf } from '@/lib/nav'
import { nav, openArticle, useDemo } from '@/demo/store'
import { cn } from '@/lib/utils'
import { GetHelp } from '@/demo/screens/ev'
import { JobOffer, TripPanel, type Phase } from '@/demo/screens/trip'
import { newsOf } from '@/screens/inbox'
import { PLAN_TITLE, SAY, currentOf } from '@/screens/loans'

// A plain style, not the shadow-md class: that class adding itself when a driver switches to EV
// crashed the app on phones (react-native-css-interop fails while logging its warning).
const FLOATING = { boxShadow: '0 3px 10px rgba(0, 0, 0, 0.18)' }

// In a browser the sheet ignores showsVerticalScrollIndicator, so its scrollbar is hidden this way
const NO_BAR = Platform.OS === 'web' ? ({ scrollbarWidth: 'none' } as ViewStyle) : undefined

// How much of the page the sheet covers when it opens
const MIDDLE = 0.62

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
      <Icon name={icon} size={28} color={on === false ? '#66756c' : '#0B7A45'} />
      <Text weight={on ? 'bold' : 'semibold'} numberOfLines={1} adjustsFontSizeToFit className={cn('text-center text-xs', on ? 'text-primary' : 'text-ink')}>
        {label}
      </Text>
    </Pressable>
  )
}

/** One of the round-ended buttons that ride on top of the sheet. */
const PILL = { height: 44, borderRadius: 22, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, ...FLOATING } as const

function Recenter({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={PILL}>
      <Icon name="pin" size={18} color="#0B7A45" />
      <Text className="text-primary" numberOfLines={1} style={{ fontSize: 15, lineHeight: 22 }}>
        Re-center
      </Text>
    </Pressable>
  )
}

/** Going online, and back to the tuk-tuk (once the map was moved). The agent's button floats next to them: components/agent-bubble. They follow the top edge of the sheet. */
function Controls({ sheet, online, onOnline, moved, onRecenter }: { sheet: SharedValue<number>; online: boolean; onOnline: () => void; moved: boolean; onRecenter: () => void }) {
  const { t } = useT()
  const follow = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(8, sheet.get() - 92) }] }))
  const word = online ? "You're online" : "You're offline"
  return (
    <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', top: 0, left: 14, right: 74, height: 56, flexDirection: 'row', alignItems: 'center', gap: 8 }, follow]}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: online }}
        accessibilityLabel={t(word)}
        onPress={onOnline}
        style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: online ? '#0B7A45' : '#98A59D', ...FLOATING }}
      >
        <Icon name="power" size={22} color="#fff" />
      </Pressable>
      <View pointerEvents="none" style={[PILL, { flexShrink: 1 }]}>
        <Text key={word} weight="semibold" numberOfLines={1} style={{ fontSize: 13, lineHeight: 20, color: online ? '#0B7A45' : '#66756c', flexShrink: 1 }}>
          {word}
        </Text>
      </View>
      <View pointerEvents="none" style={{ flexGrow: 1 }} />
      {moved && <Recenter onPress={onRecenter} />}
    </Animated.View>
  )
}

function AutoAccept({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      className="flex-row items-center border border-line bg-white"
      style={{ minHeight: 48, borderRadius: 14, paddingHorizontal: 14, gap: 11 }}
    >
      <Icon name="bolt" size={18} color={on ? '#0B7A45' : '#17261d'} />
      <Text className="flex-1" style={{ fontSize: 16, lineHeight: 24 }}>
        {on ? 'Auto-accept is on' : 'Accept jobs automatically'}
      </Text>
      <View style={{ width: 38, height: 22, borderRadius: 11, padding: 3, backgroundColor: on ? '#0B7A45' : '#DDE5DF', alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff' }} />
      </View>
    </Pressable>
  )
}

function Section({ title, children, collapsible, demo }: { title: string; children: ReactNode; collapsible?: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <View className="gap-2">
      <Pressable className="min-h-10 flex-row items-center justify-between" disabled={!collapsible} onPress={() => setOpen(!open)}>
        <View className="flex-row items-center gap-2">
          <Text weight={collapsible ? 'regular' : 'bold'} style={{ fontSize: 16, lineHeight: 26 }}>
            {title}
          </Text>
          {demo && <DemoTag />}
        </View>
        {collapsible && <Icon name={open ? 'up' : 'down'} size={20} color="#66756c" />}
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
        <Row icon="user" title="Check your details" sub={t('Grab sent this back to you')} onPress={() => main.check()} />
      </Group>
    )
  if (profile.status === 'pending')
    return (
      <Group>
        <Row icon="shield" title="Grab is checking your account" sub="You will see loans and rentals when Grab is done." onPress={() => main.check()} />
      </Group>
    )
  if (!record) return null
  return (
    <Group>
      {mine && (
        <Row
          icon="bank"
          title={`${t(PLAN_TITLE[mine.plan])} · ${mine.partner}`}
          sub={behind > 0 ? t('{amt} to pay now', { amt: usd2(behind) }) : `${t(SAY[mine.stage], { p: mine.partner, maker: mine.maker })} · ${date(mine.sentAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
          onPress={() => main.ev(wayOf(mine.plan))}
        />
      )}
      {latest && <Row icon="bell" title={t(latest.text, latest.vars)} sub={date(latest.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} onPress={main.inbox} />}
    </Group>
  )
}

function PetrolSheet() {
  const { t } = useT()
  const { kept, trips } = useDemo()
  const banners = useBanners()
  const [showHi, setShowHi] = useState(true)
  return (
    <>
      <Section title="Switch to EV">
        <Slides
          auto
          slides={[
            ['switch', <SwitchBanner key="switch" onPress={() => nav.push('tryev')} />],
            ...banners.map((b): [string, ReactNode] => [b.from, <Banner key={b.from} b={b} />]),
            ['charging', <PictureBanner key="charging" name="charging" plain />],
            ['invite', <PictureBanner key="invite" name="invite" plain />],
          ]}
        />
      </Section>
      <Section title="Today's highlights" collapsible>
        {showHi ? (
          <Card style={{ gap: 12 }}>
            <View className="flex-row items-center" style={{ gap: 14, paddingLeft: 4 }}>
              <Text style={{ fontSize: 24, lineHeight: 34 }}>👏</Text>
              <Text className="flex-1" style={{ fontSize: 14, lineHeight: 20 }}>
                {`${t('Nice! You earned')} `}
                <Text weight="bold" style={{ fontSize: 14, lineHeight: 20 }}>
                  {riel(kept - YESTERDAY_KEPT)}
                </Text>
                {` ${t('more than yesterday.')}`}
              </Text>
            </View>
            <EVCompare kept={kept} trips={trips.length} />
            <View className="h-px bg-line" />
            <View className="flex-row items-center" style={{ gap: 18, marginTop: -6 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => nav.push('tryev')}
                className="flex-1 flex-row items-center justify-center bg-primary active:opacity-80"
                style={{ height: 48, borderRadius: 13, gap: 10, boxShadow: '0 4px 12px rgba(11, 122, 69, 0.28)' }}
              >
                <Icon name="bolt" size={18} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 16, lineHeight: 24 }}>Try out EV</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setShowHi(false)} className="min-h-12 justify-center active:opacity-60">
                <Text className="text-muted" style={{ fontSize: 16, lineHeight: 24 }}>
                  Close
                </Text>
              </Pressable>
            </View>
          </Card>
        ) : (
          <Text className="text-muted">No more highlights today.</Text>
        )}
      </Section>
      <Section title="News" collapsible>
        <Pressable accessibilityRole="button" onPress={() => openArticle('earn')} className="flex-row border border-line bg-surface active:opacity-70" style={{ borderRadius: 16, padding: 16, gap: 12 }}>
          <View className="items-center justify-center rounded-full" style={{ width: 36, height: 36, backgroundColor: '#ECEFEC' }}>
            <Icon name="bulb" size={20} color="#4c5b52" />
          </View>
          <View className="flex-1">
            <Text weight="bold" style={{ fontSize: 14, lineHeight: 21 }}>
              Rainy afternoon, more requests
            </Text>
            <Text className="text-muted" style={{ fontSize: 13, lineHeight: 18 }}>
              Go online 4–7 PM near Chroy Changvar to earn more.
            </Text>
          </View>
        </Pressable>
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
  const [moved, setMoved] = useState(false)
  const onMoved = useCallback(() => setMoved(true), [])
  // Where the top edge of the sheet is, so the buttons above it can follow. Far down until the sheet is there
  const sheetTop = useSharedValue(2000)
  const [room, setRoom] = useState(0)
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
    setMoved(false)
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
    <View className="flex-1 bg-white" style={{ paddingTop: top }}>
      <StatusBar style="dark" />
      <View className="flex-1 overflow-hidden" onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
        {/* The map is centered for the size it starts with, so it waits for it */}
        {room > 0 && <LiveMap
          driver={carPos}
          me={me}
          passenger={online && canBook && !onTrip && !station ? { pos: ride.pickup.pos, name: `${ride.passenger} · ${t('Ride request')}` } : null}
          onPassengerTap={openOffer}
          route={route}
          dropoff={onTrip ? ride.dropoff.pos : null}
          stations={stations}
          onStationTap={pickStation}
          recenter={recenter}
          onMoved={onMoved}
          bottomPad={Math.round(room * MIDDLE)}
        />}

        {/* What belongs on the map itself. The rest rides on the sheet, below */}
        <View pointerEvents="box-none" className="absolute left-3 right-3 gap-2" style={{ top: 24 }}>
          {!canBook && !onTrip && <Button variant="danger" label={t('Top up {amt} to get bookings', { amt: riel(MIN_WALLET - wallets.credit) })} onPress={() => nav.push('credit')} />}
          {ev && (
            <View className="flex-row gap-1 rounded-3xl border border-line bg-white p-1.5" style={FLOATING}>
              {!panel && <MapControl icon="bolt" label="Charging" on={layers.charge} onPress={() => setLayers({ ...layers, charge: !layers.charge })} />}
              {!panel && <MapControl icon="wrench" label="Service" on={layers.service} onPress={() => setLayers({ ...layers, service: !layers.service })} />}
              <MapControl icon="shield" label="Help" onPress={() => (onTrip ? setHelpOver(true) : nav.push('help'))} />
            </View>
          )}
          {panel && (
            <View pointerEvents="box-none" className="items-end">
              <Recenter onPress={findMe} />
            </View>
          )}
        </View>

        {!panel && <Controls sheet={sheetTop} online={online} onOnline={() => setOnline(!online)} moved={moved} onRecenter={findMe} />}

        {!panel && (
          <BottomSheet
            snapPoints={[96, `${MIDDLE * 100}%`, '80%']}
            index={1}
            enableDynamicSizing={false}
            animatedPosition={sheetTop}
            backgroundStyle={{ borderRadius: 24, boxShadow: '0 -2px 14px rgba(23, 38, 29, 0.10)' }}
            handleStyle={{ paddingTop: 15, paddingBottom: 14 }}
            handleIndicatorStyle={{ width: 40, height: 5, backgroundColor: '#DDE5DF' }}
          >
            <BottomSheetScrollView showsVerticalScrollIndicator={false} style={NO_BAR} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 14 }}>
              <AutoAccept on={auto} onChange={setAuto} />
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
