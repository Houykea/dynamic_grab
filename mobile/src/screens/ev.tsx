import * as Location from 'expo-location'
import { useState } from 'react'
import { Alert, Platform, Pressable, Share, View } from 'react-native'
import { Icon, type IconName } from '@/components/icon'
import { Screen } from '@/components/screen'
import { Bullets, Pill, Progress } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Group, Row } from '@/components/ui/row'
import { Text } from '@/components/ui/text'
import { Asset, type AssetName } from '@/components/asset'
import { HOTLINE, STATIONS } from '@/data/stations'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'
import { nav, useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'

/** The numbers in this demo are samples, so no call is placed. */
export function useDemoCall() {
  const { t } = useT()
  return () => {
    const msg = t('This is a prototype. No call is made.')
    if (Platform.OS === 'web') window.alert(msg)
    else Alert.alert(msg)
  }
}

/* ---------- Welcome: shown once when the EV is approved ---------- */
const WHATS_NEW: [IconName, string][] = [
  ['pin', 'Map shows charging and service'],
  ['bolt', 'Charge with promotion'],
  ['shield', 'Warranty and 24/7 repair help'],
]

export function EVWelcome() {
  const { vehicle, chargingIncluded } = useDriver()
  const { t } = useT()
  return (
    <Screen footer={<Button label="Start now" onPress={() => nav.reset('home')} />}>
      <View className="items-center gap-2 rounded-3xl bg-primary p-6">
        <View className="h-24 w-24 items-center justify-center rounded-full bg-white">
          <Asset name="tuktuk" size={78} />
        </View>
        <Text className="text-center text-white">Your EV is approved</Text>
        <Text weight="bold" className="text-center text-3xl text-white">
          Welcome, EV driver!
        </Text>
        <Text className="text-white">{`${t(vehicle.model)} · ${vehicle.plate}`}</Text>
      </View>
      <Text weight="bold" className="text-center">
        What's new in your app
      </Text>
      <Group>
        {WHATS_NEW.map(([icon, label]) => (
          <Row key={label} icon={icon} title={icon === 'bolt' && chargingIncluded ? 'Charging included in your rent' : label} />
        ))}
      </Group>
      <Text className="text-center text-sm text-muted">{'"Switch to EV" offers are gone. You did it.'}</Text>
    </Screen>
  )
}

/* ---------- Get help: one place for breakdowns ---------- */
function HelpButton({ icon, title, sub, onPress, done, primary }: { icon: AssetName; title: string; sub: string; onPress: () => void; done?: boolean; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      className={cn('min-h-20 flex-row items-center gap-4 rounded-2xl border px-4 py-3 active:opacity-80', primary ? 'border-primary bg-primary' : 'border-line', done && 'bg-primary-soft')}
    >
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white">
        <Asset name={icon} size={40} />
      </View>
      <View className="flex-1">
        <Text weight="bold" className={primary ? 'text-white' : ''}>
          {title}
        </Text>
        <Text className={cn('text-sm', primary ? 'text-white' : 'text-muted')}>{sub}</Text>
      </View>
    </Pressable>
  )
}

/** overTrip: shown on top of an active trip, so it must not navigate away. */
export function GetHelp({ overTrip = false, onClose }: { overTrip?: boolean; onClose?: () => void }) {
  const call = useDemoCall()
  const [sent, setSent] = useState(false)
  const [tow, setTow] = useState(false)
  const { t } = useT()
  const { driverPos, repair, askRepair } = useDriver()
  const [unreachable, setUnreachable] = useState(false)
  const open = repair && repair.status !== 'done'
  // Real location, shared only to whoever the driver picks. Falls back to the demo position.
  const shareLocation = async () => {
    let [lat, lng] = driverPos
    try {
      if ((await Location.requestForegroundPermissionsAsync()).granted) {
        const { coords } = await Location.getCurrentPositionAsync({})
        lat = coords.latitude
        lng = coords.longitude
      }
      await Share.share({ message: `${t('My EV needs help. I am here:')} https://maps.google.com/?q=${lat},${lng}` })
      setSent(true)
    } catch {
      Alert.alert(t('Could not share your location.'))
    }
  }
  const centre = STATIONS.find((s) => s.id === 's1')!
  return (
    <Screen title="Get help" back={onClose ?? true}>
      <View className="items-center gap-1 rounded-3xl bg-primary-soft p-5">
        <Asset name="shield" size={60} />
        <Text weight="bold" className="text-center text-2xl">
          Back on the road in 2 days
        </Text>
        <Text className="text-center">or we lend you an EV</Text>
      </View>
      <HelpButton primary icon="phone" title="Call EV hotline" sub={`24/7 · ${HOTLINE}`} onPress={call} />
      <HelpButton
        done={!!open}
        icon="wrench"
        title={!open ? 'Ask my fleet for repair' : repair.status === 'booked' ? 'A mechanic is on the way ✓' : 'Sent to your fleet ✓'}
        sub={unreachable ? 'Could not reach your fleet. Call the hotline.' : repair?.status === 'done' ? 'Your last repair is done' : 'One tap, they see it at once'}
        onPress={async () => {
          if (!open) setUnreachable(!(await askRepair('Breakdown on the road')))
        }}
      />
      <HelpButton done={sent} icon="pin" title={sent ? 'Location shared ✓' : 'Send my location'} sub={sent ? 'Tap to share again' : 'So EV Care can find you'} onPress={shareLocation} />
      <HelpButton
        done={tow}
        icon="truck"
        title={tow ? 'Tow truck on the way ✓' : 'Tow me to a warranty centre'}
        sub={tow ? `~35 min · to ${centre.name} · ៛0` : 'Covered by your warranty'}
        onPress={() => setTow(true)}
      />
      {overTrip ? (
        <Text className="text-center text-muted">Your trip continues in the background.</Text>
      ) : (
        <Group>
          <Row icon="shield" title="My warranty" sub="What's covered · partner centres" onPress={() => nav.push('warranty')} />
        </Group>
      )}
      <Text className="text-center text-xs text-muted">Sample numbers for the prototype.</Text>
    </Screen>
  )
}

/* ---------- Warranty ---------- */
export function Warranty() {
  const { t } = useT()
  const { vehicle } = useDriver()
  const call = useDemoCall()
  return (
    <Screen title="My warranty" back>
      <Group>
        <Row icon="tuktuk" title={vehicle.model} sub={`${t(vehicle.kind)} · ${vehicle.plate}`} right={<Pill label="Active" />} />
      </Group>
      <View className="flex-row gap-3">
        {[
          ['Battery', '5 yrs', 'until May 2030'],
          ['Motor & vehicle', '2 yrs', 'until May 2027'],
        ].map(([label, years, until]) => (
          <Card key={label} className="flex-1 items-center">
            <Text className="text-xs text-muted">{label}</Text>
            <Text weight="bold" className="text-2xl text-primary">
              {years}
            </Text>
            <Text className="text-xs text-muted">{until}</Text>
          </Card>
        ))}
      </View>
      <Card className="gap-2">
        <Text className="text-muted">Covered · ៛0 repairs</Text>
        <Bullets items={['Battery, motor, controller', 'Charging port and cable', 'Towing to a partner centre']} />
        <Text className="text-sm text-muted">Not covered: tyres, brakes, accidents</Text>
      </Card>
      <Text weight="bold">Partner centres</Text>
      <Group>
        {STATIONS.filter((s) => s.kind === 'service').map((s) => (
          <Row key={s.id} icon="wrench" tone="service" title={s.name} sub={`${t(s.area)} · ${s.hours}`} right={<Button variant="soft" icon="phone" label="Call" onPress={call} />} />
        ))}
      </Group>
      <Button label="Get help now" onPress={() => nav.push('help')} />
      <Text className="text-center text-xs text-muted">{"Warranty by Grab's EV partner. Sample terms."}</Text>
    </Screen>
  )
}

/* ---------- Invite friends ---------- */
const REWARD = 40000
const TARGET = 30
const FRIENDS = [
  { name: 'Sokha', trips: 12 },
  { name: 'Rith', trips: 0 },
]

export function Invite() {
  const { t } = useT()
  const [shared, setShared] = useState(false)
  const code = 'DARA1042'
  const share = async () => {
    try {
      const r = await Share.share({ message: `Drive an EV with Grab. Use my code ${code}.` })
      if (r.action !== Share.dismissedAction) setShared(true)
    } catch {
      /* cancelled */
    }
  }
  return (
    <Screen title="Invite friends" back>
      <View className="items-center gap-1 rounded-3xl bg-primary-soft p-5">
        <Asset name="gift" size={68} />
        <Text className="text-muted">For each friend</Text>
        <Text weight="bold" className="text-4xl text-primary">
          {riel(REWARD)}
        </Text>
        <Text>{`${t('when they finish')} ${TARGET} ${t('EV trips')}`}</Text>
      </View>
      <Card className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text className="text-xs text-muted">Your code</Text>
          <Text weight="bold" className="text-2xl">
            {code}
          </Text>
        </View>
        <Button icon="share" label={shared ? 'Shared ✓' : 'Share'} onPress={share} />
      </Card>
      <Text weight="bold">Your friends</Text>
      <Group>
        {FRIENDS.map((f) => (
          <View key={f.name} className="gap-2 py-3">
            <View className="flex-row justify-between">
              <Text weight="semibold">{f.name}</Text>
              <Text className="text-muted">{f.trips ? `${f.trips}/${TARGET} ${t('trips')}` : 'Invited'}</Text>
            </View>
            <Progress value={f.trips} max={TARGET} />
          </View>
        ))}
      </Group>
      <Text className="text-center text-xs text-muted">Friend must get an EV through Grab. Paid to your Cash Wallet.</Text>
    </Screen>
  )
}
