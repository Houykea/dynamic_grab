import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { Icon } from '@/components/icon'
import { Screen } from '@/demo/components/screen'
import { Pill, Success } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { Card } from '@/demo/ui/card'
import { Group, Row } from '@/demo/ui/row'
import { Text } from '@/components/text'
import { Asset } from '@/components/asset'
import {
  DEMO_CHARGER,
  DEMO_KWH,
  GRAB_DRIVER_ID,
  NETWORKS,
  UC_ACCOUNT_ID,
  UC_PHONE,
  UC_PHONE_MASKED,
  UC_PRICE,
  costOf,
  rate,
  networkOf,
  savedOf,
  type ChargeSession,
} from '@/demo/data/chargeData'
import { nowTime } from '@/demo/data/rides'
import { riel } from '@/demo/data/types'
import { useT } from '@/lib/i18n'
import { nav, useDemo } from '@/demo/store'

const EV_BATTERY = 64 // %, made up

/* ---------- Charging ---------- */
export function ChargingScreen() {
  const { t } = useT()
  const { charge: c, chargingIncluded, grabPrice, discount, linkNetwork } = useDemo()
  const net = networkOf(c.network).name

  if (chargingIncluded)
    return (
      <Screen title="Charging" back>
        <View className="items-center gap-2 rounded-3xl bg-primary-soft p-6">
          <Asset name="plug" size={64} />
          <Text weight="bold" className="text-center text-xl">
            Charging included in your rent
          </Text>
          <Text className="text-center text-muted">You pay nothing extra at partner stations.</Text>
        </View>
        <Button icon="pin" label="Find a station" onPress={() => nav.reset('home')} />
      </Screen>
    )

  if (!c.linked)
    return (
      <Screen title="Charging" back>
        <View className="items-center gap-1 rounded-3xl bg-primary-soft p-6">
          <Asset name="plug" size={64} />
          <Text className="text-center text-muted">Grab driver price for charging</Text>
          <Text weight="bold" className="text-4xl text-primary">
            {rate(grabPrice)}
          </Text>
          <Text>{`${rate(UC_PRICE)} → ${t('per kWh · {p}% off', { p: discount })}`}</Text>
        </View>
        <Text weight="bold">Choose a charging network to link</Text>
        {NETWORKS.map((n) => (
          <Card key={n.id} className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-uc">
              <Text weight="bold" className="text-white">
                {n.account}
              </Text>
            </View>
            <View className="flex-1">
              <Text weight="semibold">{n.name}</Text>
              <Text className="text-sm text-muted">{n.note}</Text>
            </View>
            <Button variant="outline" icon="link" label="Link" onPress={() => linkNetwork(n.id)} />
          </Card>
        ))}
        <Text className="text-center text-sm text-muted">You log in on the network's own page. Grab never sees your password.</Text>
        <Text className="text-center text-xs text-muted">No account? You can create one on the next step.</Text>
        <Button variant="outline" icon="battery" label="Swap and socket places" onPress={() => nav.push('places')} />
      </Screen>
    )

  return (
    <Screen title="Charging" back>
      <Group>
        <Row icon="link" title={t('{net} linked ✓', { net })} sub={`${t('You pay')} ${rate(grabPrice)}/kWh`} />
      </Group>
      <Card className="gap-2">
        <Text className="text-muted">{t('{net} balance', { net })}</Text>
        <Text weight="bold" className="text-3xl">
          {riel(c.balance)}
        </Text>
        <Button icon="plus" label="Top up from earnings" onPress={() => nav.push('ucadd')} />
      </Card>
      {c.sessions.length > 0 && (
        <>
          <Text weight="bold">Recent charges</Text>
          <Group>
            {c.sessions.map((s, i) => (
              <Row
                key={i}
                icon="bolt"
                title={s.place}
                sub={`${s.time} · ${s.kwh.toFixed(1)} kWh`}
                right={
                  <View className="items-end">
                    <Text weight="bold">{riel(s.paid)}</Text>
                    {s.saved > 0 && <Text className="text-xs text-primary">{`${t('Saved')} ${riel(s.saved)}`}</Text>}
                  </View>
                }
              />
            ))}
          </Group>
        </>
      )}
      <Button variant="outline" icon="pin" label="Find a station" onPress={() => nav.reset('home')} />
      <Button variant="outline" icon="battery" label="Swap and socket places" onPress={() => nav.push('places')} />
      <Button variant="outline" icon="bolt" label={t('Start charging in {net}', { net })} onPress={() => nav.push('ucapp')} />
    </Screen>
  )
}

/* ---------- Charge+ side: account linking (made up, nothing leaves the phone) ---------- */
type LinkStep = 'login' | 'otp' | 'consent' | 'return'

