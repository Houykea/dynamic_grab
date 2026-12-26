// In a browser the app sits in a plain white phone, with the test panel beside it when there is room.
// On a real phone it is just the app.
import type { ReactNode } from 'react'
import { Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { Text } from '@/components/text'
import { TestControls } from '@/components/test-controls'
import { dismissReminder, useTestState } from '@/lib/events'
import { useT } from '@/lib/i18n'

const PHONE = { width: 390, height: 844 }
const PANEL = PHONE.width
const GAP = 32
// The status bar is drawn by this frame, so the pages keep clear of it as on a phone
const INSETS = { top: 31, bottom: 14, left: 0, right: 0 }
const INK = '#17261d'

function Battery() {
  return (
    <View style={{ width: 22, height: 11, borderRadius: 3, borderWidth: 1.5, borderColor: INK, padding: 1.5 }}>
      <View style={{ width: '72%', height: '100%', borderRadius: 1, backgroundColor: INK }} />
    </View>
  )
}

/** The phone's own bar: time, language, signal and battery. */
function StatusBar() {
  const { lang, setLang } = useT()
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: INSETS.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 5 }}>
      <Text weight="semibold" style={{ fontSize: 12, lineHeight: 16, color: INK }}>
        11:30
      </Text>
      <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch language / ប្តូរភាសា"
          hitSlop={10}
          onPress={() => setLang(lang === 'km' ? 'en' : 'km')}
          style={{ height: 18, justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: INK, paddingHorizontal: 8 }}
        >
          <Text weight="semibold" style={{ fontSize: 11, lineHeight: 16, color: INK }}>
            {lang === 'km' ? 'EN' : 'ខ្មែរ'}
          </Text>
        </Pressable>
        <Text weight="semibold" style={{ fontSize: 12, lineHeight: 16, color: INK }}>
          4G
        </Text>
        <Battery />
      </View>
    </View>
  )
}

/** A push or a chat message the tester sent from the panel. */
function Reminder() {
  const { reminder } = useTestState()
  if (!reminder) return null
  const push = reminder.kind === 'push'
  return (
    <Pressable
      accessibilityRole="button"
      onPress={dismissReminder}
      style={{ position: 'absolute', top: 36, left: 10, right: 10, borderRadius: 20, padding: 14, backgroundColor: 'rgba(255,255,255,0.97)', borderWidth: 1, borderColor: '#DDE5DF', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
    >
      <Text weight="semibold" className="text-sm">
        {push ? 'GrabEV Driver · now' : 'Grab support · chat'}
      </Text>
      <Text className="text-sm">{push ? 'Finish your registration to start earning with an EV.' : 'Hi! Need a hand finishing your registration? Reply here.'}</Text>
    </Pressable>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions()
  if (Platform.OS !== 'web') return <View className="flex-1">{children}</View>

  // Always as wide as a real phone, like the panel beside it. In a low window only the height gets smaller, and the pages scroll
  const w = Math.min(PHONE.width, width - 24)
  const h = Math.min(PHONE.height, height - 24)
  const panel = width >= w + PANEL + GAP + 48
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: GAP, padding: 12, backgroundColor: '#E1E7E1' }}>
      {/* id: popups open inside the phone, see popup.web */}
      <View id="phone" style={[{ width: w, height: h, borderRadius: 34, overflow: 'hidden', backgroundColor: '#fff' }, { boxShadow: '0 10px 32px rgba(23, 38, 29, 0.14)' } as object]}>
        <SafeAreaInsetsContext.Provider value={INSETS}>{children}</SafeAreaInsetsContext.Provider>
        <StatusBar />
        <Reminder />
      </View>
      {panel && (
        <View style={{ height: h }}>
          <TestControls />
        </View>
      )}
    </View>
  )
}