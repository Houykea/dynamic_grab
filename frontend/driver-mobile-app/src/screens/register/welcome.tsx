// The first page: the mark, the name and two ways in.
import { useEffect } from 'react'
import { Platform, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LangToggle } from '@/components/page'
import { Text } from '@/components/text'
import { track } from '@/lib/events'
import { AppleLogo, Backdrop, GoogleG, Mark } from './parts'

export type Provider = 'google' | 'apple'

function ProviderButton({ provider, onPress }: { provider: Provider; onPress: () => void }) {
  const google = provider === 'google'
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="active:opacity-80"
      style={[
        { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 28, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#fff' },
        Platform.OS === 'web' ? ({ boxShadow: '0 6px 18px rgba(17, 24, 39, 0.08)' } as object) : { shadowColor: '#111827', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
      ]}
    >
      {google ? <GoogleG /> : <AppleLogo />}
      <Text weight="semibold" className="text-lg">
        {google ? 'Continue with Google' : 'Continue with Apple'}
      </Text>
    </Pressable>
  )
}

export function Welcome({ onProvider, onLogin, onHelp }: { onProvider: (p: Provider) => void; onLogin: () => void; onHelp: () => void }) {
  const { top, bottom } = useSafeAreaInsets()
  useEffect(() => {
    track('welcome_viewed')
  }, [])
  return (
    <View className="flex-1">
      <Backdrop />
      <View className="flex-row items-center justify-between px-4" style={{ paddingTop: top + 8 }}>
        <Pressable accessibilityRole="button" onPress={onHelp} hitSlop={8} className="min-h-11 justify-center rounded-full px-3 active:bg-surface">
          <Text weight="semibold" className="text-sm">
            Need help?
          </Text>
        </Pressable>
        <LangToggle />
      </View>

      <View className="flex-1 items-center justify-center px-8">
        <Mark />
        <Text weight="bold" className="mt-6 text-4xl" style={{ letterSpacing: -0.5 }}>
          GrabEV Driver
        </Text>
        <Text className="mt-1 text-center text-lg" style={{ color: '#4B5563' }}>
          Drive and earn with an EV.
        </Text>
      </View>

      <View className="gap-3 px-5" style={{ paddingBottom: bottom + 16 }}>
        <ProviderButton provider="google" onPress={() => onProvider('google')} />
        <ProviderButton provider="apple" onPress={() => onProvider('apple')} />
        <Pressable accessibilityRole="button" onPress={onLogin} className="min-h-12 items-center justify-center active:opacity-60">
          <Text weight="semibold" className="text-primary">
            Already registered? Log in
          </Text>
        </Pressable>
        <Text className="px-3 pb-1 text-center text-sm" style={{ color: '#6B7280' }}>
          By continuing you agree to our Terms and Privacy Notice.
        </Text>
      </View>
    </View>
  )
}