export function UCLink() {
  const { t } = useT()
  const { onLinked, grabPrice, charge } = useDemo()
  const net = networkOf(charge.network).name
  const [step, setStep] = useState<LinkStep>('login')
  const [phone, setPhone] = useState(UC_PHONE.replace('+855 ', ''))
  const [code, setCode] = useState('')

  useEffect(() => {
    if (step !== 'return') return
    const id = setTimeout(onLinked, 1200)
    return () => clearTimeout(id)
  }, [step, onLinked])

  return (
    <Screen partner title={net} back>
      {step === 'login' && (
        <>
          <Text weight="bold" className="text-xl">
            Log in to link with Grab Driver
          </Text>
          <Text className="text-sm text-muted">Phone number</Text>
          <View className="min-h-12 flex-row items-center gap-2 rounded-2xl border border-line px-4">
            <Text>🇰🇭 +855</Text>
            <TextInput className="flex-1 text-lg text-ink" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
          </View>
          <Button variant="uc" label="Send code" disabled={phone.replace(/\D/g, '').length < 8} onPress={() => setStep('otp')} />
          <Pressable className="min-h-12 items-center justify-center" onPress={() => setStep('otp')}>
            <Text className="text-uc">{t('New to {net}? Create account', { net })}</Text>
          </Pressable>
        </>
      )}
      {step === 'otp' && (
        <>
          <Text weight="bold" className="text-xl">
            Enter the 6-digit code
          </Text>
          <Text className="text-muted">{`${t('Sent by SMS to +855')} ${phone}`}</Text>
          <TextInput
            className="min-h-14 rounded-2xl border border-line text-center text-2xl text-ink"
            keyboardType="number-pad"
            maxLength={6}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
            placeholder="••••••"
          />
          <Button variant="outline" label="Paste code from SMS" onPress={() => setCode('123456')} />
          <Button variant="uc" label="Continue" disabled={code.length !== 6} onPress={() => setStep('consent')} />
        </>
      )}
      {step === 'consent' && (
        <>
          <Text weight="bold" className="text-center text-xl">
            Grab Driver wants to link your account
          </Text>
          <Text className="text-center text-muted">{`${UC_PHONE_MASKED} · ${UC_ACCOUNT_ID}`}</Text>
          <Card className="gap-2">
            <Text weight="bold">Grab can</Text>
            <Text>{`✓ ${t('Mark you as a Grab EV driver (')}${GRAB_DRIVER_ID})`}</Text>
            <Text>{`✓ ${t('Give you the Grab price:')} ${rate(grabPrice)}/kWh`}</Text>
            <Text>{`✓ ${t('Add money from your earnings, only when you tap')}`}</Text>
            <Text weight="bold">{"Grab can't"}</Text>
            <Text>{`✕ ${t('See your password or code')}`}</Text>
            <Text>{`✕ ${t('Charge you without asking')}`}</Text>
          </Card>
          <Button variant="uc" label="Allow" onPress={() => setStep('return')} />
          <Button variant="outline" label="Cancel" onPress={nav.pop} />
        </>
      )}
      {step === 'return' && (
        <View className="items-center gap-4 pt-10">
          <ActivityIndicator size="large" color="#155EEF" />
          <Text weight="bold">Linked. Going back to Grab…</Text>
        </View>
      )}
    </Screen>
  )
}

/* ---------- Charge+ app at the charger: home → scan → charging → receipt ---------- */
type UCStep = 'home' | 'scan' | 'ready' | 'charging' | 'receipt'

const RING = 2 * Math.PI * 52

