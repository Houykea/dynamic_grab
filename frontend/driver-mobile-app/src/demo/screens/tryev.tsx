import * as ImagePicker from 'expo-image-picker'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Image, Pressable, TextInput, View } from 'react-native'
import { Screen as Page } from '@/components/page'
import { PictureBanner } from '@/demo/components/banner'
import { wayOf, type Way } from '@/lib/nav'
import { useView } from '@/lib/store'
import { Bar } from '@/demo/components/compare'
import { Screen } from '@/demo/components/screen'
import { Bullets, Pill, Segmented, Success } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { Card } from '@/demo/ui/card'
import { Group, Row } from '@/demo/ui/row'
import { Text } from '@/components/text'
import { Asset } from '@/components/asset'
import { offerById } from '@/demo/data/offerData'
import { DemoTag } from '@/demo/ui/tag'
import { keptEV, keptLPG } from '@/demo/data/rides'
import { riel } from '@/demo/data/types'
import { EV_MODELS, type Vehicle } from '@/demo/data/vehicle'
import { useT } from '@/lib/i18n'
import { EvOffers, WayTabs } from '@/screens/ev-offers'
import { RequestTracker, currentOf, inProgress } from '@/screens/loans'
import { nav, useDemo } from '@/demo/store'
import { MOCK } from '@/data/sample'
import { cn } from '@/lib/utils'

/* ---------- The charging offer ---------- */
export function OfferScreen() {
  const { interest, addInterest, ev, setLayers, discount } = useDemo()
  const { t } = useT()
  const o = offerById('charge')
  return (
    <Screen title={o.title} back>
      <PictureBanner name="charging" still />
      <Bullets items={[t('{p}% off at partner stations', { p: discount }), ...o.points.slice(1)]} />
      {ev ? (
        <Button
          icon="pin"
          label={o.cta}
          onPress={() => {
            setLayers((l) => ({ ...l, charge: true }))
            nav.reset('home')
          }}
        />
      ) : interest.includes(o.id) ? (
        <Card className="gap-1 bg-primary-soft">
          <Text weight="bold">✓ Interest registered</Text>
          <Text className="text-muted">You get this price once you drive an EV.</Text>
        </Card>
      ) : (
        <Button label="I want this" onPress={() => addInterest(o.id)} />
      )}
    </Screen>
  )
}

/* ---------- Pay-check after a completed trip ---------- */
export function Paycheck() {
  const { t } = useT()
  const { ev, lastRide: ride } = useDemo()
  const lpg = keptLPG(ride)
  const evKept = keptEV(ride)
  return (
    <Screen footer={<Button variant="dark" label="Back to map" onPress={() => nav.reset('home')} />}>
      <View className="items-center gap-2 rounded-3xl bg-primary p-6">
        <Asset name="money" size={68} />
        <Text className="text-center text-white">Trip completed · You earned</Text>
        <Text weight="bold" className="text-4xl text-white">
          {riel(ev ? evKept : lpg)}
        </Text>
      </View>
      <Card className="gap-3">
        <View className="flex-row justify-between">
          <Text weight="semibold">{ev ? 'Saved vs LPG' : 'With an EV'}</Text>
          <Text weight="bold" className="text-primary">{`+${riel(evKept - lpg)}`}</Text>
        </View>
        {ev ? (
          <Text className="text-muted">{`${t('Energy for this trip:')} ${riel(ride.charge)} ${t('instead of')} ${riel(ride.lpg)}`}</Text>
        ) : (
          <>
            <Bar label="LPG" value={lpg} max={evKept} />
            <Bar label="EV" value={evKept} max={evKept} ev />
            <Text className="text-muted">Rent an EV or get a loan</Text>
            <Button variant="soft" icon="bolt" label="Try out EV" onPress={() => nav.push('tryev')} />
          </>
        )}
      </Card>
    </Screen>
  )
}

