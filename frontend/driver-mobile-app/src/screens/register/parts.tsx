// Small pieces the registration pages share.
import { Zap } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useT } from '@/lib/i18n'

export const GREEN = '#0B7A45'
export const GREY = '#6B7280'

/** Soft blue light at the top fading to white, behind the welcome page. */
export function Backdrop() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E6ECFE" />
          <Stop offset="0.45" stopColor="#F4F6FE" />
          <Stop offset="1" stopColor="#FFFFFF" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#sky)" />
    </Svg>
  )
}

/** The app's mark: a bolt on a green disc. */
export function Mark({ size = 112 }: { size?: number }) {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="GrabEV"
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', borderWidth: size * 0.04, borderColor: '#3FA36F' },
        Platform.OS === 'web' ? ({ boxShadow: '0 18px 40px rgba(11, 122, 69, 0.28)' } as object) : { shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
      ]}
    >
      <Zap size={size * 0.5} color="#fff" fill="#fff" />
    </View>
  )
}

export function GoogleG({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" />
      <Path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" />
      <Path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" />
      <Path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z" />
    </Svg>
  )
}

export function AppleLogo({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#000"
        d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"
      />
    </Svg>
  )
}

/** The X in the top corner of a page that is closed, not left with Back. */
export function CloseBar({ onClose, right }: { onClose: () => void; right?: ReactNode }) {
  return (
    <View className="min-h-12 flex-row items-center justify-between px-3">
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} className="h-11 w-11 items-center justify-center rounded-full active:bg-surface">
        <Text weight="bold" className="text-3xl" style={{ lineHeight: 34 }}>
          ×
        </Text>
      </Pressable>
      {right}
    </View>
  )
}

/** A label above a rounded box, as in Grab's own registration page. */
export function LabeledInput({ label, required, trailing, ...input }: TextInputProps & { label: string; required?: boolean; trailing?: ReactNode }) {
  const { t, lang } = useT()
  const [focus, setFocus] = useState(false)
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text className="text-sm" style={{ color: '#374151' }}>
        {t(label) + (required ? ' *' : '')}
      </Text>
      <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1.5, borderColor: focus ? GREEN : '#DDE5DF', backgroundColor: '#fff', paddingHorizontal: 14 }}>
        <TextInput
          accessibilityLabel={t(label)}
          autoCorrect={false}
          placeholderTextColor="#9CA3AF"
          {...input}
          onFocus={(e) => {
            setFocus(true)
            input.onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocus(false)
            input.onBlur?.(e)
          }}
          style={[{ flex: 1, minWidth: 0, paddingVertical: 12, fontSize: 17, color: '#17261d', fontFamily: lang === 'km' ? 'KantumruyPro_400Regular' : 'Inter_400Regular' }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
        {trailing}
      </View>
    </View>
  )
}

/** A box that opens a list, like the City and country-code boxes. */
export function Select({ label, required, value, options, onChange, width }: { label: string; required?: boolean; value: string; options: string[]; onChange: (v: string) => void; width?: number }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  return (
    <View style={{ gap: 6, width, flex: width ? undefined : 1 }}>
      <Text className="text-sm" style={{ color: '#374151' }}>
        {t(label) + (required ? ' *' : '')}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(label)}
        onPress={() => setOpen(!open)}
        style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, borderWidth: 1.5, borderColor: open ? GREEN : '#17261d', backgroundColor: '#fff', paddingHorizontal: 14 }}
      >
        <Text style={{ fontSize: 17 }}>{value}</Text>
        <Icon name="down" size={18} color="#17261d" />
      </Pressable>
      {open && (
        <View style={{ borderRadius: 12, borderWidth: 1, borderColor: '#DDE5DF', backgroundColor: '#fff', overflow: 'hidden' }}>
          {options.map((o) => (
            <Pressable
              key={o}
              accessibilityRole="button"
              onPress={() => {
                onChange(o)
                setOpen(false)
              }}
              className="min-h-12 justify-center px-4 active:bg-surface"
              style={{ backgroundColor: o === value ? '#E8F3EC' : undefined }}
            >
              <Text weight={o === value ? 'semibold' : 'regular'}>{o}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  )
}
