import { useEffect, useRef, useState } from 'react'
import { Image, Pressable, ScrollView, View } from 'react-native'
import type { Offer } from '@/data/offerData'
import type { OfferId } from '@/data/types'
import { useT, type Lang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const BANNERS: Record<Lang, Record<string, number>> = {
  en: {
    charging: require('@/assets/banners/charging.png'),
    invite_friends: require('@/assets/banners/invite_friends.png'),
    own_as_you_drive: require('@/assets/banners/own_as_you_drive.png'),
    pay_as_you_go: require('@/assets/banners/pay_as_you_go.png'),
    smart_loan: require('@/assets/banners/smart_loan.png'),
    trade_in: require('@/assets/banners/trade_in.png'),
  },
  km: {
    charging: require('@/assets/banners/km/charging.png'),
    invite_friends: require('@/assets/banners/km/invite_friends.png'),
    own_as_you_drive: require('@/assets/banners/km/own_as_you_drive.png'),
    pay_as_you_go: require('@/assets/banners/km/pay_as_you_go.png'),
    smart_loan: require('@/assets/banners/km/smart_loan.png'),
    trade_in: require('@/assets/banners/km/trade_in.png'),
  },
}

/** `src` is the web path from the offer data, e.g. /banners/charging.png */
export function BannerImg({ src, alt }: { src: string; alt: string }) {
  const { lang, t } = useT()
  const source = BANNERS[lang][src.split('/').pop()!.replace('.png', '')]
  // All banners are 1536 x 666. The box keeps that shape and the picture fills it.
  // (On web an image gets its file height, 666 px, which stretched the banner box. The picture is placed over the box so it cannot.)
  return (
    <View className="w-full overflow-hidden rounded-2xl" style={{ aspectRatio: 1536 / 666 }}>
      <Image source={source} accessibilityLabel={t(alt)} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
    </View>
  )
}

export function Banner({ offer, onOpen }: { offer: Offer; onOpen: (id: OfferId) => void }) {
  return (
    <Pressable onPress={() => onOpen(offer.id)} className="active:opacity-80">
      <BannerImg src={offer.img} alt={offer.alt} />
    </Pressable>
  )
}

/** One slide per swipe. */
export function Carousel({ offers, onOpen }: { offers: Offer[]; onOpen: (id: OfferId) => void }) {
  const [width, setWidth] = useState(0)
  const [index, setIndex] = useState(0)
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)

  useEffect(() => {
    if (!width) return
    const id = setTimeout(() => {
      const next = (index + 1) % offers.length
      scroll.current?.scrollTo({ x: next * width, animated: true })
      setIndex(next)
    }, 5000)
    return () => clearTimeout(id)
  }, [index, width, offers.length])
  return (
    <View className="gap-2" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {offers.map((o) => (
          <View key={o.id} style={{ width }}>
            <Banner offer={o} onOpen={onOpen} />
          </View>
        ))}
      </ScrollView>
      <View className="flex-row justify-center gap-1.5">
        {offers.map((o, i) => (
          <View key={o.id} className={cn('h-1.5 rounded-full', i === index ? 'w-5 bg-primary' : 'w-1.5 bg-line')} />
        ))}
      </View>
    </View>
  )
}
