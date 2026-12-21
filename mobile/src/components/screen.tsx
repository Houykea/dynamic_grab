import { useFocusEffect } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import { useCallback, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/icon'
import { IconButton } from '@/components/ui/bits'
import { Text } from '@/components/ui/text'
import { useT } from '@/lib/i18n'
import { nav, useDriver } from '@/lib/store'
import type { Route } from '@/data/types'
import { cn } from '@/lib/utils'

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

type Tab = { route: Route; label: string; icon: IconName }

const MAIN: Tab[] = [
  { route: 'home', label: 'Home', icon: 'home' },
  { route: 'earnings', label: 'Earnings', icon: 'chart' },
  { route: 'smartloan', label: 'EV Smart Loan', icon: 'bank' },
  { route: 'bookings', label: 'Bookings', icon: 'calendar' },
  { route: 'inbox', label: 'Inbox', icon: 'chat' },
  { route: 'account', label: 'Account', icon: 'user' },
]
const MONEY: Tab[] = [
  { route: 'earnings', label: 'Earnings', icon: 'chart' },
  { route: 'incentives', label: 'Incentives', icon: 'gift' },
  { route: 'wallet', label: 'Wallet', icon: 'wallet' },
]

export function BottomNav({ kind, active }: { kind: 'main' | 'money'; active: Route }) {
  const { bottom } = useSafeAreaInsets()
  const { ev, charge, chargingIncluded } = useDriver()
  const { lang } = useT()
  return (
    <View className="flex-row border-t border-line bg-white" style={{ paddingBottom: bottom }}>
      {(kind === 'main' ? MAIN : MONEY).map((t) => {
        const on = t.route === active
        // EV Smart Loan: a raised green glass button in the middle of the bar
        if (t.route === 'smartloan')
          return (
            <Pressable
              key={t.route}
              accessibilityRole="tab"
              accessibilityLabel={t.label}
              accessibilityState={{ selected: on }}
              onPress={() => !on && nav.reset(t.route)}
              className="min-h-16 flex-1 items-center justify-end py-1.5"
            >
              <View
                className="-mt-6 h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-primary"
                style={Platform.OS === 'web' ? ({ boxShadow: '0 6px 18px rgba(0, 143, 69, 0.45)' } as object) : { elevation: 6 }}
              >
                <Icon name={t.icon} size={24} color="#FFFFFF" />
              </View>
              <Text weight="bold" numberOfLines={2} className="px-0.5 text-center text-[10px] leading-3 text-primary">{lang === 'km' ? 'កម្ចីឆ្លាតវៃ' : t.label}</Text>
            </Pressable>
          )
        return (
          <Pressable
            key={t.route}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => !on && nav.reset(t.route)}
            className="min-h-16 flex-1 items-center justify-center py-1.5"
          >
            <View className={cn('absolute top-0 h-1 w-10 rounded-b-full', on && 'bg-primary')} />
            <View className={cn('rounded-full px-3 py-1', on && 'bg-primary-soft')}>
              <Icon name={t.icon} size={26} color={on ? '#008F45' : '#5E6670'} />
              {t.route === 'inbox' && ev && !chargingIncluded && !charge.linked && <View className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-danger" />}
            </View>
            <Text weight={on ? 'bold' : 'regular'} numberOfLines={1} adjustsFontSizeToFit className={cn('px-0.5 text-center text-xs', on ? 'text-primary' : 'text-ink')}>{t.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

type Props = {
  title?: string
  back?: boolean | (() => void)
  right?: ReactNode
  tabs?: ReactNode
  footer?: ReactNode
  children: ReactNode
  /** A partner company screen (Charge+): their blue instead of our green */
  partner?: boolean
}

/** Top bar, scrolling body and an optional bottom bar. */
export function Screen({ title, back, right, tabs, footer, children, partner }: Props) {
  useFocusEffect(useCallback(() => setStatusBarStyle('light'), []))
  const { top, bottom } = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View className={cn('rounded-b-3xl px-2 pb-2', partner ? 'bg-uc' : 'bg-forest')} style={{ paddingTop: top + 4 }}>
      <View className="min-h-14 flex-row items-center">
        {back ? <IconButton name="back" label="Back" onPress={typeof back === 'function' ? back : nav.pop} /> : <View className="w-2" />}
        <Text weight="bold" className="flex-1 px-1 text-xl text-white" numberOfLines={1}>
          {title ?? ''}
        </Text>
        {right}
      </View>
      </View>
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: tabs || footer ? 24 : 24 + bottom }}
      >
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

export function HelpAi() {
  return (
    <>
      <IconButton name="help" label="Help" onPress={() => nav.push('support')} />
      <IconButton name="sparkle" label="Assistant" onPress={() => nav.push('assistant')} />
    </>
  )
}
