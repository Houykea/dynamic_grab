// The first page: the mark, the name and one way in. New and returning drivers use the same button.
import { useEffect } from 'react'
import { Linking, Platform, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LangToggle } from '@/components/page'
import { Text } from '@/components/text'
import { track } from '@/lib/events'
import { useT } from '@/lib/i18n'
import { Backdrop, GoogleG, Mark } from './parts'

export type Provider = 'google' | 'apple'

const TERMS = 'https://www.grab.com/kh/terms-policies/'
const GREY = '#6B7280'

export function Welcome({ onProvider, onLogin, onHelp }: { onProvider: (p: Provider) => void; onLogin: () => void; onHelp: () => void }) {
  const { t } = useT()
  const { top, bottom } = useSafeAreaInsets()
  useEffect(() => {
    track('welcome_viewed')
  }, [])
  return (
    <View className="flex-1">
      <Backdrop />
      <View className="flex-row items-center justify-between px-4" style={{ paddingTop: top + 4 }}>
        <Pressable accessibilityRole="button" onPress={onHelp} hitSlop={8} className="min-h-11 justify-center rounded-full px-3 active:opacity-60">
          <Text weight="semibold" className="text-sm" style={{ color: GREY }}>
            Need help?
          </Text>
        </Pressable>
        <LangToggle />
      </View>

      <View className="flex-1 items-center justify-center px-8" style={{ paddingTop: 40 }}>
        <Mark size={124} />
        <Text weight="bold" className="mt-7 text-center" style={{ fontSize: 40, lineHeight: 48, letterSpacing: -0.8, color: '#111827' }}>
          GrabEV Driver
        </Text>
        <Text className="text-center text-lg" style={{ color: '#4B5563' }}>
          Drive and earn with an EV.
        </Text>
      </View>

      <View className="gap-3 px-9" style={{ paddingBottom: bottom + 20 }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onProvider('google')}
          className="active:opacity-80"
          style={[
            { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, borderRadius: 30, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#fff' },
            Platform.OS === 'web' ? ({ boxShadow: '0 8px 24px rgba(17, 24, 39, 0.06)' } as object) : { shadowColor: '#111827', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
          ]}
        >
          <GoogleG size={26} />
          <Text weight="semibold" style={{ fontSize: 19, lineHeight: 26, color: '#111827' }}>
            Continue with Google
          </Text>
        </Pressable>
        <Text className="text-center text-sm" style={{ color: GREY }}>
          {t('New or returning, it’s the same button. By continuing you agree to our')}{' '}
          <Text className="text-sm" style={{ color: GREY, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(TERMS)}>
            {t('Terms')}
          </Text>{' '}
          {t('and')}{' '}
          <Text className="text-sm" style={{ color: GREY, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(TERMS)}>
            {t('Privacy')}
          </Text>
          .
        </Text>
        {/* A returning driver who has no Google account on this phone logs in with their number */}
        <Pressable accessibilityRole="button" onPress={onLogin} className="min-h-10 items-center justify-center active:opacity-60">
          <Text weight="semibold" className="text-sm text-primary">
            Log in with my phone number
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
