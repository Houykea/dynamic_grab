// The agent's button floats over every page, like a chat head: drag it anywhere, it settles at the nearest side and stays there.
// A red number counts what the agent has to tell, and a new message shows next to it for a moment.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { usePathname } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { nav } from '@/demo/store'
import { useAgentNews } from '@/lib/agent-news'
import { useT } from '@/lib/i18n'

const SIZE = 52
const EDGE = 14
const TABS = 72 // the bottom bar stays free
const PREVIEW = 7000 // ms a new message stays next to the button
const STORE = 'agent-bubble'

/** Not on the agent's own page, not on Try out EV (it has its own ask bar), and not where the driver adds photos: it would cover them. */
const HIDDEN = ['/assistant', '/loanrequest', '/tryev']

/** The side, and how far down as a part of the free height, so it fits every screen. */
type Place = { right: boolean; down: number }
const START: Place = { right: true, down: 0.27 }

export function AgentBubble() {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const here = usePathname()
  useEffect(() => {
    AsyncStorage.getItem(STORE).then((s) => setPlace(s ? (JSON.parse(s) as Place) : START), () => setPlace(START))
  }, [])
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {/* key: placed again when the screen changes size */}
      {box && place && !HIDDEN.includes(here) && <Bubble key={`${box.w}x${box.h}`} box={box} place={place} onPlace={setPlace} />}
    </View>
  )
}

function Bubble({ box, place, onPlace }: { box: { w: number; h: number }; place: Place; onPlace: (p: Place) => void }) {
  const { t } = useT()
  const { top, bottom } = useSafeAreaInsets()
  const { unread } = useAgentNews()
  const min = top + 8
  const max = Math.max(min, box.h - bottom - TABS - SIZE)
  const xOf = (right: boolean) => (right ? box.w - SIZE - EDGE : EDGE)
  const [at] = useState(() => new Animated.ValueXY({ x: xOf(place.right), y: min + place.down * (max - min) }))
  const from = useRef({ x: 0, y: 0 })
  const now = useRef({ x: xOf(place.right), y: min + place.down * (max - min) })
  const moved = useRef(false)
  const touchedAt = useRef(0)
  const [dragging, setDragging] = useState(false)

  const settle = () => {
    const right = now.current.x + SIZE / 2 > box.w / 2
    const next = { right, down: max > min ? (now.current.y - min) / (max - min) : 0 }
    now.current = { x: xOf(right), y: now.current.y }
    Animated.spring(at, { toValue: now.current, useNativeDriver: false, friction: 7 }).start()
    touchedAt.current = Date.now()
    setDragging(false)
    onPlace(next)
    AsyncStorage.setItem(STORE, JSON.stringify(next)).catch(() => {})
  }
  const [pan] = useState(() =>
    PanResponder.create({
      // Taken at the first touch: a fast mouse would leave the button before it moves
      onStartShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: () => {
        at.stopAnimation()
        from.current = now.current
        moved.current = false
      },
      onPanResponderMove: (_, g) => {
        // A small move is still a tap
        if (!moved.current && Math.hypot(g.dx, g.dy) <= 6) return
        if (!moved.current) setDragging(true)
        moved.current = true
        now.current = { x: Math.min(box.w - SIZE, Math.max(0, from.current.x + g.dx)), y: Math.min(max, Math.max(min, from.current.y + g.dy)) }
        at.setValue(now.current)
      },
      onPanResponderRelease: () => {
        const tap = !moved.current
        settle()
        if (tap) nav.push('assistant')
      },
      onPanResponderTerminate: settle,
      onPanResponderTerminationRequest: () => false,
    }),
  )

  // The newest message, once, for a moment
  const newest = unread[0]
  const [closed, setClosed] = useState<string | null>(null)
  useEffect(() => {
    if (!newest) return
    const id = setTimeout(() => setClosed(newest.key), PREVIEW)
    return () => clearTimeout(id)
  }, [newest?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const preview = newest && closed !== newest.key && !dragging ? newest : null

  const open = () => {
    // For the keyboard and screen readers. In a browser every touch ends with a click as well: that one is handled above
    if (Date.now() - touchedAt.current > 250) nav.push('assistant')
  }
  return (
    <Animated.View {...pan.panHandlers} style={[{ position: 'absolute', left: 0, top: 0, width: SIZE, height: SIZE, userSelect: 'none' }, { transform: at.getTranslateTransform() }]}>
      {preview && (
        <Pressable
          accessibilityRole="button"
          accessibilityLiveRegion="polite"
          onPress={open}
          className="absolute bg-white"
          style={[{ top: 2, width: Math.min(240, box.w - SIZE - EDGE * 3), minHeight: 48, justifyContent: 'center', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)' }, place.right ? { right: SIZE + 8 } : { left: SIZE + 8 }]}
        >
          <Text weight="semibold" className="text-primary" style={{ fontSize: 12, lineHeight: 18 }}>
            EV agent
          </Text>
          <Text numberOfLines={3} style={{ fontSize: 14, lineHeight: 20 }}>
            {t(preview.text, preview.vars)}
          </Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread.length ? `${t('EV agent')}, ${t('{n} new messages', { n: unread.length })}` : t('EV agent')}
        onPress={open}
        style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B7A45', boxShadow: dragging ? '0 8px 20px rgba(0, 0, 0, 0.3)' : '0 3px 10px rgba(0, 0, 0, 0.18)' }}
      >
        <Icon name="sparkle" size={22} color="#fff" />
      </Pressable>
      {unread.length > 0 && (
        <View pointerEvents="none" className="absolute items-center justify-center bg-danger" style={{ right: -4, top: -4, minWidth: 21, height: 21, borderRadius: 11, borderWidth: 2, borderColor: '#fff', paddingHorizontal: 4 }}>
          <Text weight="bold" style={{ color: '#fff', fontSize: 11, lineHeight: 15 }}>
            {unread.length > 9 ? '9+' : String(unread.length)}
          </Text>
        </View>
      )}
    </Animated.View>
  )
}
