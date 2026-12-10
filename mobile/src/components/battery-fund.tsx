import { View } from 'react-native'
import { Pill } from '@/components/ui/bits'
import { Card } from '@/components/ui/card'
import { Text } from '@/components/ui/text'
import { FUND_PER_TRIP } from '@/data/ev'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'
import { useDriver } from '@/lib/store'

/** A reason to stay: it grows with every Grab trip and pays for the next battery. */
export function BatteryFund() {
  const { t } = useT()
  const { fund, fundToday } = useDriver()
  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between gap-2">
        <Text weight="bold" className="flex-1">
          Battery Fund
        </Text>
        <Pill label={t('+{amt} today', { amt: riel(fundToday) })} />
      </View>
      <Text weight="bold" className="text-2xl text-primary">
        {riel(fund)}
      </Text>
      <Text>{t('Grab adds {amt} for every trip you finish.', { amt: riel(FUND_PER_TRIP) })}</Text>
      <Text className="text-sm text-muted">Use it for your next battery or major service at a Grab hub.</Text>
      <Text className="text-xs text-muted">Sample amounts</Text>
    </Card>
  )
}
