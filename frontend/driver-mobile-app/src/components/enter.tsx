import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, Platform, type StyleProp, type ViewStyle } from 'react-native'

/** Fades in and slides up a little. `delay` (ms) makes things in a group come one after another. */
export function Enter({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 320, delay, useNativeDriver: Platform.OS !== 'web' }).start()
  }, [v, delay])
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{children}</Animated.View>
}
