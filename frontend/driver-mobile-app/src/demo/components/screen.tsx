import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/icon'
import { GREEN, IconButton, Screen as Page } from '@/components/page'
import { Text } from '@/components/text'
import type { Route } from '@/demo/data/types'
import { nav } from '@/demo/store'
import { DemoTag } from '@/demo/ui/tag'

const MONEY: { route: Route; label: string; icon: IconName }[] = [
  { route: 'earnings', label: 'Earnings', icon: 'chart' },
  { route: 'incentives', label: 'Incentives', icon: 'gift' },
  { route: 'wallet', label: 'Wallet', icon: 'wallet' },
]

/** One button of a bottom bar. Colours as styles: class names that change after the first render don't update on the web. */
export function BarButton({ icon, label, on, onPress }: { icon: IconName; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={onPress} className="min-h-16 flex-1 items-center justify-center py-1.5">
      <View className="absolute top-0 h-1 w-10 rounded-b-full" style={{ backgroundColor: on ? GREEN : 'transparent' }} />
      <View className="rounded-full px-3 py-1" style={{ backgroundColor: on ? '#E6F7ED' : 'transparent' }}>
        <Icon name={icon} size={26} color={on ? GREEN : '#5E6670'} />
      </View>
      <Text key={String(on)} weight={on ? 'bold' : 'regular'} numberOfLines={1} adjustsFontSizeToFit className="px-0.5 text-center text-xs" style={{ color: on ? GREEN : '#1C1C1C' }}>
        {label}
      </Text>
    </Pressable>
  )
}

export function Bar({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets()
  return (
    <View className="flex-row border-t border-line bg-white" style={{ paddingBottom: bottom }}>
      {children}
    </View>
  )
}

export function MoneyNav({ active }: { active: Route }) {
  return (
    <Bar>
      {MONEY.map((t) => (
        <BarButton key={t.route} icon={t.icon} label={t.label} on={t.route === active} onPress={() => t.route !== active && nav.reset(t.route)} />
      ))}
    </Bar>
  )
}

type Props = {
  title?: string
  back?: boolean | (() => void)
  right?: ReactNode
  tabs?: ReactNode
  footer?: ReactNode
  children: ReactNode
  /** A partner company's page (Charge+): their blue instead of our green */
  partner?: boolean
}

/** The page of the made-up side: the same page as the rest of the app, with the Demo tag in the bar. */
export function Screen({ title = '', back, right, ...props }: Props) {
  return (
    <Page
      title={title}
      onBack={back ? (typeof back === 'function' ? back : nav.pop) : undefined}
      right={
        <>
          <DemoTag />
          {right}
        </>
      }
      {...props}
    />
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
