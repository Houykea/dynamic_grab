// The big colour banners. Their prices are the lowest this driver can get today.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { Asset, type AssetName } from '@/components/asset'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { lowDailies, rankPackages, usd2 } from '@/data/loans'
import { nav } from '@/lib/nav'
import { useView } from '@/lib/store'

type Look = { chip: string; title: string; big: string; after: string; button: string; back: [string, string]; circle: string; ink: string; price: string; chipBack: string; chipText: string; buttonBack: string; buttonText: string }
type Info = Look & { from: 'bank' | 'maker'; daily: number }

const RENT = { back: ['#12A05E', '#0B7A45'], circle: 'rgba(255,255,255,0.10)', ink: '#FFFFFF', price: '#FFFFFF', chipBack: 'rgba(255,255,255,0.22)', chipText: '#FFFFFF', buttonBack: '#FFD42E', buttonText: '#17261d' } as const
const LOAN = { back: ['#FFD84D', '#E5A50A'], circle: 'rgba(255,255,255,0.22)', ink: '#2A2100', price: '#0F3D24', chipBack: '#0B7A45', chipText: '#FFFFFF', buttonBack: '#0F3D24', buttonText: '#FFD84D' } as const
const SWITCH = { back: ['#EDF8F0', '#E3F4E8'], circle: '#CDEBD5', ink: '#0F3D24', price: '#0B7A45', chipBack: '#0B7A45', chipText: '#FFFFFF', buttonBack: '#0B7A45', buttonText: '#FFFFFF' } as const

/** What there is to show: a loan the driver can get, and an EV they can rent. */
export function useBanners(): Info[] {
  const { products, models, offers, record } = useView()
  const packages = record ? models.flatMap((m) => rankPackages(products, m, null, record).fit) : []
  const loans = record ? packages.map((k) => k.low) : models.flatMap((m) => lowDailies(products, m))
  const lenders = record ? packages.map((k) => k.product) : products.filter((p) => models.some((m) => p.kinds.includes(m.kind)))
  const rents = offers.flatMap((o) => (o.rent ? [o.rent.daily] : []))
  // Only interest that the lenders publish
  const known = lenders.filter((p) => !p.rateEstimate)
  const [min, max] = [Math.min(...known.map((p) => p.rateMin)), Math.max(...known.map((p) => p.rateMax))]
  const rent = Math.min(...rents)
  return [
    ...(rents.length ? [{ ...RENT, back: [...RENT.back] as [string, string], from: 'maker' as const, daily: rent, chip: 'Pay As You Go', title: 'EV Rental from', big: usd2(rent).replace('.00', ''), after: '/ day', button: 'Start Renting' }] : []),
    ...(loans.length && known.length ? [{ ...LOAN, back: [...LOAN.back] as [string, string], from: 'bank' as const, daily: Math.min(...loans), chip: lenders.some((p) => p.info) ? 'Loans from banks' : "With Grab's bank partners", title: 'EV Smart Loan', big: min === max ? `${min}%` : `${min}–${max}%`, after: '/ year', button: 'Check my rate' }] : []),
  ]
}

/** Words on the left, pictures on the right, in the shape of our picture banners. */
function Slide({ b, art, onPress }: { b: Look; art: ReactNode; onPress: () => void }) {
  const id = useId()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="active:opacity-80">
      <View style={{ borderRadius: 16, overflow: 'hidden', aspectRatio: 1536 / 666, justifyContent: 'center', paddingLeft: 20 }}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={b.back[0]} />
              <Stop offset="1" stopColor={b.back[1]} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
        <View style={{ position: 'absolute', right: -36, top: -22, width: 200, height: 200, borderRadius: 100, backgroundColor: b.circle }} />
        <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 134 }}>
          {art}
        </View>
        <View className="items-start" style={{ width: '64%' }}>
          <View className="rounded-full" style={{ backgroundColor: b.chipBack, paddingHorizontal: 8 }}>
            <Text weight="semibold" numberOfLines={1} style={{ color: b.chipText, fontSize: 10, lineHeight: 17 }}>
              {b.chip}
            </Text>
          </View>
          <Text weight="bold" numberOfLines={1} style={{ color: b.ink, fontSize: 15, lineHeight: 23 }}>
            {b.title}
          </Text>
          <View className="flex-row items-center gap-1.5">
            <Text weight="bold" numberOfLines={1} style={{ color: b.price, fontSize: 32, lineHeight: 40, letterSpacing: -1 }}>
              {b.big}
            </Text>
            <Text weight="bold" numberOfLines={2} style={{ color: b.ink, fontSize: 12, lineHeight: 15, flexShrink: 1, maxWidth: 84 }}>
              {b.after}
            </Text>
          </View>
          <View className="rounded-full" style={{ backgroundColor: b.buttonBack, paddingHorizontal: 11, marginTop: 5 }}>
            <Text weight="bold" numberOfLines={1} style={{ color: b.buttonText, fontSize: 11, lineHeight: 22 }}>
              {b.button}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  )
}

