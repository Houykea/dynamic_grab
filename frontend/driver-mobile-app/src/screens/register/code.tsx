// "Enter the 6-digit code sent to ***8863 by SMS." Used to finish registering and to log in.
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Platform, Pressable, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Problem } from '@/components/page'
import { Text } from '@/components/text'
import { ApiError, type CodeSent } from '@/lib/api'
import { dismissSms, showSms, track, useTestState } from '@/lib/events'
import { useT } from '@/lib/i18n'
import { CloseBar, GREEN } from './parts'

const clock = (s: number) => `00:${String(s).padStart(2, '0')}`

/**
 * `finish` makes the account or signs in. `again` asks for a new code.
 * Both throw an ApiError with the reason when the server says no.
 */
export function Code({ sent, phone, onClose, finish, again }: { sent: CodeSent; phone: string; onClose: () => void; finish: (code: string) => Promise<unknown>; again: () => Promise<CodeSent> }) {
  const { t } = useT()
  const { top, bottom } = useSafeAreaInsets()
  const { sms } = useTestState()
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(sent.resendIn)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [masked, setMasked] = useState(sent.sentTo)
  const input = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  async function submit(value: string) {
    if (busy) return
    setBusy(true)
    setProblem('')
    track('code_entered')
    try {
      await finish(value)
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : t('Something went wrong. Try again.'))
      setCode('')
      input.current?.focus()
    } finally {
      setBusy(false)
    }
  }

  const change = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 6)
    setCode(digits)
    if (digits.length === 6) submit(digits)
  }

  async function resend() {
    setProblem('')
    try {
      const next = await again()
      if (next.demoCode) showSms(next.demoCode, phone)
      setMasked(next.sentTo)
      setLeft(next.resendIn)
      track('code_resent')
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : t('Something went wrong. Try again.'))
    }
  }

  return (
    <View className="absolute inset-0 bg-white" style={{ paddingTop: top }}>
      <CloseBar
        onClose={() => {
          track('auth_cancelled', 'code')
          onClose()
        }}
      />
      {sms && sms.phone === phone && Date.now() - sms.at < 5 * 60_000 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            dismissSms()
            change(sms.code)
          }}
          className="mx-4 mb-3 rounded-2xl p-3 active:opacity-80"
          style={{ backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' }}
        >
          <Text weight="semibold" className="text-sm">
            New message
          </Text>
          <Text className="text-sm">{`GrabEV: ${sms.code} is your code.`}</Text>
          <Text className="text-xs" style={{ color: '#6B7280' }}>
            Tap to fill in the code.
          </Text>
        </Pressable>
      )}

      <View className="flex-1 px-5">
        <Text>{t('Enter the 6-digit code sent to {phone} by SMS.', { phone: masked })}</Text>
        <TextInput
          ref={input}
          accessibilityLabel={t('Enter the 6-digit code sent to {phone} by SMS.', { phone: masked })}
          value={code}
          onChangeText={change}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          autoFocus
          maxLength={6}
          placeholder="000000"
          placeholderTextColor="#C4C8CE"
          editable={!busy}
          style={[{ marginTop: 16, fontSize: 40, letterSpacing: 4, color: '#1C1C1C', fontFamily: 'Inter_400Regular', paddingVertical: 8 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
        {!!problem && <Problem text={problem} />}
      </View>

      <View className="px-5" style={{ paddingBottom: bottom + 16 }}>
        <Text weight="semibold" className="text-sm">
          {"Didn't receive it?"}
        </Text>
        {left > 0 ? (
          <Text className="text-sm" style={{ color: '#9CA3AF' }}>
            {t('Get new code in {time}', { time: clock(left) })}
          </Text>
        ) : (
          <Pressable accessibilityRole="button" onPress={resend} className="min-h-11 justify-center active:opacity-60" style={{ alignSelf: 'flex-start' }}>
            <Text weight="semibold" className="text-sm" style={{ color: GREEN }}>
              Get new code
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}
