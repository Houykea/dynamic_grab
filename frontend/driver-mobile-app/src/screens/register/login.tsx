// Log in with the phone number: a 6-digit code comes by SMS. Drivers made before this can still use their password.
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Problem } from '@/components/page'
import { Text } from '@/components/text'
import { ApiError, api, type CodeSent } from '@/lib/api'
import { showSms } from '@/lib/events'
import { useT } from '@/lib/i18n'
import { localDigits, phoneOk } from './details'
import { CloseBar, GREEN, LabeledInput, Select } from './parts'

export function LoginPhone({ onClose, onSent, onPassword }: { onClose: () => void; onSent: (phone: string, sent: CodeSent) => void; onPassword: () => void }) {
  const { t } = useT()
  const { top, bottom } = useSafeAreaInsets()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function send() {
    if (busy) return
    if (!phoneOk(phone)) return setProblem(t('Enter a Cambodian phone number, for example 012 345 678.'))
    const full = '+855' + localDigits(phone)
    setBusy(true)
    setProblem('')
    try {
      const sent = await api<CodeSent>('/login/start', { phone: full })
      if (sent.demoCode) showSms(sent.demoCode, full)
      onSent(full, sent)
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : t('Something went wrong. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className="absolute inset-0 bg-white" style={{ paddingTop: top }}>
      <CloseBar onClose={onClose} />
      <View className="flex-1 gap-4 px-5">
        <Text weight="bold" className="text-3xl">
          Log in
        </Text>
        <Text style={{ color: '#6B7280' }}>Enter your mobile number and we send you a 6-digit code.</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <Select label="Mobile number" value="+855" options={['+855']} onChange={() => undefined} width={112} />
          <LabeledInput label=" " value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="12 345 678" maxLength={14} autoFocus onSubmitEditing={send} />
        </View>
        {!!problem && <Problem text={problem} />}
        <Pressable accessibilityRole="button" disabled={busy} onPress={send} className="min-h-[52px] items-center justify-center rounded-2xl active:opacity-80" style={{ backgroundColor: GREEN, opacity: busy ? 0.6 : 1 }}>
          <Text weight="bold" className="text-lg" style={{ color: '#fff' }}>
            {busy ? '…' : 'Send code'}
          </Text>
        </Pressable>
      </View>
      <View className="items-center" style={{ paddingBottom: bottom + 16 }}>
        <Pressable accessibilityRole="button" onPress={onPassword} className="min-h-12 justify-center px-4 active:opacity-60">
          <Text weight="semibold" className="text-primary">
            Use my password instead
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
