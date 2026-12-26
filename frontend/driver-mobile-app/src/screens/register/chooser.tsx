// A stand-in for the Google or Apple account picker. It never talks to Google or Apple: the three accounts are made up.
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '@/components/text'
import { track } from '@/lib/events'
import { AppleLogo, CloseBar, GREEN, GoogleG } from './parts'
import type { Provider } from './welcome'

export type Account = { first: string; last: string; email: string }

const ACCOUNTS: (Account & { color: string })[] = [
  { first: 'Dara', last: 'Sok', email: 'dara.sok@example.com', color: '#0B5CAD' },
  { first: 'Sreyneang', last: 'Chea', email: 'sreyneang.chea@example.com', color: '#E8702A' },
  { first: 'Vireak', last: 'Heng', email: 'vireak.heng@example.com', color: '#0E7C66' },
]

export function Chooser({ provider, onClose, onPick }: { provider: Provider; onClose: () => void; onPick: (a: Account) => void }) {
  const { top, bottom } = useSafeAreaInsets()
  const [busy, setBusy] = useState(false)
  const google = provider === 'google'
  const [picked, setPicked] = useState<Account | null>(null)

  // "Processing" lasts a moment, as it does at Google
  useEffect(() => {
    if (!picked) return
    setBusy(true)
    const id = setTimeout(() => onPick(picked), 1100)
    return () => clearTimeout(id)
  }, [picked, onPick])

  return (
    <View className="absolute inset-0 bg-white" style={{ paddingTop: top }}>
      <CloseBar
        onClose={() => {
          track('auth_cancelled', provider)
          onClose()
        }}
        right={
          <View className="min-h-9 flex-1 flex-row items-center justify-center">
            <Text weight="semibold" className="text-sm">
              {google ? 'accounts.google.com' : 'appleid.apple.com'}
            </Text>
          </View>
        }
      />
      <View className="flex-row items-center gap-2 border-b border-line px-4 pb-3">
        {google ? <GoogleG size={18} /> : <AppleLogo size={18} />}
        <Text className="text-sm" style={{ color: '#4B5563' }}>
          {google ? 'Sign in with Google' : 'Sign in with Apple'}
        </Text>
      </View>

      {busy ? (
        <View className="px-5 pt-8">
          <Text className="text-3xl">Processing your request…</Text>
          <View className="items-start pt-8">
            <ActivityIndicator size="large" color="#1A73E8" />
          </View>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: bottom + 20 }}>
          <Text className="text-3xl">Choose an account</Text>
          <Text className="mt-2 pb-5 text-sm" style={{ color: '#4B5563' }}>
            to continue to GrabEV
          </Text>
          {ACCOUNTS.map((a) => (
            <Pressable
              key={a.email}
              accessibilityRole="button"
              onPress={() => {
                track('account_chosen', provider)
                setPicked(a)
              }}
              className="min-h-[68px] flex-row items-center gap-4 border-t border-line active:bg-surface"
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center' }}>
                <Text weight="semibold" style={{ color: '#fff' }}>
                  {a.first[0]}
                </Text>
              </View>
              <View className="flex-1">
                <Text weight="semibold">{`${a.first} ${a.last}`}</Text>
                <Text className="text-sm" style={{ color: '#4B5563' }}>
                  {a.email}
                </Text>
              </View>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              track('account_chosen', provider + ':other')
              setPicked({ first: '', last: '', email: '' })
            }}
            className="min-h-[68px] flex-row items-center gap-4 border-y border-line active:bg-surface"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: GREEN, alignItems: 'center', justifyContent: 'center' }}>
              <Text weight="bold" style={{ color: GREEN }}>
                +
              </Text>
            </View>
            <Text weight="semibold">Use another account</Text>
          </Pressable>
        </ScrollView>
      )}
    </View>
  )
}
