// Sign in, sign up, and what the loan and rental pages show until Grab has checked the account.
import { useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Glass, GlassBackdrop } from '@/components/glass'
import { BigButton, Fact, Field, GREEN, GlassTabs, LangToggle, Problem, Screen, Section } from '@/components/page'
import { Road } from '@/components/road'
import { Text } from '@/components/text'
import type { Vehicle } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav, type Way } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'

export const VEHICLES: [Vehicle, string][] = [
  ['tuktuk', 'Tuk-tuk'],
  ['moto', 'Moto'],
  ['car', 'Car'],
]

/** Runs a form: one send at a time, and the reason when it does not work. */
export function useSend() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const send = async (work: () => Promise<unknown>) => {
    if (busy) return false
    setBusy(true)
    setProblem('')
    try {
      await work()
      return true
    } catch (e) {
      setProblem((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, problem, send }
}

export function Loading() {
  const { offline, look } = useDriver()
  return (
    <View className="flex-1 items-center justify-center gap-4 p-8">
      <GlassBackdrop />
      {offline ? (
        <>
          <Text weight="bold" className="text-center text-lg">
            No connection. Check your internet and try again.
          </Text>
          <View className="w-full max-w-xs">
            <BigButton label="Try again" onPress={look} />
          </View>
        </>
      ) : (
        <ActivityIndicator size="large" color={GREEN} />
      )}
    </View>
  )
}

function Hero({ title, text }: { title: string; text: string }) {
  return (
    <View className="flex-row items-center gap-2 overflow-hidden p-5" style={{ borderRadius: 26, backgroundColor: GREEN }}>
      <View className="flex-1 gap-1">
        <Text weight="bold" className="text-2xl leading-8" style={{ color: '#fff' }}>
          {title}
        </Text>
        <Text style={{ color: 'rgba(255, 255, 255, 0.9)' }}>{text}</Text>
      </View>
      <Asset name="tuktuk" size={92} />
    </View>
  )
}

/** Phone number and password: for drivers who made their account before the SMS code. */
export function SignInForm({ onNew }: { onNew: () => void }) {
  const { signIn } = useDriver()
  const { busy, problem, send } = useSend()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [forgot, setForgot] = useState(false)
  const ready = !!phone.trim() && !!password
  const go = () => ready && send(() => signIn(phone, password))
  return (
    <Screen title="GrabEV Driver" right={<LangToggle />}>
      <Section title="Sign in">
        <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="012 345 678" onSubmitEditing={go} />
        <Field label="Password" value={password} onChangeText={setPassword} secret autoComplete="current-password" onSubmitEditing={go} />
        {!!problem && <Problem text={problem} />}
        <BigButton label={busy ? 'Signing in…' : 'Sign in'} disabled={!ready || busy} onPress={go} />
        <Pressable accessibilityRole="button" onPress={() => setForgot(!forgot)} className="min-h-11 items-center justify-center">
          <Text weight="semibold" className="text-primary">
            Forgot your password?
          </Text>
        </Pressable>
        {forgot && <Text className="text-center text-sm text-muted">Call or visit Grab. They give you a new password.</Text>}
      </Section>
      <Glass style={{ padding: 16, gap: 10 }}>
        <Text weight="semibold" className="text-center">
          New here?
        </Text>
        <BigButton outline label="Create an account" onPress={onNew} />
      </Glass>
    </Screen>
  )
}

type Details = { name: string; area: string; vehicle: Vehicle }

/** The part of the form Grab checks: the same for a new sign-up and a corrected one. */
function DetailFields({ value, onChange }: { value: Details; onChange: (d: Details) => void }) {
  const { t } = useT()
  const set = (part: Partial<Details>) => onChange({ ...value, ...part })
  return (
    <>
      <Field label="Full name" hint="As on your ID card" value={value.name} onChangeText={(name) => set({ name })} autoCapitalize="words" autoComplete="name" maxLength={120} />
      <Field label="Where you drive" value={value.area} onChangeText={(area) => set({ area })} autoCapitalize="words" placeholder={t('For example Toul Kork')} maxLength={120} />
      <View className="gap-1.5">
        <Text weight="semibold">What you drive today</Text>
        <GlassTabs items={VEHICLES.map(([, l]) => t(l))} value={t(VEHICLES.find(([v]) => v === value.vehicle)![1])} onChange={(l) => set({ vehicle: VEHICLES.find(([, x]) => t(x) === l)![0] })} />
      </View>
    </>
  )
}
const complete = (d: Details) => !!(d.name.trim() && d.area.trim())

/** Loans and rentals are only for a driver Grab has checked. The page moves on by itself when Grab is done. */
export function CheckedOnly({ way, children }: { way?: Way; children: ReactNode }) {
  return useView().record ? children : <Waiting way={way} />
}

const pageTitle = (way?: Way) => (way === 'loan' ? 'EV loan' : way === 'rent' ? 'Rent an EV' : 'Try out EV')

/** A driver who has not asked yet: what Grab looks at, why, and the one button that asks. */
function Ask({ way }: { way?: Way }) {
  const { ask } = useDriver()
  const { busy, problem, send } = useSend()
  return (
    <Screen title={pageTitle(way)} onBack={nav.back} right={<LangToggle />}>
      {way ? (
        <Road way={way} title={way === 'loan' ? 'Buy your EV with a loan' : 'Rent, with no loan'} text={way === 'loan' ? 'A bank pays for it. You pay the bank back a little each day.' : 'You pay the EV maker for each day.'} />
      ) : (
        <Hero title="Get your own EV" text="Loans and rentals for Grab drivers. You pay a little each day." />
      )}
      <Section title="First, Grab checks you">
        <Text>Banks and EV makers want to know that you can pay. Your work with Grab shows it, so you do not need a credit history.</Text>
        {(
          [
            ['calendar', 'How long you drive with Grab'],
            ['tuktuk', 'Your trips and your rating'],
            ['money', 'What you earn each month'],
          ] as const
        ).map(([pic, text]) => (
          <View key={text} className="flex-row items-center gap-3">
            <Asset name={pic} size={40} />
            <Text weight="semibold" className="flex-1">
              {text}
            </Text>
          </View>
        ))}
        {!!problem && <Problem text={problem} />}
        <BigButton label={busy ? 'Sending…' : 'Ask Grab to check me'} disabled={busy} onPress={() => send(ask)} />
        <Text className="text-center text-sm text-muted">It is free. You do not have to take a loan. Banks see nothing until you apply.</Text>
      </Section>
    </Screen>
  )
}

function Waiting({ way }: { way?: Way }) {
  const { view, resend } = useDriver()
  const p = view!.profile
  const { busy, problem, send } = useSend()
  const [d, setD] = useState<Details>({ name: p.name, area: p.area, vehicle: p.vehicle })
  if (p.status === 'new') return <Ask way={way} />
  if (p.status === 'sent_back')
    return (
      <Screen title="Check your details" onBack={nav.back} right={<LangToggle />}>
        <View className="gap-1 p-4" style={{ borderRadius: 24, backgroundColor: '#FFF4E0' }}>
          <Text weight="bold">Grab sent this back to you</Text>
          <Text>{p.note}</Text>
        </View>
        <Section title="About you">
          <DetailFields value={d} onChange={setD} />
          {!!problem && <Problem text={problem} />}
          <BigButton label={busy ? 'Sending…' : 'Send again'} disabled={!complete(d) || busy} onPress={() => send(() => resend(d))} />
        </Section>
      </Screen>
    )
  return (
    <Screen title={pageTitle(way)} onBack={nav.back} right={<LangToggle />}>
      <Hero title="Grab is checking your account" text="You will see loans and rentals here when Grab is done." />
      <Section title="What you sent">
        <ProfileFacts />
      </Section>
      <Section title="What happens next">
        {['Grab checks your trips and earnings.', 'You see the loans and rentals that fit you.', 'You pick one and apply in the app.'].map((x, i) => (
          <Step key={x} n={i + 1}>
            {x}
          </Step>
        ))}
      </Section>
    </Screen>
  )
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: '#E8F3EC' }}>
        <Text weight="bold" className="text-sm text-primary">
          {String(n)}
        </Text>
      </View>
      <Text className="flex-1">{children}</Text>
    </View>
  )
}

export const phoneText = (phone: string) => phone.replace(/^\+855(\d{2})(\d{3})(\d+)$/, '0$1 $2 $3')

export function ProfileFacts() {
  const { view } = useDriver()
  const p = view!.profile
  return (
    <>
      <Fact name="Name" value={p.name} />
      <Fact name="Phone number" value={phoneText(p.phone)} />
      {p.grabDriverId && <Fact name="Grab driver ID" value={p.grabDriverId} />}
      <Fact name="Where you drive" value={p.area} />
      <Fact name="What you drive today" value={VEHICLES.find(([v]) => v === p.vehicle)![1]} />
    </>
  )
}

export function SignOut() {
  const { signOut } = useDriver()
  const { busy, problem, send } = useSend()
  return (
    <View className="gap-2">
      {!!problem && <Problem text={problem} />}
      <BigButton outline label="Sign out" disabled={busy} onPress={() => send(signOut)} />
    </View>
  )
}
