import { Asset as ExpoAsset } from 'expo-asset'
import { Image } from 'react-native'

// 3D pictures made for this app (assets/icons3d)
const ASSETS = {
  tuktuk: require('@/assets/icons3d/tuktuk.png'),
  bolt: require('@/assets/icons3d/bolt.png'),
  calendar: require('@/assets/icons3d/calendar.png'),
  crown: require('@/assets/icons3d/crown.png'),
  money: require('@/assets/icons3d/money.png'),
  chart: require('@/assets/icons3d/chart.png'),
  chat: require('@/assets/icons3d/chat.png'),
}
export type AssetName = keyof typeof ASSETS

/** The picture's address, for the web map, which is not drawn by React Native. */
export const assetUri = (name: AssetName) => ExpoAsset.fromModule(ASSETS[name]).uri

export function Asset({ name, size = 48, onLoad }: { name: AssetName; size?: number; onLoad?: () => void }) {
  return <Image source={ASSETS[name]} style={{ width: size, height: size }} resizeMode="contain" onLoad={onLoad} fadeDuration={0} />
}
