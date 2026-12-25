import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import type { ReactNode } from 'react'
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

// Liquid glass on a white page: Apple's real glass on iOS 26+, a frosted pane with a soft shadow elsewhere.
const NATIVE_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable()

const webGlass = (strong: boolean) =>
  Platform.OS === 'web'
    ? ({
        backdropFilter: `blur(${strong ? 28 : 20}px) saturate(180%)`,
        WebkitBackdropFilter: `blur(${strong ? 28 : 20}px) saturate(180%)`,
        boxShadow: '0 4px 20px rgba(28, 28, 28, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
      } as ViewStyle)
    : null

/** A pane of glass. `tint` gives it a light green body, `strong` blurs more. */
export function Glass({ children, style, tint, strong, radius = 24 }: { children?: ReactNode; style?: StyleProp<ViewStyle>; tint?: boolean; strong?: boolean; radius?: number }) {
  if (NATIVE_GLASS) {
    return (
      <GlassView glassEffectStyle="regular" tintColor={tint ? 'rgba(11, 122, 69, 0.18)' : undefined} style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
        {children}
      </GlassView>
    )
  }
  return (
    <View
      style={[
        {
          borderRadius: radius,
          borderWidth: 1,
          borderColor: '#DDE5DF',
          backgroundColor: tint ? 'rgba(230, 247, 237, 0.85)' : 'rgba(255, 255, 255, 0.8)',
          overflow: 'hidden',
        },
        webGlass(!!strong),
        style,
      ]}
    >
      {children}
    </View>
  )
}

/** Plain white page behind the glass. */
export function GlassBackdrop() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} />
}
