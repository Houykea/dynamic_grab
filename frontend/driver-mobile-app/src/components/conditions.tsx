// The bank's conditions next to the driver's own numbers, on each loan offer.
import { View } from 'react-native'
import { Text } from '@/components/text'
import type { Check } from '@/data/loans'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function Conditions({ checks }: { checks: Check[] }) {
  const { t } = useT()
  const met = checks.filter((c) => c.pass).length
  const all = met === checks.length
  return (
    <View className={cn('gap-1.5 rounded-2xl px-3 py-2.5', all ? 'bg-primary-soft' : 'bg-reward-soft')}>
      <Text weight="bold" className={cn('text-sm', all ? 'text-primary' : 'text-reward')}>
        {all ? t('You match all {n} conditions', { n: checks.length }) : t('You match {m} of {n} conditions', { m: met, n: checks.length })}
      </Text>
      {checks.map((c) => (
        <View key={c.text} className="flex-row items-start gap-2">
          <Text weight="bold" className={cn('text-xs', c.pass ? 'text-primary' : 'text-reward')}>
            {c.pass ? '✓' : '✕'}
          </Text>
          <View className="flex-1">
            <Text className="text-xs">{t(c.text, c.vars)}</Text>
            <Text className={cn('text-xs', c.pass ? 'text-muted' : 'text-reward')}>{t(c.you, c.youVars)}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}
