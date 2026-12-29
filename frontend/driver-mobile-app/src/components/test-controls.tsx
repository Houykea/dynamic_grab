// The panel next to the phone on a wide browser. For whoever tests the app: it is not part of the app.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Bell, Camera, Car, Download, FlaskConical, MessageCircle, RotateCcw } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { Text as NativeText, Pressable, ScrollView, View, type TextProps } from 'react-native'
import { STEPS, clearLog, progress, restart, sendReminder, track, useTestState } from '@/lib/events'
import { MOCK } from '@/data/sample'
import { addSamplePhotos, clearPapers } from '@/lib/papers'
import { currentOf, inProgress } from '@/data/requests'
import { useDriver } from '@/lib/store'

const RED = '#C0392B'
const FONT = { regular: 'Inter_400Regular', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold' }

/** The panel is for testers and always in English, so it does not use the app's translated Text. */
function Text({ weight = 'regular', style, ...props }: TextProps & { weight?: keyof typeof FONT }) {
  return <NativeText className="text-base text-ink" style={[{ fontFamily: FONT[weight] }, style]} {...props} />
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: '30%', borderRadius: 14, backgroundColor: '#F4F5F7', padding: 12 }}>
      <Text weight="bold" className="text-xl">
        {value}
      </Text>
      <Text className="text-xs" style={{ color: '#8A9099' }}>
        {label}
      </Text>
    </View>
  )
}

function Action({ icon, label, onPress, danger }: { icon: ReactNode; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-12 flex-row items-center gap-3 rounded-2xl border border-line bg-white px-4 active:bg-surface">
      {icon}
      <Text weight="semibold" style={danger ? { color: RED } : undefined}>
        {label}
      </Text>
    </Pressable>
  )
}

function download(events: object[]) {
  const doc = (globalThis as { document?: Document }).document
  if (!doc) return
  const url = URL.createObjectURL(new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' }))
  const a = doc.createElement('a')
  a.href = url
  a.download = 'grabev-test-events.json'
  a.click()
  URL.revokeObjectURL(url)
}

const clock = (at: number) => new Date(at).toLocaleTimeString('en-US')
const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function TestControls() {
  const { events, startedAt, sms } = useTestState()
  const { view, signOut, mockPickUp, mockEarn, cancel } = useDriver()
  const [note, setNote] = useState('')
  const p = progress(events, startedAt)
  const startOver = async () => {
    if (view) await signOut()
    restart()
    track('session_started')
  }

  return (
    <View style={{ width: 390, maxHeight: '100%', borderRadius: 24, backgroundColor: '#fff', padding: 20 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
        <View>
          <View className="flex-row items-center gap-2">
            <FlaskConical size={22} color="#111" />
            <Text weight="bold" className="text-xl">
              Test controls
            </Text>
          </View>
          <Text className="text-sm" style={{ color: '#8A9099' }}>
            For tester use. Not part of the app.
          </Text>
        </View>

        <View className="rounded-2xl bg-surface px-4 py-3">
          <Text>{view ? `Signed in as ${view.profile.name}` : 'Not signed in'}</Text>
        </View>

        {sms && (
          <View className="rounded-2xl px-4 py-3" style={{ backgroundColor: '#E8F3EC' }}>
            <Text weight="semibold" className="text-sm">
              Last SMS code (demo: no SMS provider yet)
            </Text>
            <Text weight="bold" className="text-2xl" style={{ letterSpacing: 4 }}>
              {sms.code}
            </Text>
            <Text className="text-xs" style={{ color: '#4B5563' }}>{`Sent to ${sms.phone} at ${clock(sms.at)}`}</Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Stat value={`${p.done}/${STEPS.length}`} label="Steps done" />
          <Stat value={p.finished ? 'Yes' : 'No'} label="Finished" />
          <Stat value={p.seconds === null ? '–' : minutes(p.seconds)} label="Time to finish" />
          <Stat value={String(p.skips)} label="Skips" />
          <Stat value={String(p.helpOpens)} label="Help opens" />
          <Stat value={String(p.cancels)} label="Connect cancels" />
        </View>

        <Action icon={<Bell size={20} color="#111" />} label="Send reminder (push)" onPress={() => sendReminder('push')} />
        <Action icon={<MessageCircle size={20} color="#111" />} label="Send reminder (chat)" onPress={() => sendReminder('chat')} />
        {MOCK && view && <Action icon={<Camera size={20} color="#111" />} label="Add sample photos" onPress={addSamplePhotos} />}
        {MOCK && view && (
          <Action
            icon={<Car size={20} color="#111" />}
            label="Pick up the EV"
            onPress={() => {
              setNote('')
              mockPickUp().catch((e: Error) => setNote(e.message))
            }}
          />
        )}
        {MOCK && view && (
          <View className="gap-2">
            <Text weight="semibold" className="text-sm">
              Driver earns a month
            </Text>
            <View className="flex-row gap-2">
              {[400, 530, 600, 1000].map((n) => {
                const on = view.profile.record?.avgMonthly === n
                return (
                  <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => mockEarn(n)} className="min-h-11 flex-1 items-center justify-center rounded-2xl border border-line" style={{ backgroundColor: on ? '#111' : '#fff' }}>
                    <Text weight="semibold" style={on ? { color: '#fff' } : undefined}>{`$${n}`}</Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
        )}
        {!!note && (
          <Text className="text-sm" style={{ color: RED }}>
            {note}
          </Text>
        )}
        <Action icon={<RotateCcw size={20} color="#111" />} label="Restart registration" onPress={startOver} />
        <Action icon={<Download size={20} color="#111" />} label="Export events" onPress={() => download(events)} />
        <Action
          icon={<RotateCcw size={20} color={RED} />}
          label="New tester"
          danger
          onPress={async () => {
            // An open request would say "you already have a request" to the next tester: cancel it first, as the driver can
            const open = view ? currentOf(view.requests) : null
            if (open && inProgress(open) && open.canCancel) await cancel(open.id).catch(() => undefined)
            await startOver()
            clearLog()
            // Nothing of the last tester stays: photos, chat, bubble place, language, made-up data, Inbox 'seen' marks
            clearPapers()
            await AsyncStorage.clear().catch(() => undefined)
            // A page that starts again also forgets what was only in memory
            ;(globalThis as { location?: { reload: () => void } }).location?.reload()
          }}
        />

        <Text weight="bold" className="pt-2 text-lg">
          Events
        </Text>
        {events.length === 0 && (
          <Text className="text-sm" style={{ color: '#8A9099' }}>
            Nothing yet.
          </Text>
        )}
        {events.map((e, i) => (
          <Text key={`${e.at}-${i}`} className="text-sm" style={{ color: '#6B7280' }}>
            {clock(e.at)} <Text weight="bold" className="text-sm">{e.name}</Text>
            {e.detail ? ` ${e.detail}` : ''}
          </Text>
        ))}
        {events.length > 0 && (
          <Pressable accessibilityRole="button" onPress={clearLog} className="min-h-11 justify-center">
            <Text className="text-sm" style={{ color: '#8A9099' }}>
              Clear log
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  )
}
