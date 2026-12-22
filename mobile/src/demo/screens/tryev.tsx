import { useLocalSearchParams } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Pressable, TextInput, View } from 'react-native'
import { Logo } from '@/components/logo'
import { Screen as Page } from '@/components/page'
import { PictureBanner } from '@/demo/components/banner'
import { nav as main } from '@/lib/nav'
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
import type { Way } from '@/demo/data/plans'
import { DemoTag } from '@/demo/ui/tag'
import { keptEV, keptLPG } from '@/demo/data/rides'
import { riel, type OfferId } from '@/demo/data/types'
import { EV_MODELS, type Vehicle } from '@/demo/data/vehicle'
import { useT } from '@/lib/i18n'
import { PLAN_TITLE } from '@/screens/loans'
import { nav, useDemo } from '@/demo/store'
import { cn } from '@/lib/utils'

/* ---------- One offer: what it is, then where to get it ---------- */
export function OfferScreen() {
  const { id } = useLocalSearchParams<{ id: OfferId }>()
  return id === 'charge' ? <ChargeOffer /> : <PartnerOffer way={id === 'loan' ? 'loan' : 'rent'} />
}

function ChargeOffer() {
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

/** Rent or loan. Real: the banks and EV makers here are the ones that work with Grab today. */
function PartnerOffer({ way }: { way: Way }) {
  const o = offerById(way)
  const { products, offers } = useView()
  const partners = way === 'loan' ? products.map((p) => [p.bankId, p.bank]) : offers.filter((x) => x.rent || x.rtb).map((x) => [x.makerId, x.maker])
  const once = [...new Map(partners as [string, string][])]
  return (
    <Page
      title={o.title}
      onBack={nav.pop}
      footer={
        <>
          <Button label={o.cta} onPress={() => main.smartloan(way === 'loan' ? 'bank' : 'maker')} />
          <Button variant="soft" label={way === 'loan' ? 'Other lenders to ask' : 'Other companies to ask'} onPress={() => nav.apply(way)} />
        </>
      }
    >
      <View className="items-center gap-3 rounded-3xl bg-primary p-6">
        <Asset name={way === 'rent' ? 'tuktuk' : 'money'} size={84} />
        <Text weight="bold" className="text-center text-2xl text-white">
          {o.title}
        </Text>
        <Text className="text-center text-white">{o.intro!}</Text>
      </View>
      <Card className="gap-3">
        <Text weight="bold" className="text-lg">
          What you get
        </Text>
        <Bullets items={o.points} />
      </Card>
      {once.length > 0 && (
        <Card className="gap-3">
          <Text weight="bold" className="text-lg">
            {way === 'rent' ? 'EV makers with Grab' : 'Banks with Grab'}
          </Text>
          {once.map(([id, name]) => (
            <View key={id} className="flex-row items-center gap-3">
              <Logo id={id} name={name} size={40} />
              <Text weight="semibold" className="flex-1">
                {name}
              </Text>
            </View>
          ))}
        </Card>
      )}
      <Card className="gap-3">
        <Text weight="bold" className="text-lg">
          How it works
        </Text>
        {o.steps!.map((s, i) => (
          <View key={s} className="flex-row items-center gap-3">
            <View className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
              <Text weight="bold" className="text-primary">
                {String(i + 1)}
              </Text>
            </View>
            <Text className="flex-1">{s}</Text>
          </View>
        ))}
      </Card>
    </Page>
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
const WAYS: { id: OfferId; title: string; price: string; unit: string; sub: string; tag?: string }[] = [
  { id: 'rent', title: 'Rent an EV', price: 'Rent', unit: 'no loan', sub: 'From an EV or rental company', tag: 'Best to start' },
  { id: 'loan', title: 'EV loan', price: 'Buy', unit: 'your own', sub: 'From a bank or microfinance' },
]

function Options() {
  return (
    <>
      <Card className="gap-2 bg-primary-soft">
        <Text weight="bold">Your Grab record helps you qualify</Text>
        <Text className="text-sm text-muted">Banks and EV makers look at your trips, earnings and rating.</Text>
      </Card>
      <Text weight="bold">Pick how you start</Text>
      {WAYS.map((w) => (
        <Pressable key={w.id} onPress={() => nav.offer(w.id)} className="flex-row items-center gap-3 rounded-2xl border border-line p-4 active:opacity-80">
          <View className="flex-1 gap-1">
            <Text weight="semibold">{w.title}</Text>
            {w.tag && <Pill label={w.tag} />}
            <Text className="text-sm text-muted">{w.sub}</Text>
          </View>
          <View className="items-end">
            <Text weight="bold" className="text-lg text-primary">
              {w.price}
            </Text>
            <Text className="text-xs text-muted">{w.unit}</Text>
          </View>
        </Pressable>
      ))}
      <Text className="text-center text-xs text-muted">Nothing is sent until you ask in EV Smart Loan.</Text>
    </>
  )
}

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
  const { vehicle, setVehicle, tryStep: step, setTryStep: setStep, request, discount } = useDemo()
  // The driver's own EV is only shown to be added; asking for one is real
  const demo = step === 'register' || step === 'done'

  const back = () => (step === 'options' || step === 'register' ? setStep('own') : nav.pop())
  const title = { own: 'Try out EV', options: 'Ways to get an EV', register: 'Add your EV', done: 'EV submitted' }[step]

  return (
    <Page title={title} onBack={back} right={demo ? <DemoTag /> : undefined}>
      {request && (step === 'own' || step === 'options') && (
        <Group>
          <Row icon="bolt" title="See my request" sub={`${t(PLAN_TITLE[request.plan])} · ${request.partner}`} onPress={() => main.tab('smartloan')} />
        </Group>
      )}
      {step === 'own' && (
        <>
          <Card className="flex-row items-center gap-3 bg-primary-soft">
            <Asset name="tuktuk" size={60} />
            <Text className="flex-1">{"See how you can get an EV. Nothing is sent until you ask."}</Text>
          </Card>
          <Text weight="bold" className="text-xl">
            Do you already have an EV?
          </Text>
          <Group>
            <Row icon="car" tone="grey" title="No, not yet" sub="See ways to get one" onPress={() => setStep('options')} />
            <Row icon="bolt" title="Yes, I have one" sub="Add it to your profile" onPress={() => setStep('register')} />
          </Group>
        </>
      )}
      {step === 'options' && <Options />}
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
          <Button label="Back to Home" onPress={() => nav.reset('home')} />
        </>
      )}
    </Page>
  )
}
