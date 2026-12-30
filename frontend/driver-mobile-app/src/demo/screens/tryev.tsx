import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Pressable, TextInput, View } from 'react-native'
import { Screen as Page } from '@/components/page'
import { PictureBanner } from '@/demo/components/banner'
import { useView } from '@/lib/store'
import { Bar } from '@/demo/components/compare'
import { Screen } from '@/demo/components/screen'
import { Bullets, Pill, Segmented, Success } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { Card } from '@/demo/ui/card'
import { Group, Row } from '@/demo/ui/row'
import { Text } from '@/components/text'
import { Asset } from '@/components/asset'
import { Icon } from '@/components/icon'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { offerById } from '@/demo/data/offerData'
import { DemoTag } from '@/demo/ui/tag'
import { keptEV, keptLPG } from '@/demo/data/rides'
import { riel } from '@/demo/data/types'
import { EV_MODELS, type Vehicle } from '@/demo/data/vehicle'
import { useT } from '@/lib/i18n'
import { EvOffers } from '@/screens/ev-offers'
import { Logo } from '@/components/logo'
import { usd2 } from '@/data/loans'
import type { Request } from '@/lib/api'
import { nav as goTo } from '@/lib/nav'
import { PLAN_TITLE, SAY, currentOf } from '@/screens/loans'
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

/** The green top of Try out EV: back, title, language, a greeting and a bar that opens the assistant. */
function Hero({ name, onBack }: { name: string; onBack: () => void }) {
  const { t, lang, setLang } = useT()
  const { top } = useSafeAreaInsets()
  return (
    <View style={{ backgroundColor: '#0B7A45', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, paddingTop: top + 8, paddingBottom: 20, paddingHorizontal: 16, gap: 18 }}>
      <View className="min-h-12 flex-row items-center gap-2">
        <Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={onBack} className="h-11 w-11 items-center justify-center rounded-full active:opacity-70">
          <Icon name="back" size={24} color="#fff" />
        </Pressable>
        <Asset name="tuktuk" size={32} />
        <Text weight="bold" className="flex-1 text-lg" style={{ color: '#fff' }} numberOfLines={1}>
          {t('Try out EV')}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Switch language / ប្តូរភាសា" onPress={() => setLang(lang === 'km' ? 'en' : 'km')} className="min-h-11 justify-center rounded-full px-4 active:opacity-70" style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' }}>
          <Text weight="semibold" className="text-sm" style={{ color: '#fff' }}>
            {lang === 'km' ? 'EN' : 'ខ្មែរ'}
          </Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="link" onPress={() => nav.push('assistant')} className="active:opacity-80">
        <Text weight="bold" style={{ color: '#fff', fontSize: 26, lineHeight: 38 }}>
          {t('Hi {n}. Click here to see which plan fits you.', { n: name })}
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Ask, or tap a card below')} onPress={() => nav.push('assistant')} className="min-h-14 flex-row items-center rounded-full bg-white pl-5 pr-1.5 active:opacity-90" style={{ gap: 8 }}>
        <Text className="flex-1 text-muted" numberOfLines={1}>
          {t('Ask, or tap a card below')}
        </Text>
        <View className="items-center justify-center rounded-full" style={{ width: 44, height: 44, backgroundColor: '#17261d' }}>
          <Icon name="sparkle" size={22} color="#fff" />
        </View>
      </Pressable>
    </View>
  )
}

/** A slim line for a request: who, where it is, when it was sent. The full steps are one tap away. */
function RequestStrip({ r }: { r: Request }) {
  const { t, date } = useT()
  const behind = r.repayment?.behind ?? 0
  const bad = r.stage === 'declined' || r.stage === 'stopped' || behind > 0
  const done = (r.stage === 'active' || r.stage === 'returned') && behind === 0
  const dot = bad ? '#C0392B' : done ? '#0B7A45' : '#C98A1B'
  const say = behind > 0 ? t('{amt} to pay now', { amt: usd2(behind) }) : t(SAY[r.stage], { p: r.partner, maker: r.maker })
  return (
    <Pressable accessibilityRole="button" onPress={() => goTo.status(r.id)} className="flex-row items-center gap-2.5 rounded-xl px-3 py-2 active:opacity-80" style={{ backgroundColor: bad ? '#FBEAE7' : done ? '#E8F3EC' : '#FBF1DC', minHeight: 48 }}>
      <Logo id={r.bankId ?? r.makerId} name={r.partner} size={28} />
      <View className="flex-1">
        <Text weight="semibold" className="text-sm" numberOfLines={1}>
          {`${t(PLAN_TITLE[r.plan])} · ${r.partner}`}
        </Text>
        <Text className="text-xs text-muted" numberOfLines={1}>
          {`${say} · ${date(r.sentAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
        </Text>
      </View>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: dot }} />
      <Icon name="chevron" size={18} color="#66756c" />
    </Pressable>
  )
}

export function TryEV() {
  const { t } = useT()
  const { vehicle, setVehicle, tryStep: step, setTryStep: setStep, discount } = useDemo()
  const { requests, profile } = useView()
  // Loans and rentals are on one page: each package says which it is
  const demo = step === 'register' || step === 'done'
  const mine = currentOf(requests)
  const here = requests.filter((r) => r === mine || r.repayment)
  const taken = here.some((r) => r.stage === 'active') // a waiting request does not hide the offers
  const back = () => (demo ? setStep('ways') : nav.pop())
  const title = { ways: 'Try out EV', register: 'Add your EV', done: 'EV submitted' }[step]

  return (
    <Page title={title} onBack={back} right={demo || MOCK ? <DemoTag /> : undefined} hero={step === 'ways' ? <Hero name={profile.name.split(' ')[0]} onBack={back} /> : undefined}>
      {step === 'ways' && (
        <>
          <View style={{ height: 10 }} />
          {here.map((r) => (
            <RequestStrip key={r.id} r={r} />
          ))}
          {!taken && (
            <>
              <EvOffers />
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
