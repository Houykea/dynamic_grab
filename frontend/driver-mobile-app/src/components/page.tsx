// The parts every page is built from: green or glass top bar, bottom bar, lists, sections, buttons and fields.
import { StatusBar } from 'expo-status-bar'
import { Children, Fragment, useCallback, useRef, useState, type ReactNode, type RefObject } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance, type TextInputProps, type ViewProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Asset, type AssetName } from '@/components/asset'
import { Glass } from '@/components/glass'
import { Icon, type IconName } from '@/components/icon'
import { Popup } from '@/components/popup'
import { Text } from '@/components/text'
import { useT } from '@/lib/i18n'
import { nav, type Tab } from '@/lib/nav'
import { useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'

export const GREEN = '#0B7A45'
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
  { tab: 'index', label: 'Home', icon: 'home' },
  { tab: 'earnings', label: 'Earnings', icon: 'chart' },
  { tab: 'bookings', label: 'Bookings', icon: 'calendar' },
  { tab: 'inbox', label: 'Inbox', icon: 'chat' },
  { tab: 'account', label: 'Account', icon: 'user' },
]

export function BottomNav({ active }: { active: Tab }) {
  const { bottom } = useSafeAreaInsets()
  const { hasNews } = useDriver()
  // As in the demo design: plain tabs, grey until chosen, green when chosen
  return (
    <View className="flex-row border-t border-line bg-white" style={{ paddingBottom: bottom }}>
      {TABS.map(({ tab, label, icon }) => {
        const on = tab === active
        return (
          <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => !on && nav.tab(tab)} className="min-h-[56px] flex-1 items-center justify-center gap-0.5 py-1.5">
            <View>
              <Icon name={icon} size={22} color={on ? GREEN : '#66756c'} />
              {/* Something in the Inbox is waiting */}
              {tab === 'inbox' && hasNews && <View className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-danger" />}
            </View>
            <Text weight={on ? 'semibold' : 'regular'} numberOfLines={1} adjustsFontSizeToFit className={cn('px-0.5 text-center text-[11px] leading-4', on ? 'text-primary' : 'text-muted')}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
/** An icon in the top bar. */
export function IconButton({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  const { t } = useT()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t(label)} onPress={onPress} className="h-11 w-11 items-center justify-center rounded-full active:bg-surface">
      <Icon name={name} size={22} color="#17261d" />
    </Pressable>
  )
}

/** White top bar with the title, scrolling body and an optional bottom bar. */
export function Screen({ title, onBack, right, tabs, footer, partner, toEnd, scroller, hero, children }: { title: string; /** Replaces the white top bar, for example a green hero */ hero?: ReactNode; onBack?: () => void; right?: ReactNode; tabs?: ReactNode; footer?: ReactNode; partner?: boolean; /** Follow new content, as in a chat */ toEnd?: boolean; /** To scroll the page from outside */ scroller?: RefObject<ScrollViewInstance | null>; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets()
  const body = useRef<ScrollViewInstance>(null)
  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style={hero ? 'light' : 'dark'} />
      {hero ?? (
      <View className={cn('px-2 pb-1', partner ? 'bg-uc' : 'bg-white')} style={{ paddingTop: top + 4 }}>
        <View className="min-h-14 flex-row items-center">
          {onBack ? <IconButton name="back" label="Back" onPress={onBack} /> : <View className="w-2" />}
          <Text weight="bold" className={cn('flex-1 px-1 text-[19px]', partner ? 'text-white' : 'text-ink')} numberOfLines={1}>
            {title}
          </Text>
          {right}
          <View className="w-1" />
        </View>
      </View>
      )}
      <ScrollView ref={scroller ?? body} showsVerticalScrollIndicator={false} onContentSizeChange={() => toEnd && body.current?.scrollToEnd()} className="flex-1" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: tabs || footer ? 24 : 24 + bottom }}>
        {children}
      </ScrollView>
      {footer && (
        <View className="gap-2 border-t border-line px-4 pt-3" style={{ paddingBottom: 12 + (tabs ? 0 : bottom) }}>
          {footer}
        </View>
      )}
      {tabs}
    </KeyboardAvoidingView>
  )
}

export function Card({ className, ...props }: ViewProps) {
  return <View className={cn('rounded-2xl border border-line bg-surface p-4', className)} {...props} />
}

/** One line of a list: icon, title, a smaller line under it, and an arrow when it opens something. */
export function Row({ icon, title, sub, right, onPress }: { icon: IconName; title: string; sub?: string; right?: ReactNode; onPress?: () => void }) {
  const Wrapper = onPress ? Pressable : View
  return (
    <Wrapper accessibilityRole={onPress && 'button'} className="min-h-[72px] flex-row items-center gap-3 py-3 active:opacity-70" onPress={onPress}>
      <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-soft">
        <Icon name={icon} size={20} color={GREEN} />
      </View>
      <View className="flex-1">
        <Text weight="semibold">{title}</Text>
        {!!sub && <Text className="text-sm text-muted">{sub}</Text>}
      </View>
      {right}
      {onPress && <Icon name="chevron" size={22} color="#9AA1AA" />}
    </Wrapper>
  )
}

/** Bordered list with a line between rows. */
export function Group({ children }: { children: ReactNode }) {
  return (
    <View className="rounded-2xl border border-line bg-white px-4 py-1">
      {Children.toArray(children).map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <View className="h-px bg-line" />}
          {c}
        </Fragment>
      ))}
    </View>
  )
}

