import { Image, Pressable, View } from 'react-native'
import { DemoTag } from '@/demo/ui/tag'
import { nav } from '@/demo/store'
import { useT, type Lang } from '@/lib/i18n'

// Banks and EVs for rent have their own banner with today's real prices: components/banner
const PICTURES = {
  charging: {
    alt: 'Save 15 percent on EV charging at partner stations',
    en: require('@/assets/banners/charging.webp'),
    km: require('@/assets/banners/km/charging.webp'),
    open: () => nav.offer('charge'),
  },
  invite: {
    alt: 'Invite a friend to drive an EV and get 40,000 riel',
    en: require('@/assets/banners/invite_friends.webp'),
    km: require('@/assets/banners/km/invite_friends.webp'),
    open: () => nav.push('invite'),
  },
} satisfies Record<string, Record<Lang, number> & { alt: string; open: () => void }>

export function PictureBanner({ name, still, plain }: { name: keyof typeof PICTURES; still?: boolean; /** Without the Demo tag */ plain?: boolean }) {
  const { lang, t } = useT()
  const p = PICTURES[name]
  return (
    <Pressable accessibilityRole={still ? 'image' : 'button'} accessibilityLabel={t(p.alt)} disabled={still} onPress={p.open} className="active:opacity-80">
      {/* The picture is placed over a box of its own shape: on the web it would stretch the box to the height of the file */}
      <View className="w-full overflow-hidden rounded-2xl" style={{ aspectRatio: 1536 / 666 }}>
        <Image source={p[lang]} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
        {!plain && (
          <View style={{ position: 'absolute', left: 10, bottom: 8 }}>
            <DemoTag />
          </View>
        )}
      </View>
    </Pressable>
  )
}
