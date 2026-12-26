// The way to an EV, drawn as a road: one stop for each step, and the driver's EV at the step they are on.
// Loans and rentals each have their own road and colour, the same colours as their banners on Home.
import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Text } from '@/components/text'
import { useT } from '@/lib/i18n'
import type { Way } from '@/lib/nav'

export const LANE: Record<Way, { back: string; ink: string; stops: string[] }> = {
  loan: { back: '#FFC72C', ink: '#3A2A00', stops: ['Pick EV', 'Pay first', 'Bank', 'Apply'] },
  rent: { back: '#BFE5CE', ink: '#0F3D24', stops: ['Pick EV', 'Plan', 'Ask'] },
}

const EV = 60

/** The road alone. `at` is the stop the driver is on; without it nothing is started yet. */
export function RoadLine({ way, at }: { way: Way; at?: number }) {
  const { t } = useT()
  const { back, ink, stops } = LANE[way]
  const here = at ?? 0
  const [drive] = useState(() => new Animated.Value(Math.max(here - 1, 0)))
  // The EV drives from the stop before to this one
  useEffect(() => {
    let gone = false
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (gone) return
      if (still) drive.setValue(here)
      else Animated.timing(drive, { toValue: here, duration: 800, delay: 150, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start()
    })
    return () => {
      gone = true
    }
  }, [drive, here])
  const middle = (i: number) => `${((i + 0.5) / stops.length) * 100}%` as const
  return (
    <View accessible accessibilityLabel={at === undefined ? stops.map((s) => t(s)).join(', ') : `${t('Step {n} of {all}', { n: at + 1, all: stops.length })}: ${t(stops[at])}`}>
      <View style={{ height: EV - 6 }}>
        <Animated.View style={{ position: 'absolute', top: 0, marginLeft: -EV / 2, left: drive.interpolate({ inputRange: [0, stops.length - 1], outputRange: [middle(0), middle(stops.length - 1)] }) }}>
          {/* The picture looks to the left; the road goes to the right */}
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Asset name="tuktuk" size={EV} />
          </View>
        </Animated.View>
      </View>
      <View style={{ height: 24, justifyContent: 'center' }}>
        <View style={{ height: 12, borderRadius: 6, backgroundColor: ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' }}>
          {Array.from({ length: 14 }, (_, i) => (
            <View key={i} style={{ width: 9, height: 2, backgroundColor: back }} />
          ))}
        </View>
        {stops.map((s, i) => {
          const done = at !== undefined && i < at
          return (
            <View key={s} style={{ position: 'absolute', left: middle(i), marginLeft: -12, width: 24, height: 24, borderRadius: 12, borderWidth: 4, borderColor: ink, backgroundColor: done ? ink : '#fff', alignItems: 'center', justifyContent: 'center' }}>
              {done && (
                <Text weight="bold" style={{ color: back, fontSize: 12, lineHeight: 16 }}>
                  ✓
                </Text>
              )}
              {i === at && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ink }} />}
            </View>
          )
        })}
      </View>
      <View className="flex-row pt-1">
        {stops.map((s, i) => (
          <Text key={s} weight={i === at ? 'bold' : 'regular'} className="flex-1 text-center text-sm" style={{ color: ink }}>
            {s}
          </Text>
        ))}
      </View>
    </View>
  )
}

/** The top of a loan or rental page: what to decide now, and the road. `first`: right under the title bar. */
export function Road({ way, at, title, text, first = true }: { way: Way; at?: number; title: string; text?: string; first?: boolean }) {
  const { back, ink } = LANE[way]
  return (
    <View style={{ backgroundColor: back, marginHorizontal: -16, marginTop: first ? -16 : 0, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14, gap: 6 }}>
      <Text weight="bold" className="text-2xl" style={{ color: ink }}>
        {title}
      </Text>
      {!!text && <Text style={{ color: ink }}>{text}</Text>}
      <RoadLine way={way} at={at} />
    </View>
  )
}

/** The same stops from top to bottom, for a narrow card. */
export function RoadDown({ way }: { way: Way }) {
  const { back, ink, stops } = LANE[way]
  return (
    <View>
      <View style={{ position: 'absolute', left: 5, top: 12, bottom: 12, width: 10, borderRadius: 5, backgroundColor: ink, alignItems: 'center', justifyContent: 'space-evenly' }}>
        {stops.flatMap((s) => [
          <View key={s} style={{ width: 2, height: 6, backgroundColor: back }} />,
          <View key={`${s}2`} style={{ width: 2, height: 6, backgroundColor: back }} />,
        ])}
      </View>
      {stops.map((s) => (
        <View key={s} className="flex-row items-center gap-2" style={{ minHeight: 40 }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 4, borderColor: ink, backgroundColor: '#fff' }} />
          <Text className="flex-1 text-xs" style={{ color: ink }}>
            {s}
          </Text>
        </View>
      ))}
    </View>
  )
}