/** Nothing to show yet, and why. */
export function Empty({ pic, text }: { pic: AssetName; text: string }) {
  return (
    <Card className="items-center gap-2 py-8">
      <Asset name={pic} size={64} />
      <Text className="text-center text-muted">{text}</Text>
    </Card>
  )
}

export type Tile = { asset: AssetName; label: string; badge?: string; onPress: () => void }

/** Big shortcut cards, two to a row: easy to hit and to read. */
export function Tiles({ items }: { items: Tile[] }) {
  return (
    <View className="flex-row flex-wrap justify-between gap-y-3">
      {items.map((i) => (
        <Pressable key={i.label} accessibilityRole="button" onPress={i.onPress} className="min-h-28 w-[48.5%] items-center justify-center gap-1 rounded-2xl border border-line bg-surface p-3 active:border-primary">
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
      className={cn('min-h-[52px] items-center justify-center rounded-2xl px-4 active:opacity-80', outline ? 'border border-primary bg-white' : 'bg-primary')}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Text weight="semibold" className={cn('text-center text-base', outline ? 'text-primary' : 'text-white')}>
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
    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(11, 122, 69, 0.12)' }}>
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
        // as wide as its number needs, so an amount never breaks over two lines
        <View key={name} className="px-3 py-2.5" style={[{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto' }, i ? { borderLeftWidth: 1, borderLeftColor: '#DDE5DF' } : null]}>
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
      <View className="min-h-14 flex-row items-center rounded-2xl border-2 bg-white px-4" style={{ borderColor: focus ? GREEN : '#DDE5DF' }}>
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

/** Asks before something that cannot be taken back, in a popup. */
export function Confirm({ label, question, text, yes, onYes, busy }: { label: string; question: string; /** What it means, under the question */ text?: string; yes: string; onYes: () => void; busy?: boolean }) {
  const [ask, setAsk] = useState(false)
  const close = useCallback(() => setAsk(false), [])
  return (
    <>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => setAsk(true)} className="min-h-[52px] items-center justify-center rounded-2xl bg-white px-4 active:opacity-70" style={{ borderWidth: 1.5, borderColor: '#EBC4BF', opacity: busy ? 0.5 : 1 }}>
        <Text weight="semibold" style={{ color: RED }}>
          {label}
        </Text>
      </Pressable>
      {ask && (
        <Popup onClose={close}>
          <View className="items-center gap-2">
            <View className="mb-1 h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: '#FDECEA' }}>
              <Icon name="alert" size={28} color={RED} />
            </View>
            <Text weight="bold" className="text-center text-xl">
              {question}
            </Text>
            {!!text && <Text className="text-center text-sm text-muted">{text}</Text>}
          </View>
          <View className="flex-row gap-3">
            <Pressable accessibilityRole="button" onPress={close} className="min-h-[52px] flex-1 items-center justify-center rounded-2xl border border-line bg-white active:opacity-70">
              <Text weight="semibold">No</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                close()
                onYes()
              }}
              className="min-h-[52px] flex-1 items-center justify-center rounded-2xl px-2 active:opacity-80"
              style={{ backgroundColor: RED }}
            >
              <Text weight="semibold" style={{ color: '#fff' }}>
                {yes}
              </Text>
            </Pressable>
          </View>
        </Popup>
      )}
    </>
  )
}
