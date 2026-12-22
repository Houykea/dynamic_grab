// Before the app opens: sign in, sign up, and waiting until Grab has checked the account.
import { useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Glass, GlassBackdrop } from '@/components/glass'
import { BigButton, Fact, Field, GREEN, GlassPage, GlassTabs, Problem, Section } from '@/components/page'
import { Text } from '@/components/text'
import type { Vehicle } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { useDriver } from '@/lib/store'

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

export function SignIn() {
  const [isNew, setIsNew] = useState(false)
  return isNew ? <SignUpForm onBack={() => setIsNew(false)} /> : <SignInForm onNew={() => setIsNew(true)} />
}

function SignInForm({ onNew }: { onNew: () => void }) {
  const { signIn } = useDriver()
  const { busy, problem, send } = useSend()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [forgot, setForgot] = useState(false)
  const ready = !!phone.trim() && !!password
  const go = () => ready && send(() => signIn(phone, password))
  return (
    <GlassPage title="EV Smart Loan">
      <Hero title="Own your EV, pay daily" text="Loans and rentals for Grab drivers." />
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
        {forgot && <Text className="text-center text-sm text-muted">Call or visit Grab driver support. They check who you are and give you a new password.</Text>}
      </Section>
      <Glass style={{ padding: 16, gap: 10 }}>
        <Text weight="semibold" className="text-center">
          New here?
        </Text>
        <BigButton outline label="Create an account" onPress={onNew} />
      </Glass>
    </GlassPage>
  )
}

type Details = { name: string; grabDriverId: string; area: string; vehicle: Vehicle }

/** The part of the form Grab checks: the same for a new sign-up and a corrected one. */
function DetailFields({ value, onChange }: { value: Details; onChange: (d: Details) => void }) {
  const { t } = useT()
  const set = (part: Partial<Details>) => onChange({ ...value, ...part })
  return (
    <>
      <Field label="Full name" hint="As on your ID card" value={value.name} onChangeText={(name) => set({ name })} autoCapitalize="words" autoComplete="name" maxLength={120} />
      <Field label="Grab driver ID" hint="In your Grab Driver app, under your profile" value={value.grabDriverId} onChangeText={(grabDriverId) => set({ grabDriverId })} autoCapitalize="characters" maxLength={40} />
      <Field label="Where you drive" value={value.area} onChangeText={(area) => set({ area })} autoCapitalize="words" placeholder={t('For example Toul Kork')} maxLength={120} />
      <View className="gap-1.5">
        <Text weight="semibold">What you drive today</Text>
        <GlassTabs items={VEHICLES.map(([, l]) => t(l))} value={t(VEHICLES.find(([v]) => v === value.vehicle)![1])} onChange={(l) => set({ vehicle: VEHICLES.find(([, x]) => t(x) === l)![0] })} />
      </View>
    </>
  )
}
const complete = (d: Details) => !!(d.name.trim() && d.grabDriverId.trim() && d.area.trim())

function SignUpForm({ onBack }: { onBack: () => void }) {
  const { signUp } = useDriver()
  const { busy, problem, send } = useSend()
  const [d, setD] = useState<Details>({ name: '', grabDriverId: '', area: '', vehicle: 'tuktuk' })
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const ready = complete(d) && !!phone.trim() && password.length >= 8
  return (
    <GlassPage title="Create an account" onBack={onBack}>
      <Section title="About you">
        <DetailFields value={d} onChange={setD} />
      </Section>
      <Section title="Your sign-in">
        <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="012 345 678" />
        <Field label="Password" hint="8 characters or more" value={password} onChangeText={setPassword} secret autoComplete="new-password" />
      </Section>
      <Text className="px-1 text-sm text-muted">Grab uses your driver ID to look up your trips, rating and earnings. A bank or EV maker sees them only when you apply and agree.</Text>
      {!!problem && <Problem text={problem} />}
      <BigButton label={busy ? 'Sending…' : 'Create account'} disabled={!ready || busy} onPress={() => send(() => signUp({ ...d, phone, password }))} />
    </GlassPage>
  )
}

/** Signed up, not checked yet. The page moves on by itself when Grab is done. */
export function Waiting() {
  const { view, resend } = useDriver()
  const p = view!.profile
  const { busy, problem, send } = useSend()
  const [d, setD] = useState<Details>({ name: p.name, grabDriverId: p.grabDriverId, area: p.area, vehicle: p.vehicle })
  if (p.status === 'sent_back')
    return (
      <GlassPage title="Check your details">
        <View className="gap-1 p-4" style={{ borderRadius: 24, backgroundColor: '#FFF4E0' }}>
          <Text weight="bold">Grab sent this back to you</Text>
          <Text>{p.note}</Text>
        </View>
        <Section title="About you">
          <DetailFields value={d} onChange={setD} />
          {!!problem && <Problem text={problem} />}
          <BigButton label={busy ? 'Sending…' : 'Send again'} disabled={!complete(d) || busy} onPress={() => send(() => resend(d))} />
        </Section>
        <SignOut />
      </GlassPage>
    )
  return (
    <GlassPage title="EV Smart Loan">
      <Hero title="Grab is checking your account" text="This page opens your loans and rentals as soon as Grab is done." />
      <Section title="What you sent">
        <ProfileFacts />
      </Section>
      <Section title="What happens next">
        {['Grab looks up your trips, rating and earnings.', 'You see the loans and rentals that fit you.', 'You pick one and apply in the app.'].map((x, i) => (
          <Step key={x} n={i + 1}>
            {x}
          </Step>
        ))}
      </Section>
      <SignOut />
    </GlassPage>
  )
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: '#E6F7ED' }}>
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
      <Fact name="Grab driver ID" value={p.grabDriverId} />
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