/* ---------- Try out EV ---------- */
function Register({ vehicle, onSubmit }: { vehicle: Vehicle; onSubmit: (v: Vehicle) => void }) {
  const { t } = useT()
  const [kind, setKind] = useState<keyof typeof EV_MODELS>('EV tuk-tuk')
  const [model, setModel] = useState('')
  const [plate, setPlate] = useState('')
  const [doc, setDoc] = useState('')
  const pick = async (camera: boolean) => {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return
    const run = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync
    const result = await run({ mediaTypes: ['images'], quality: 0.6 })
    if (!result.canceled) setDoc(result.assets[0].uri)
  }
  const ok = !!model && plate.trim().length >= 4 && !!doc
  return (
    <>
      <Text className="text-sm text-muted">Current vehicle on your profile</Text>
      <Group>
        <Row icon="car" tone="grey" title={vehicle.kind} sub={`${t(vehicle.model)} · ${vehicle.plate}`} right={<Pill label="Will be replaced" tone="grey" />} />
      </Group>
      <Text className="text-sm text-muted">Your EV</Text>
      <Segmented
        items={['EV tuk-tuk', 'EV motorbike']}
        value={kind}
        onChange={(k) => {
          setKind(k as keyof typeof EV_MODELS)
          setModel('')
        }}
      />
      <Text className="text-sm text-muted">Brand and model</Text>
      {EV_MODELS[kind].map((m) => (
        <Pressable
          key={m}
          accessibilityRole="radio"
          accessibilityState={{ checked: model === m }}
          onPress={() => setModel(m)}
          className={cn('min-h-12 justify-center rounded-2xl border px-4', model === m ? 'border-primary bg-primary-soft' : 'border-line')}
        >
          <Text weight={model === m ? 'semibold' : 'regular'}>{m}</Text>
        </Pressable>
      ))}
      <Text className="text-sm text-muted">Plate number</Text>
      <TextInput
        className="min-h-12 rounded-2xl border border-line px-4 text-lg text-ink"
        placeholder={t('e.g. 2AB-1234')}
        autoCapitalize="characters"
        value={plate}
        onChangeText={(v) => setPlate(v.toUpperCase())}
      />
      <Text className="text-sm text-muted">Photo of vehicle registration card</Text>
      {doc ? <Image source={{ uri: doc }} className="h-40 w-full rounded-2xl" resizeMode="cover" /> : null}
      <View className="flex-row gap-2">
        <Button variant="outline" className="flex-1" label="Take photo" onPress={() => pick(true)} />
        <Button variant="outline" className="flex-1" label="Choose photo" onPress={() => pick(false)} />
      </View>
      <Text className="text-xs text-muted">Grab uses this photo only to check your vehicle.</Text>
      <Button label="Submit my EV" disabled={!ok} onPress={() => onSubmit({ kind, model, plate: plate.trim(), status: 'review' })} />
    </>
  )
}

export function TryEV() {
  const { t } = useT()
  const { vehicle, setVehicle, tryStep: step, setTryStep: setStep, discount } = useDemo()
  const { requests } = useView()
  // The tab is in the address, so every link opens the right one. Without it: loans first
  const way: Way = useLocalSearchParams<{ way?: string }>().way === 'rent' ? 'rent' : 'loan'
  const setWay = (w: Way) => router.setParams({ way: w })
  // The driver's own EV is only shown to be added; asking for one is real
  const demo = step === 'register' || step === 'done'

  // A request only takes the place of the offers on its own tab. The other tab stays open to look around
  const mine = currentOf(requests)
  const waiting = inProgress(mine) ? mine : null
  const here = requests.filter((r) => wayOf(r.plan) === way && (r === mine || r.repayment))
  const taken = here.some((r) => r.stage === 'active') // a waiting request does not hide the offers
  const back = () => (demo ? setStep('ways') : nav.pop())
  const title = { ways: 'Try out EV', register: 'Add your EV', done: 'EV submitted' }[step]

  return (
    <Page title={title} onBack={back} right={demo || MOCK ? <DemoTag /> : undefined}>
      {step === 'ways' && (
        <>
          <WayTabs value={way} onChange={setWay} mark={waiting ? wayOf(waiting.plan) : undefined} />
          {waiting && wayOf(waiting.plan) !== way && (
            <Group>
              <Row icon="bank" title={t('You already asked {p}', { p: waiting.partner })} sub="You can look here, but only one request at a time." onPress={() => setWay(wayOf(waiting.plan))} />
            </Group>
          )}
          {here.map((r) => (
            <RequestTracker key={r.id} r={r} onWay={setWay} />
          ))}
          {!taken && (
            <>
              <EvOffers way={way} />
              <Text className="text-center text-sm text-muted">Nothing is sent until you apply.</Text>
            </>
          )}
        </>
      )}
      {step === 'register' && (
        <Register
          vehicle={vehicle}
          onSubmit={(v) => {
            setVehicle(v)
            setStep('done')
          }}
        />
      )}
      {step === 'done' && (
        <>
          <View className="items-center gap-2">
            <Success big />
            <Text weight="bold" className="text-center text-xl">
              {"Thanks! We're checking your EV"}
            </Text>
            <Text className="text-muted">{`${t(vehicle.kind)} · ${t(vehicle.model)} · ${vehicle.plate}`}</Text>
            <Pill label="In review · 1–2 days" />
          </View>
          <Card className="gap-2">
            <Text className="text-muted">After approval you get</Text>
            <Bullets items={[t('{p}% off at partner charging stations', { p: discount }), 'EV badge shown to passengers', 'EV-only incentives']} />
          </Card>
          <Button
            label="Back to Home"
            onPress={() => {
              setStep('ways')
              nav.reset('home')
            }}
          />
        </>
      )}
    </Page>
  )
}