/** A 3D picture placed by its right and top edge. */
function Pic({ name, size, right, top, turn = 0 }: { name: AssetName; size: number; right: number; top: number; turn?: number }) {
  return (
    <View style={{ position: 'absolute', right, top, transform: [{ rotate: `${turn}deg` }] }}>
      <Asset name={name} size={size} />
    </View>
  )
}

/** A phone showing a tick, for the loan banner. */
function Smartphone() {
  return (
    <View style={{ position: 'absolute', right: 40, top: 16, width: 66, height: 118, borderRadius: 13, backgroundColor: '#17261d', padding: 4, transform: [{ rotate: '-7deg' }] }}>
      <View style={{ flex: 1, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', paddingTop: 7, gap: 7 }}>
        <View style={{ width: 18, height: 4, borderRadius: 2, backgroundColor: '#17261d' }} />
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#0B7A45', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={21} color="#fff" />
        </View>
        <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: '#DDE5DF' }} />
        <View style={{ width: 26, height: 4, borderRadius: 2, backgroundColor: '#DDE5DF' }} />
        <View style={{ width: 40, height: 11, borderRadius: 6, backgroundColor: '#0B7A45' }} />
      </View>
    </View>
  )
}

export function Banner({ b }: { b: Info }) {
  const art =
    b.from === 'bank' ? (
      <>
        <Smartphone />
        <Pic name="money" size={46} right={8} top={96} />
      </>
    ) : (
      <>
        <Pic name="calendar" size={54} right={74} top={14} turn={-8} />
        <Pic name="tuktuk" size={104} right={8} top={44} />
      </>
    )
  return <Slide b={b} art={art} onPress={() => nav.ev(b.from === 'bank' ? 'loan' : 'rent')} />
}

/** From an LPG tuk-tuk to an EV: opens Try out EV. */
export function SwitchBanner({ onPress }: { onPress: () => void }) {
  return (
    <Slide
      b={{ ...SWITCH, back: [...SWITCH.back], chip: 'Switch with Grab', title: 'Switch LPG to EV', big: '$0', after: 'No Upfront Payment', button: 'See EV offers' }}
      onPress={onPress}
      art={
        <>
          <Pic name="tuktuk" size={116} right={10} top={30} />
          <Pic name="bolt" size={38} right={96} top={14} />
        </>
      }
    />
  )
}

/** The live banner for loans or for rentals, if there is one. */
export function EvBanner({ from }: { from: Info['from'] }) {
  const b = useBanners().find((x) => x.from === from)
  return b ? <Banner b={b} /> : null
}

const GAP = 8 // between two banners, so the edge of the next one never shows
const TURN = 5000 // ms each banner stays before the next one slides in

type Slide = [key: string, slide: ReactNode]

/** Pictures side by side, one per swipe, with a dot for each. `auto`: they also turn by themselves; a swipe starts the wait again. */
export function Slides({ slides, auto = false }: { slides: Slide[]; auto?: boolean }) {
  const [width, setWidth] = useState(0)
  const [index, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const list = useRef<ScrollViewInstance>(null)
  const count = slides.length
  useEffect(() => {
    if (!auto || !width || held || count < 2) return
    const id = setTimeout(() => list.current?.scrollTo({ x: ((index + 1) % count) * (width + GAP), animated: true }), TURN)
    return () => clearTimeout(id)
  }, [auto, width, held, count, index])
  return (
    <View className="gap-2" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={list}
        horizontal
        style={{ marginHorizontal: -GAP / 2 }}
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={64}
        onTouchStart={() => setHeld(true)}
        onTouchEnd={() => setHeld(false)}
        onTouchCancel={() => setHeld(false)}
        onScroll={(e) => width && setIndex(Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / (width + GAP))))}
      >
        {slides.map(([key, slide]) => (
          <View key={key} style={{ width: width + GAP, paddingHorizontal: GAP / 2, flexGrow: 1 }}>
            {slide}
          </View>
        ))}
      </ScrollView>
      {count > 1 && (
        <View className="flex-row justify-center gap-1.5">
          {slides.map(([key], i) => (
            <View key={key} style={{ height: 7, borderRadius: 4, width: i === index ? 16 : 7, backgroundColor: i === index ? '#0B7A45' : '#DDE5DF' }} />
          ))}
        </View>
      )}
    </View>
  )
}