export function UCApp() {
  const { t } = useT()
  const { charge: c, chargePlace: place, onPaid, addToCharge, grabPrice, discount } = useDemo()
  const [step, setStep] = useState<UCStep>('home')
  const [kwh, setKwh] = useState(0)
  const [done, setDone] = useState<ChargeSession | null>(null)
  const finished = useRef(false)
  const need = costOf(DEMO_KWH, c.linked, grabPrice)
  const low = c.balance < need
  const price = c.linked ? grabPrice : UC_PRICE
  const battery = Math.round(EV_BATTERY + (kwh / DEMO_KWH) * 30)

  // The scanner "finds" the QR code after a moment (no camera in the demo)
  useEffect(() => {
    if (step !== 'scan') return
    const id = setTimeout(() => setStep('ready'), 1400)
    return () => clearTimeout(id)
  }, [step])

  // kWh climbs to DEMO_KWH, sped up for the demo
  useEffect(() => {
    if (step !== 'charging') return
    const id = setInterval(() => setKwh((k) => Math.min(DEMO_KWH, k + 0.25)), 150)
    return () => clearInterval(id)
  }, [step])

  const finish = () => {
    if (finished.current) return
    finished.current = true
    const k = Math.max(0.1, kwh)
    const s: ChargeSession = { place, time: 'Today ' + nowTime(), kwh: k, paid: costOf(k, c.linked, grabPrice), saved: c.linked ? savedOf(k, grabPrice) : 0 }
    setDone(s)
    onPaid(s)
    setStep('receipt')
  }

  useEffect(() => {
    if (step !== 'charging' || kwh < DEMO_KWH) return
    const id = setTimeout(finish, 400)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kwh, step])

  const priceCard = (label: string, title?: string) => (
    <Card className="flex-row items-center gap-3">
      <View className="flex-1">
        <Text className="text-muted">{label}</Text>
        {title && <Text weight="semibold">{title}</Text>}
      </View>
      <View className="items-end">
        {c.linked && <Text className="text-xs text-muted line-through">{rate(UC_PRICE)}</Text>}
        <Text weight="bold" className="text-xl text-uc">{`${rate(price)}/kWh`}</Text>
      </View>
    </Card>
  )

  return (
    <Screen partner title={networkOf(c.network).name} back right={c.linked ? <Pill label="Grab driver" /> : undefined}>
      {step === 'home' && (
        <>
          <Card className="gap-2">
            <Text className="text-muted">Balance</Text>
            <Text weight="bold" className="text-3xl">
              {riel(c.balance)}
            </Text>
            {c.linked ? (
              <Button variant="outline" label="Add from Grab earnings" onPress={() => nav.push('ucadd')} />
            ) : (
              <Button variant="outline" label="Top up ៛20,000 with ABA" onPress={() => addToCharge(20000)} />
            )}
          </Card>
          {priceCard("You're at", place)}
          {!c.linked && <Button variant="soft" label={`${t('Drive for Grab? Link in Grab Driver and pay')} ${rate(grabPrice)} →`} onPress={() => nav.push('charging')} />}
          {low && <Text className="text-danger">{`${t('Add at least')} ${riel(need)} ${t('to charge')} ${DEMO_KWH} kWh.`}</Text>}
          <Button variant="uc" icon="scan" label="Scan charger" disabled={low} onPress={() => setStep('scan')} />
        </>
      )}
      {step === 'scan' && (
        <View className="h-80 items-center justify-center gap-4 rounded-3xl bg-ink">
          <Icon name="scan" size={140} color="#fff" />
          <Text className="px-4 text-center text-white">Point at the QR code on the charger</Text>
        </View>
      )}
      {step === 'ready' && (
        <>
          <Card className="gap-1">
            <Text className="text-muted">Charger found</Text>
            <Text weight="bold" className="text-2xl">
              {DEMO_CHARGER.id}
            </Text>
            <Text>{`${DEMO_CHARGER.plug} ${t('· ✓ Fits your EV')}`}</Text>
          </Card>
          {priceCard('Price')}
          {c.linked && <Text className="text-center text-sm text-muted">{`${t('Grab driver price applied to')} ${UC_ACCOUNT_ID}`}</Text>}
          <Button variant="uc" label="Start charging" onPress={() => setStep('charging')} />
        </>
      )}
      {step === 'charging' && (
        <>
          <View className="items-center justify-center py-4">
            <Svg width={200} height={200} viewBox="0 0 120 120">
              <Circle cx="60" cy="60" r="52" fill="none" stroke="#E3EAF8" strokeWidth="10" />
              <Circle cx="60" cy="60" r="52" fill="none" stroke="#155EEF" strokeWidth="10" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - battery / 100)} transform="rotate(-90 60 60)" />
            </Svg>
            <View className="absolute items-center">
              <Text weight="bold" className="text-4xl">{`${battery}%`}</Text>
              <Text className="text-muted">{`${kwh.toFixed(1)} kWh`}</Text>
            </View>
          </View>
          <Card className="flex-row justify-between">
            <Text className="text-muted">So far</Text>
            <Text weight="bold">{riel(costOf(kwh, c.linked, grabPrice))}</Text>
          </Card>
          <Button variant="outline" label="Stop charging" onPress={finish} />
        </>
      )}
      {step === 'receipt' && done && (
        <>
          <View className="items-center gap-1">
            <Success big />
            <Text className="text-muted">Paid</Text>
            <Text weight="bold" className="text-4xl">
              {riel(done.paid)}
            </Text>
            {done.saved > 0 && <Pill label={`${t('Saved')} ${riel(done.saved)}`} />}
          </View>
          <Group>
            <Row title="Energy" right={<Text weight="semibold">{`${done.kwh.toFixed(1)} kWh`}</Text>} />
            <Row title="Normal price" right={<Text weight="semibold">{riel(Math.round(done.kwh * UC_PRICE))}</Text>} />
            {done.saved > 0 && <Row title={t('Grab driver {p}%', { p: discount })} right={<Text weight="semibold" className="text-primary">{`-${riel(done.saved)}`}</Text>} />}
            <Row title="Paid from balance" right={<Text weight="bold">{riel(done.paid)}</Text>} />
            <Row title="Balance left" right={<Text weight="semibold">{riel(c.balance)}</Text>} />
          </Group>
          {!c.linked && <Button variant="soft" label={`${t('Link Grab Driver to save')} ${riel(savedOf(done.kwh, grabPrice))} ${t('next time →')}`} onPress={() => nav.push('charging')} />}
          <Button label="Back to Grab Driver" onPress={() => nav.reset(c.linked ? 'charging' : 'home')} />
        </>
      )}
    </Screen>
  )
}
