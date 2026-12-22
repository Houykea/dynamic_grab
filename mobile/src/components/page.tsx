// The parts every page is built from: glass top bar, bottom bar, sections, buttons and fields.
import { useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type TextInputProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Glass, GlassBackdrop } from '@/components/glass'
import { Icon, type IconName } from '@/components/icon'
import { Text } from '@/components/text'
import { useT } from '@/lib/i18n'
import { nav, type Tab } from '@/lib/nav'
import { cn } from '@/lib/utils'

export const GREEN = '#008F45'
export const RED = '#C0392B'

export function LangToggle() {
  const { lang, setLang } = useT()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Switch language / ប្តូរភាសា"
      onPress={() => setLang(lang === 'km' ? 'en' : 'km')}
      className="min-h-12 justify-center rounded-full border border-line bg-white px-4"
    >
      <Text weight="semibold" className="text-sm">
        {lang === 'km' ? 'EN' : 'ខ្មែរ'}
      </Text>
    </Pressable>
  )
}

const TABS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: 'index', label: 'EV Smart Loan', icon: 'bank' },
  { tab: 'updates', label: 'Updates', icon: 'bell' },
  { tab: 'account', label: 'Account', icon: 'user' },
]

export function BottomNav({ active }: { active: Tab }) {
  const { bottom } = useSafeAreaInsets()
  const { lang } = useT()
  return (
    <View className="flex-row border-t border-line bg-white" style={{ paddingBottom: bottom }}>
      {TABS.map(({ tab, label, icon }) => {
        const on = tab === active
        return (
          <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => !on && nav.tab(tab)} className="min-h-16 flex-1 items-center justify-center gap-0.5 py-1.5">
            <View className="rounded-full px-4 py-1" style={{ backgroundColor: on ? '#E6F7ED' : 'transparent' }}>
              <Icon name={icon} size={24} color={on ? GREEN : '#5E6670'} />
            </View>
            <Text weight={on ? 'bold' : 'regular'} numberOfLines={1} className="text-xs" style={{ color: on ? GREEN : '#1C1C1C' }}>
              {/* the full Khmer name does not fit under the icon */}
              {lang === 'km' && tab === 'index' ? 'កម្ចីឆ្លាតវៃ' : label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Full-screen glass page: colour wash behind, a glass top bar, scrolling content. */
export function GlassPage({ title, onBack, tabs, footer, children }: { title: string; onBack?: () => void; tabs?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets()
  const { t } = useT()
  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <GlassBackdrop />
      <View style={{ paddingTop: top + 6, paddingHorizontal: 12, paddingBottom: 6 }}>
        <Glass strong radius={22} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
          {onBack ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={onBack} className="h-12 w-12 items-center justify-center rounded-full active:opacity-60">
              <Icon name="back" />
            </Pressable>
          ) : (
            <View className="w-3" />
          )}
          <Text weight="bold" className="flex-1 px-1 text-xl" numberOfLines={1}>
            {title}
          </Text>
          <LangToggle />
          <View className="w-1" />
        </Glass>
      </View>
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 14, paddingBottom: tabs || footer ? 24 : 24 + bottom }}>
        {children}
      </ScrollView>
      {footer && (
        <View style={{ paddingHorizontal: 12, paddingBottom: 10 + (tabs ? 0 : bottom) }}>
          <Glass strong style={{ padding: 12, gap: 8 }}>
            {footer}
          </Glass>
        </View>
      )}
      {tabs}
    </KeyboardAvoidingView>
  )
}

export function Section({ title, right, children, tint }: { title: string; right?: ReactNode; children: ReactNode; tint?: boolean }) {
  return (
    <Glass tint={tint} style={{ padding: 16, gap: 10 }}>
      <View className="flex-row items-center justify-between">
        <Text weight="bold" className="text-lg">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </Glass>
  )
}

export function Fact({ name, value, strong }: { name: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row justify-between gap-3">
      <Text className="flex-1 text-muted">{name}</Text>
      <Text weight={strong ? 'bold' : 'semibold'} className={strong ? 'text-primary' : ''}>
        {value}
      </Text>
    </View>
  )
}

export function BigButton({ label, onPress, outline, disabled }: { label: string; onPress: () => void; outline?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={cn('min-h-14 items-center justify-center rounded-full px-4 active:opacity-80', outline ? 'border-2 border-primary bg-white' : 'bg-primary')}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Text weight="bold" className={cn('text-center text-lg', outline ? 'text-primary' : 'text-white')}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Glass segmented control: the chosen item is a solid green pill. */
export function GlassTabs({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <Glass radius={20} style={{ padding: 4, flexDirection: 'row' }}>
      {items.map((i) => {
        const on = value === i
        return (
          <Pressable key={i} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(i)} className={cn('min-h-11 flex-1 items-center justify-center rounded-2xl px-2', on && 'bg-primary')}>
            <Text key={String(on)} weight="semibold" className={cn('text-center text-sm', on ? 'text-white' : 'text-ink')}>
              {i}
            </Text>
          </Pressable>
        )
      })}
    </Glass>
  )
}

export function Chip({ label }: { label: string }) {
  return (
    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(0, 143, 69, 0.12)' }}>
      <Text weight="semibold" className="text-xs text-primary">
        {label}
      </Text>
    </View>
  )
}

/** Two or three facts side by side in one soft panel. */
export function StatRow({ items }: { items: [name: string, value: string][] }) {
  return (
    <View className="flex-row rounded-2xl" style={{ backgroundColor: '#F4F6F5' }}>
      {items.map(([name, value], i) => (
        <View key={name} className="flex-1 px-3 py-2.5" style={i ? { borderLeftWidth: 1, borderLeftColor: '#E3E6EA' } : undefined}>
          <Text className="text-xs text-muted">{name}</Text>
          <Text weight="bold" className="text-base">
            {value}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** One labelled box to type in. A password can be shown while typing. */
export function Field({ label, hint, secret, ...input }: TextInputProps & { label: string; hint?: string; secret?: boolean }) {
  const { t, lang } = useT()
  const [show, setShow] = useState(false)
  const [focus, setFocus] = useState(false)
  return (
    <View className="gap-1.5">
      <Text weight="semibold">{label}</Text>
      <View className="min-h-14 flex-row items-center rounded-2xl border-2 bg-white px-4" style={{ borderColor: focus ? GREEN : '#E3E6EA' }}>
        <TextInput
          accessibilityLabel={t(label)}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor="#9AA1AA"
          {...input}
          secureTextEntry={secret && !show}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          className="flex-1 py-3 text-base text-ink"
          // The box itself shows the focus, so the browser's own outline is off
          style={[{ fontFamily: lang === 'km' ? 'KantumruyPro_400Regular' : 'Inter_400Regular', minWidth: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
        {secret && (
          <Pressable accessibilityRole="button" onPress={() => setShow(!show)} className="min-h-12 justify-center pl-3">
            <Text weight="semibold" className="text-sm text-primary">
              {show ? 'Hide' : 'Show'}
            </Text>
          </Pressable>
        )}
      </View>
      {hint && <Text className="text-xs text-muted">{hint}</Text>}
    </View>
  )
}

/** Something went wrong, in one line. */
export function Problem({ text }: { text: string }) {
  return (
    <View accessibilityRole="alert" className="rounded-2xl px-4 py-3" style={{ backgroundColor: '#FDECEA' }}>
      <Text weight="semibold" style={{ color: RED }}>
        {text}
      </Text>
    </View>
  )
}

/** Asks before something that cannot be taken back: the first tap shows the question. */
export function Confirm({ label, question, yes, onYes, busy }: { label: string; question: string; yes: string; onYes: () => void; busy?: boolean }) {
  const [ask, setAsk] = useState(false)
  if (!ask)
    return (
      <Pressable accessibilityRole="button" onPress={() => setAsk(true)} className="min-h-12 items-center justify-center active:opacity-60">
        <Text weight="semibold" style={{ color: RED }}>
          {label}
        </Text>
      </Pressable>
    )
  return (
    <View className="gap-2 rounded-2xl p-3" style={{ backgroundColor: '#FDECEA' }}>
      <Text weight="semibold" className="text-center">
        {question}
      </Text>
      <View className="flex-row gap-2">
        <Pressable accessibilityRole="button" onPress={() => setAsk(false)} className="min-h-12 flex-1 items-center justify-center rounded-full bg-white">
          <Text weight="semibold">No</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={onYes} className="min-h-12 flex-1 items-center justify-center rounded-full px-2" style={{ backgroundColor: RED, opacity: busy ? 0.5 : 1 }}>
          <Text weight="semibold" style={{ color: '#fff' }}>
            {yes}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
