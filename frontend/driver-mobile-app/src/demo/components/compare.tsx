import { View } from 'react-native'
import { Text } from '@/components/text'
import { EV_EXTRA_PER_TRIP } from '@/demo/data/ev'
import { riel } from '@/demo/data/types'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function Bar({ label, value, max, ev }: { label: string; value: number; max: number; ev?: boolean }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Text weight={ev ? 'bold' : 'semibold'} className={cn('w-8', ev ? 'text-primary' : 'text-muted')} style={{ fontSize: 12, lineHeight: 18 }}>
        {label}
      </Text>
      <View className="h-3 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: '#EDEFED' }}>
        <View className="h-3 rounded-full" style={{ width: `${(value / max) * 100}%`, backgroundColor: ev ? '#0B7A45' : '#B6C0B8' }} />
      </View>
      <Text weight={ev ? 'bold' : 'semibold'} className={cn('w-16 text-right', ev && 'text-primary')} style={{ fontSize: 13, lineHeight: 18 }}>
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
    <View className="gap-1.5 bg-white" style={{ borderWidth: 1.5, borderColor: '#0B7A45', borderRadius: 14, padding: 14 }}>
      <View className="flex-row items-center justify-between gap-2 pb-1">
        <Text weight="semibold" className="flex-1 text-muted" style={{ fontSize: 14, lineHeight: 20 }}>
          {title}
        </Text>
        <View className="bg-primary-soft" style={{ borderRadius: 10, paddingHorizontal: 11 }}>
          <Text weight="bold" className="text-primary" style={{ fontSize: 23, lineHeight: 36 }}>{`+${riel(extra)}`}</Text>
        </View>
      </View>
      <Bar label="LPG" value={kept} max={kept + extra} />
      <Bar label="EV" value={kept + extra} max={kept + extra} ev />
      <Text className="pt-0.5 text-muted" style={{ fontSize: 12, lineHeight: 18 }}>{`${trips} ${t('trips ×')} ${riel(EV_EXTRA_PER_TRIP)} ${t('saved on energy · estimate')}`}</Text>
    </View>
  )
}
