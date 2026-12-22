import { View } from 'react-native'
import { Pill } from '@/demo/ui/bits'
import { Card } from '@/demo/ui/card'
import { Text } from '@/components/text'
import { FUND_PER_TRIP } from '@/demo/data/ev'
import { riel } from '@/demo/data/types'
import { useT } from '@/lib/i18n'
import { useDemo } from '@/demo/store'

/** A reason to stay: it grows with every Grab trip and pays for the next battery. */
export function BatteryFund() {
  const { t } = useT()
  const { fund, fundToday } = useDemo()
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
    </Card>
  )
}
