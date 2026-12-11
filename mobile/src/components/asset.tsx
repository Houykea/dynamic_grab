import { Asset as ExpoAsset } from 'expo-asset'
import { Image, Pressable, View } from 'react-native'
import { Text } from '@/components/ui/text'

// 3D icon set generated for this app (assets/icons3d)
const ASSETS = {
  tuktuk: require('@/assets/icons3d/tuktuk.png'),
  wallet: require('@/assets/icons3d/wallet.png'),
  bolt: require('@/assets/icons3d/bolt.png'),
  wrench: require('@/assets/icons3d/wrench.png'),
  shield: require('@/assets/icons3d/shield.png'),
  chat: require('@/assets/icons3d/chat.png'),
  calendar: require('@/assets/icons3d/calendar.png'),
  bulb: require('@/assets/icons3d/bulb.png'),
  crown: require('@/assets/icons3d/crown.png'),
  gift: require('@/assets/icons3d/gift.png'),
  phone: require('@/assets/icons3d/phone.png'),
  money: require('@/assets/icons3d/money.png'),
  battery: require('@/assets/icons3d/battery.png'),
  chart: require('@/assets/icons3d/chart.png'),
  pin: require('@/assets/icons3d/pin.png'),
  truck: require('@/assets/icons3d/truck.png'),
  plug: require('@/assets/icons3d/link.png'),
}

export type AssetName = keyof typeof ASSETS

/** Image URL for an asset, for non-React-Native renderers such as Leaflet on web. */
export function assetUri(name: AssetName): string {
  return ExpoAsset.fromModule(ASSETS[name]).uri
}

export function Asset({ name, size = 48, onLoad }: { name: AssetName; size?: number; onLoad?: () => void }) {
  return <Image source={ASSETS[name]} style={{ width: size, height: size }} resizeMode="contain" onLoad={onLoad} fadeDuration={0} />
}

export type Tile = { asset: AssetName; label: string; badge?: string; onPress?: () => void }

/** Big shortcut cards, two to a row: easy to hit and to read. */
export function Tiles({ items }: { items: Tile[] }) {
  return (
    <View className="flex-row flex-wrap justify-between gap-y-3">
      {items.map((i) => (
        <Pressable
          key={i.label}
          accessibilityRole="button"
          onPress={i.onPress}
          className="min-h-28 w-[48.5%] items-center justify-center gap-1 rounded-2xl border border-line bg-surface p-3 active:border-primary"
        >
          <View className="h-16 w-16 items-center justify-center rounded-full bg-primary-soft">
            <Asset name={i.asset} size={50} />
          </View>
          <Text weight="semibold" className="text-center text-base">
            {i.label}
          </Text>
          {i.badge && (
            <View className="absolute right-2 top-2 rounded-full bg-badge px-2.5">
              <Text weight="bold" className="text-xs text-white">
                {i.badge}
              </Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  )
}
