// In a browser the app sits in an iPhone (black frame, Dynamic Island, home bar), with the test panel beside it when there is room.
// On a real phone it is just the app.
import { Wifi } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { Text } from '@/components/text'
import { TestControls } from '@/components/test-controls'
import { dismissReminder, useTestState } from '@/lib/events'

const PHONE = { width: 390, height: 844 }
const BEZEL = 14
const PANEL = 380
const GAP = 32
// The status bar and home bar are drawn by this frame, so the pages keep clear of them as on an iPhone
const INSETS = { top: 54, bottom: 22, left: 0, right: 0 }
const INK = '#0D0F14'

function Signal() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 12 }}>
      {[4, 6, 9, 12].map((h, i) => (
        <View key={h} style={{ width: 3.5, height: h, borderRadius: 1, backgroundColor: i < 3 ? INK : '#B8BDC6' }} />
      ))}
    </View>
  )
}

function Battery({ level = 22 }: { level?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 27, height: 14, borderRadius: 4.5, borderWidth: 1.2, borderColor: '#A9AEB7', padding: 1.5, justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 1.5, top: 1.5, bottom: 1.5, width: `${level}%`, borderRadius: 2.5, backgroundColor: '#C9CDD4' }} />
        <Text weight="bold" style={{ fontSize: 9, lineHeight: 10, textAlign: 'center', color: '#fff' }}>
          {String(level)}
        </Text>
      </View>
      <View style={{ width: 1.5, height: 5, marginLeft: 1, borderRadius: 1, backgroundColor: '#A9AEB7' }} />
    </View>
  )
}

/** iOS status bar around the Dynamic Island. */
function StatusBar() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 34, paddingTop: 4 }}>
      <Text weight="semibold" style={{ fontSize: 17, lineHeight: 22, color: INK }}>
        12:36
      </Text>
      <View style={{ position: 'absolute', top: 11, left: '50%', marginLeft: -62, width: 124, height: 36, borderRadius: 18, backgroundColor: '#000' }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Signal />
        <Wifi size={17} color={INK} strokeWidth={2.6} />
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
      style={{ position: 'absolute', top: 56, left: 10, right: 10, borderRadius: 20, padding: 14, backgroundColor: 'rgba(255,255,255,0.97)', borderWidth: 1, borderColor: '#DDE5DF', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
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

  // The whole phone fits the window; it only shrinks, never grows past a real iPhone
  const scale = Math.min(1, (height - 24) / (PHONE.height + BEZEL * 2), (width - 24) / (PHONE.width + BEZEL * 2))
  const w = Math.round(PHONE.width * scale)
  const h = Math.round(PHONE.height * scale)
  const panel = width >= w + BEZEL * 2 + PANEL + GAP + 48
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: GAP, padding: 12, backgroundColor: '#CDD2DC' }}>
      <View style={[{ width: w + BEZEL * 2, height: h + BEZEL * 2, padding: BEZEL, borderRadius: 64, backgroundColor: INK }, { boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)' } as object]}>
        <View style={{ flex: 1, borderRadius: 50, overflow: 'hidden', backgroundColor: '#fff' }}>
          <SafeAreaInsetsContext.Provider value={INSETS}>{children}</SafeAreaInsetsContext.Provider>
          <StatusBar />
          <Reminder />
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 8, left: '50%', marginLeft: -70, width: 140, height: 5, borderRadius: 3, backgroundColor: INK }} />
        </View>
      </View>
      {panel && (
        <View style={{ height: h + BEZEL * 2 }}>
          <TestControls />
        </View>
      )}
    </View>
  )
}