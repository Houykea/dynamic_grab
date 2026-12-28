// Sign in, sign up, and the driver’s own details.
import { useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { Glass, GlassBackdrop } from '@/components/glass'
import { BigButton, Fact, Field, GREEN, LangToggle, Problem, Screen, Section } from '@/components/page'
import { Text } from '@/components/text'
import type { Vehicle } from '@/lib/api'
import { nav } from '@/lib/nav'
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

/** Loans and rentals need the driver's Grab record. Every driver gets it with the account, so the message is only for when that failed. */
export function WithRecord({ children }: { children: ReactNode }) {
  if (useView().record) return children
  return (
    <Screen title="Try out EV" onBack={nav.back} right={<LangToggle />}>
      <Problem text="Your Grab record was not found. Contact Grab." />
    </Screen>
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
