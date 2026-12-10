import { Children, Fragment, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Icon, type IconName } from '@/components/icon'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

type Props = {
  icon?: IconName
  title: string
  sub?: string
  right?: ReactNode
  tone?: 'ev' | 'grey' | 'service'
  onPress?: () => void
}

const TONES = { ev: 'bg-primary-soft', grey: 'bg-surface', service: 'bg-primary-soft' } as const

export function Row({ icon, title, sub, right, tone = 'ev', onPress }: Props) {
  // Without onPress the row is a plain View, so a button inside it still works
  const Wrapper = onPress ? Pressable : View
  return (
    <Wrapper className="min-h-[72px] flex-row items-center gap-3 py-3 active:opacity-70" onPress={onPress}>
      {icon && (
        <View className={cn('h-12 w-12 items-center justify-center rounded-2xl', TONES[tone])}>
          <Icon name={icon} size={24} color="#008F45" />
        </View>
      )}
      <View className="flex-1">
        <Text weight="semibold">{title}</Text>
        {sub ? <Text className="text-sm text-muted">{sub}</Text> : null}
      </View>
      {right}
      {onPress && <Icon name="chevron" size={22} color="#9AA1AA" />}
    </Wrapper>
  )
}

/** Bordered list with a divider between rows. */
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
