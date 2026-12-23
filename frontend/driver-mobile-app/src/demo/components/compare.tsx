import { View } from 'react-native'
import { Text } from '@/components/text'
import { EV_EXTRA_PER_TRIP } from '@/demo/data/ev'
import { riel } from '@/demo/data/types'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function Bar({ label, value, max, ev }: { label: string; value: number; max: number; ev?: boolean }) {
  return (
    <View className="flex-row items-center gap-2">
      <Text className="w-10 text-xs text-muted">{label}</Text>
      <View className="h-3 flex-1 overflow-hidden rounded-full bg-line">
        <View className={cn('h-3 rounded-full', ev ? 'bg-primary' : 'bg-muted')} style={{ width: `${(value / max) * 100}%` }} />
      </View>
      <Text weight="semibold" className="w-16 text-right text-sm">
        {riel(value)}
      </Text>
    </View>
  )
}

/** The driver's own earnings replayed with an EV. */
export function EVCompare({ kept, trips, title = 'With an EV today' }: { kept: number; trips: number; title?: string }) {
  const { t } = useT()
  const extra = trips * EV_EXTRA_PER_TRIP
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text weight="semibold">{title}</Text>
        <Text weight="bold" className="text-primary">{`+${riel(extra)}`}</Text>
      </View>
      <Bar label="LPG" value={kept} max={kept + extra} />
      <Bar label="EV" value={kept + extra} max={kept + extra} ev />
      <Text className="text-xs text-muted">{`${trips} ${t('trips ×')} ${riel(EV_EXTRA_PER_TRIP)} ${t('saved on energy · estimate')}`}</Text>
    </View>
  )
}
