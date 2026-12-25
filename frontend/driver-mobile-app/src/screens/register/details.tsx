// "New driver registration": the page where the driver gives name, phone, city and, if they have one, a referral code.
import { Check } from 'lucide-react-native'
import { useState } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Asset } from '@/components/asset'
import { Text } from '@/components/text'
import { ApiError, api, type CodeSent, type RegisterForm } from '@/lib/api'
import { showSms, track } from '@/lib/events'
import { useT } from '@/lib/i18n'
import { CloseBar, GREEN, LabeledInput, Select } from './parts'
import { Problem } from '@/components/page'

export const CITIES = ['Phnom Penh', 'Siem Reap', 'Battambang', 'Sihanoukville', 'Kampot']
const PRIVACY = 'https://www.grab.com/kh/terms-policies/'
const TERMS = 'https://www.grab.com/kh/terms-policies/'

/** Digits of a Cambodian number without the 0 in front, for example "61768863". */
export const localDigits = (typed: string) => typed.replace(/\D/g, '').replace(/^855/, '').replace(/^0/, '')
export const phoneOk = (typed: string) => /^[1-9]\d{7,8}$/.test(localDigits(typed))

export function Details({ first, last, onClose, onSent, onExisting }: { first: string; last: string; onClose: () => void; onSent: (form: RegisterForm, sent: CodeSent) => void; onExisting: (phone: string) => Promise<void> }) {
  const { t } = useT()
  const { top, bottom } = useSafeAreaInsets()
  const [f, setF] = useState({ first, last, phone: '', city: 'Phnom Penh', referral: '', agreed: true })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const set = (part: Partial<typeof f>) => setF({ ...f, ...part })

  async function next() {
    if (busy) return
    if (!f.first.trim()) return setProblem(t('Fill in your first name.'))
    if (!phoneOk(f.phone)) return setProblem(t('Enter a Cambodian phone number, for example 012 345 678.'))
    if (!f.agreed) return setProblem(t('Agree to the Privacy Notice and the Terms to continue.'))
    const form: RegisterForm = { firstName: f.first.trim(), lastName: f.last.trim(), phone: '+855' + localDigits(f.phone), city: f.city, referralCode: f.referral.trim(), agreed: f.agreed }
    if (!form.referralCode) track('step_skipped', 'referral')
    setBusy(true)
    setProblem('')
    try {
      const sent = await api<CodeSent>('/register/start', form)
      track('details_submitted', form.referralCode ? 'with referral' : 'no referral')
      if (sent.demoCode) showSms(sent.demoCode, form.phone)
      onSent(form, sent)
    } catch (e) {
      // New or returning, it's the same button: a driver who already has an account is logged in with a code instead
      if (e instanceof ApiError && e.status === 409) {
        track('returning_driver')
        await onExisting(form.phone).catch((x) => setProblem(x instanceof ApiError ? x.message : t('Something went wrong. Try again.')))
      } else setProblem(e instanceof ApiError ? e.message : t('Something went wrong. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className="absolute inset-0 bg-white" style={{ paddingTop: top }}>
      <CloseBar
        onClose={() => {
          track('auth_cancelled', 'details')
          onClose()
        }}
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 24, gap: 16 }}>
        <Pressable
          accessibilityRole="link"
          onPress={() => Linking.openURL('https://www.grab.com/kh/download/')}
          className="flex-row items-center gap-3 rounded-xl border border-line p-3 active:bg-surface"
        >
          <Text weight="bold" className="text-xl" style={{ color: GREEN, letterSpacing: -0.5 }}>
            Grab
          </Text>
          <View className="flex-1">
            <Text weight="semibold" className="text-sm">
              Want to book a ride?
            </Text>
            <Text className="text-sm">Download the passenger app</Text>
          </View>
        </Pressable>

        <View className="flex-row items-center">
          <View className="flex-1 gap-1">
            <Text weight="bold" className="text-3xl">
              New driver registration
            </Text>
            <Text style={{ color: '#6B7280' }}>Tell us about yourself.</Text>
          </View>
          <Asset name="tuktuk" size={84} />
        </View>

        <LabeledInput label="First name" required value={f.first} onChangeText={(first) => set({ first })} autoCapitalize="words" autoComplete="given-name" maxLength={60} />
        <LabeledInput label="Last name" value={f.last} onChangeText={(last) => set({ last })} autoCapitalize="words" autoComplete="family-name" maxLength={60} />

        <View style={{ gap: 0 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <Select label="Mobile number" value="+855" options={['+855']} onChange={() => undefined} width={112} />
            <LabeledInputNoLabel
              value={f.phone}
              onChangeText={(phone) => set({ phone })}
              ok={phoneOk(f.phone)}
              onSubmitEditing={next}
            />
          </View>
        </View>

        <Select label="City" required value={f.city} options={CITIES} onChange={(city) => set({ city })} />
        <LabeledInput label="Referral code" placeholder={t('Referral code')} value={f.referral} onChangeText={(referral) => set({ referral })} autoCapitalize="characters" maxLength={24} />

        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: f.agreed }} onPress={() => set({ agreed: !f.agreed })} className="flex-row gap-3 pt-1">
          <View style={{ width: 24, height: 24, borderRadius: 6, marginTop: 2, borderWidth: 2, borderColor: f.agreed ? GREEN : '#9CA3AF', backgroundColor: f.agreed ? GREEN : '#fff', alignItems: 'center', justifyContent: 'center' }}>
            {f.agreed && <Check size={16} color="#fff" strokeWidth={3} />}
          </View>
          <Text className="flex-1 text-sm" style={{ color: '#374151' }}>
            {t('By proceeding, I agree that Grab can collect, use and disclose the information provided by me in accordance with the')}{' '}
            <Text className="text-sm" style={{ color: '#1A5FD0' }} onPress={() => Linking.openURL(PRIVACY)}>
              {t('Privacy Notice')}
            </Text>{' '}
            {t('and I fully comply with')}{' '}
            <Text className="text-sm" style={{ color: '#1A5FD0' }} onPress={() => Linking.openURL(TERMS)}>
              {t('Terms & Conditions')}
            </Text>{' '}
            {t('which I have read and understand.')}
          </Text>
        </Pressable>

        {!!problem && <Problem text={problem} />}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={next}
          className="min-h-[52px] items-center justify-center rounded-2xl active:opacity-80"
          style={{ backgroundColor: GREEN, opacity: busy ? 0.6 : 1 }}
        >
          <Text weight="bold" className="text-lg" style={{ color: '#fff' }}>
            {busy ? '…' : 'Next'}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  )
}

/** The number box beside the country code: the label is above the code box, so this one has none. */
function LabeledInputNoLabel({ value, onChangeText, ok, onSubmitEditing }: { value: string; onChangeText: (v: string) => void; ok: boolean; onSubmitEditing: () => void }) {
  return (
    <LabeledInput
      label=" "
      value={value}
      onChangeText={onChangeText}
      keyboardType="phone-pad"
      autoComplete="tel"
      placeholder="12 345 678"
      maxLength={14}
      onSubmitEditing={onSubmitEditing}
      trailing={
        ok ? (
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' }}>
            <Check size={14} color="#fff" strokeWidth={3} />
          </View>
        ) : undefined
      }
    />
  )
}
