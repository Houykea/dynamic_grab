import { Image } from 'react-native'

// 3D pictures made for this app (assets/icons3d)
const ASSETS = {
  tuktuk: require('@/assets/icons3d/tuktuk.png'),
  bolt: require('@/assets/icons3d/bolt.png'),
  calendar: require('@/assets/icons3d/calendar.png'),
  crown: require('@/assets/icons3d/crown.png'),
  money: require('@/assets/icons3d/money.png'),
}

export function Asset({ name, size = 48 }: { name: keyof typeof ASSETS; size?: number }) {
  return <Image source={ASSETS[name]} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />
}
