import { Image, type ImageSourcePropType, View } from 'react-native'
import { Text } from '@/components/text'

/**
 * A bank's or EV maker's mark. Put its logo file in assets/logos/ and add it here, by partner id;
 * until then the mark is its initials.
 */
const LOGOS: Record<string, ImageSourcePropType> = {}
const COLORS: Record<string, string> = { 'p-aba': '#0B5C7A', 'p-oinion': '#0E7C66', 'p-byd': '#1C1C1C' }

export function Logo({ id, name, size = 48 }: { id: string; name: string; size?: number }) {
  const logo = LOGOS[id]
  const initials = name.split(/\s+/)[0].slice(0, 3).toUpperCase()
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: logo ? '#fff' : (COLORS[id] ?? '#33524A'), overflow: 'hidden' }} className="items-center justify-center border border-white">
      {logo ? (
        <Image source={logo} style={{ width: size * 0.8, height: size * 0.8 }} resizeMode="contain" accessibilityLabel={name} />
      ) : (
        <Text weight="bold" style={{ color: '#fff', fontSize: size / 3.4 }}>
          {initials}
        </Text>
      )}
    </View>
  )
}
