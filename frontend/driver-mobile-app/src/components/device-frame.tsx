// On a wide browser the app sits inside a phone, with the test panel beside it. On a phone, or a narrow window, it is just the app.
import { BatteryFull, Signal, Wifi } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { Text } from '@/components/text'
import { TestControls } from '@/components/test-controls'
import { dismissReminder, useTestState } from '@/lib/events'

const WIDE = 960
const ASPECT = 390 / 844
const BEZEL = 12
// The status bar and home bar are drawn by this frame, so the pages keep clear of them as they would on an iPhone
const INSETS = { top: 54, bottom: 24, left: 0, right: 0 }

function StatusBar() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 28, paddingTop: 6 }}>
      <Text weight="bold" className="text-base">
        9:41
      </Text>
      <View style={{ position: 'absolute', top: 11, alignSelf: 'center', left: '50%', marginLeft: -52, width: 104, height: 30, borderRadius: 15, backgroundColor: '#000' }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Signal size={16} color="#111" />
        <Wifi size={16} color="#111" />
        <BatteryFull size={20} color="#111" />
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
      style={{ position: 'absolute', top: 58, left: 10, right: 10, borderRadius: 20, padding: 14, backgroundColor: 'rgba(255,255,255,0.97)', borderWidth: 1, borderColor: '#E5E7EB', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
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
  if (Platform.OS !== 'web' || width < WIDE) return <View className="mx-auto w-full max-w-[560px] flex-1">{children}</View>

  const screenH = Math.min(height - 48 - BEZEL * 2, 860)
  const screenW = Math.round(screenH * ASPECT)
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 32, padding: 24, backgroundColor: '#CDD2DC' }}>
      <View style={{ width: screenW + BEZEL * 2, height: screenH + BEZEL * 2, padding: BEZEL, borderRadius: 62, backgroundColor: '#0D0F14' }}>
        <View style={{ flex: 1, borderRadius: 50, overflow: 'hidden', backgroundColor: '#fff' }}>
          <SafeAreaInsetsContext.Provider value={INSETS}>{children}</SafeAreaInsetsContext.Provider>
          <StatusBar />
          <Reminder />
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 8, alignSelf: 'center', left: '50%', marginLeft: -66, width: 132, height: 5, borderRadius: 3, backgroundColor: '#0D0F14' }} />
        </View>
      </View>
      <TestControls />
    </View>
  )
}
