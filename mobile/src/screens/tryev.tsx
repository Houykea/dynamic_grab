import { useLocalSearchParams } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { useEffect, useState } from 'react'
import { Image, Pressable, TextInput, View } from 'react-native'
import { BannerImg } from '@/components/banner'
import { Bar } from '@/components/compare'
import { Screen } from '@/components/screen'
import { Bullets, Pill, Segmented, Success } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Group, Row } from '@/components/ui/row'
import { Text } from '@/components/ui/text'
import { Asset } from '@/components/asset'
import { offerById } from '@/data/offerData'
import { PARTNERS, livePartners } from '@/data/partners'
import { PLANS, type Way } from '@/data/plans'
import { Badge } from './apply'
import { keptEV, keptLPG } from '@/data/rides'
import { riel, type OfferId } from '@/data/types'
import { EV_MODELS, type Vehicle } from '@/data/vehicle'
import { useT } from '@/lib/i18n'
import { nav, useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'

/* ---------- Offer detail: captures interest ---------- */
export function OfferScreen() {
  const { id } = useLocalSearchParams<{ id: OfferId }>()
  const { interest, addInterest, ev, setLayers, discount } = useDriver()
  const { t } = useT()
  const o = offerById(id ?? 'rent')
  // Rent and loan open their list of partners; charging has none
  const way = o.id === 'charge' ? null : o.id
  if (way) return <PartnerOffer way={way} />
  return (
    <Screen title={o.title} back>
      <BannerImg src={o.img} alt={o.alt} />
      <Bullets items={o.id === 'charge' ? [t('{p}% off at partner stations', { p: discount }), ...o.points.slice(1)] : o.points} />
      {way ? (
        <Button label={o.cta} onPress={() => nav.apply(way)} />
      ) : o.id === 'charge' && ev ? (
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
          <Text className="text-muted">{o.done}</Text>
        </Card>
      ) : (
        <Button label={o.cta} onPress={() => addInterest(o.id)} />
      )}
    </Screen>
  )
}

/** Rent or loan: what the driver gets and which partners offer it. Grab connects; the partner sets the terms. */
function PartnerOffer({ way }: { way: Way }) {
  const o = offerById(way)
  const { settings } = useDriver()
  return (
    <Screen title={o.title} back footer={<Button label={o.cta} onPress={() => nav.apply(way)} />}>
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
      <Card className="gap-3">
        <Text weight="bold" className="text-lg">
          {way === 'rent' ? 'Rental partners' : 'Lending partners'}
        </Text>
        {livePartners(PARTNERS[way], settings).map((p) => (
          <Pressable key={p.id} accessibilityRole="button" onPress={() => nav.partner(p.id)} className="flex-row items-center gap-3 active:opacity-80">
            <Badge p={p} size={40} />
            <View className="flex-1">
              <Text weight="semibold">{p.name}</Text>
              <Text className="text-sm text-muted">{p.kind}</Text>
            </View>
            <Text className="text-muted">›</Text>
          </Pressable>
        ))}
        <Text className="text-sm text-muted">Each partner sets its own price and terms. You agree them with the partner directly.</Text>
      </Card>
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
    </Screen>
  )
}

/* ---------- Pay-check after a completed trip ---------- */
export function Paycheck() {
  const { t } = useT()
  const { ev, lastRide: ride } = useDriver()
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
            <Text className="text-muted">Rent an EV or get a loan from a partner</Text>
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
        <Text className="text-sm text-muted">Get an income report to show the partner</Text>
        <Bullets items={['2+ years driving with Grab', 'Rating 5.0 · 100% completion']} />
      </Card>
      <Text weight="bold">Pick how you start</Text>
      {WAYS.map((w) => (
        <Pressable key={w.id} onPress={() => nav.apply(w.id as 'rent' | 'loan')} className="flex-row items-center gap-3 rounded-2xl border border-line p-4 active:opacity-80">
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
      <Text className="text-center text-xs text-muted">You contact the partner directly. Grab gives you an income report to show them.</Text>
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
  const { vehicle, setVehicle, tryStep: step, setTryStep: setStep, saveLead, approveEV, journey, discount, tools } = useDriver()

  // Interest is recorded on entry, even if the driver stops here
  useEffect(() => {
    saveLead()
  }, [saveLead])

  const back = () => (step === 'options' || step === 'register' ? setStep('own') : nav.pop())
  const title = { own: 'Try out EV', options: 'Ways to get an EV', register: 'Add your EV', done: 'EV submitted' }[step]

  return (
    <Screen title={title} back={back}>
      {journey && (step === 'own' || step === 'options') && (
        <Group>
          <Row icon="bolt" title="View my plan" sub={PLANS[journey.way][0]} onPress={() => nav.apply(journey.way)} />
        </Group>
      )}
      {step === 'own' && (
        <>
          <Card className="flex-row items-center gap-3 bg-primary-soft">
            <Asset name="tuktuk" size={60} />
            <Text className="flex-1">{"You're on the list. Grab will contact you about EV offers."}</Text>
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
          {tools && <Button variant="outline" label="Approve my EV now" onPress={approveEV} />}
        </>
      )}
    </Screen>
  )
}
