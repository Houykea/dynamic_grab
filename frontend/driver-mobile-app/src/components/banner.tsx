// The big colour banners. Their prices are the lowest this driver can get today, or the lowest anyone asks until Grab has checked them.
import { useState, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Asset, type AssetName } from '@/components/asset'
import { Text } from '@/components/text'
import { lowDailies, rankPackages, usd2 } from '@/data/loans'
import { nav } from '@/lib/nav'
import { useView } from '@/lib/store'

type Info = { from: 'bank' | 'maker'; title: string; line: string; button: string; daily: number; pic: AssetName; back: string; circle: string; ink: string; price: string; chip: string; chipText: string }

/** What there is to show: a loan the driver can get, and an EV they can rent. */
export function useBanners(): Info[] {
  const { products, models, offers, record } = useView()
  const loans = models.flatMap((m) => (record ? rankPackages(products, m, null, record).fit.map((k) => k.low) : lowDailies(products, m)))
  const rents = offers.flatMap((o) => (o.rent ? [o.rent.daily] : []))
  return [
    ...(loans.length
      ? [{ from: 'bank', title: 'Own your EV', line: 'Loans from banks', button: 'See loans', daily: Math.min(...loans), pic: 'tuktuk', back: '#FFC72C', circle: '#FFD75E', ink: '#3A2A00', price: '#0F3D24', chip: '#0F3D24', chipText: '#FFD84D' } as const]
      : []),
    ...(rents.length
      ? [{ from: 'maker', title: 'Rent an EV', line: 'No loan needed', button: 'See rentals', daily: Math.min(...rents), pic: 'tuktuk', back: '#E3F4EA', circle: '#BFE5CE', ink: '#0F3D24', price: '#008F45', chip: '#008F45', chipText: '#FFFFFF' } as const]
      : []),
  ]
}

export function Banner({ b }: { b: Info }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.offer(b.from === 'bank' ? 'loan' : 'rent')} className="active:opacity-80">
      <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: b.back, minHeight: 164, padding: 16, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ position: 'absolute', right: -40, top: -20, width: 210, height: 210, borderRadius: 105, backgroundColor: b.circle }} />
        <View className="flex-1 items-start">
          <Text weight="bold" className="text-xl" style={{ color: b.ink }}>
            {b.title}
          </Text>
          <Text className="text-sm" style={{ color: b.ink }}>
            {b.line}
          </Text>
          <View className="flex-row flex-wrap items-baseline gap-x-1.5">
            <Text className="text-sm" style={{ color: b.ink }}>
              from
            </Text>
            <Text weight="bold" className="text-3xl" style={{ color: b.price }}>
              {usd2(b.daily)}
            </Text>
            <Text className="text-sm" style={{ color: b.ink }}>
              a day
            </Text>
          </View>
          <View className="mt-1 rounded-full px-4 py-1" style={{ backgroundColor: b.chip }}>
            <Text weight="semibold" className="text-sm" style={{ color: b.chipText }}>
              {b.button}
            </Text>
          </View>
        </View>
        <Asset name={b.pic} size={116} />
      </View>
    </Pressable>
  )
}

/** The live banner for loans or for rentals, if there is one. */
export function EvBanner({ from }: { from: Info['from'] }) {
  const b = useBanners().find((x) => x.from === from)
  return b ? <Banner b={b} /> : null
}

/** One banner per swipe, and `last` as the last one. */
export function Carousel({ items, last }: { items: Info[]; last?: ReactNode }) {
  const [width, setWidth] = useState(0)
  const [index, setIndex] = useState(0)
  const slides: [key: string, slide: ReactNode][] = [...items.map((b) => [b.from, <Banner key={b.from} b={b} />] as [string, ReactNode]), ...(last ? [['last', last] as [string, ReactNode]] : [])]
  return (
    <View className="gap-2" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={64} onScroll={(e) => width && setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {slides.map(([key, slide]) => (
          <View key={key} style={{ width }}>
            {slide}
          </View>
        ))}
      </ScrollView>
      {slides.length > 1 && (
        <View className="flex-row justify-center gap-1.5">
          {slides.map(([key], i) => (
            <View key={key} style={{ height: 6, borderRadius: 3, width: i === index ? 20 : 6, backgroundColor: i === index ? '#008F45' : '#E8EAED' }} />
          ))}
        </View>
      )}
    </View>
  )
}
