import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

export type Props = { onClose: () => void; children: ReactNode }

/** The dimmed page and the white card in the middle of it. A tap outside the card closes it. */
export function PopupBody({ onClose, children }: Props) {
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
      <Pressable accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(13, 24, 18, 0.5)' }]} />
      <View accessibilityViewIsModal accessibilityRole="alert" className="w-full bg-white" style={{ maxWidth: 360, borderRadius: 24, padding: 20, gap: 16, boxShadow: '0 16px 40px rgba(13, 24, 18, 0.25)' }}>
        {children}
      </View>
    </View>
  )
}
