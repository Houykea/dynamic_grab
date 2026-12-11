import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/text'
import { useT } from '@/lib/i18n'
import type { MapProps } from './map'

// react-native-maps has no web support: the browser preview lists the pins instead
export function LiveMap({ passenger, onPassengerTap, stations, onStationTap }: MapProps) {
  const { t } = useT()
  return (
    <View className="flex-1 items-center gap-1 bg-primary-soft px-6 pt-24">
      <Text weight="semibold" className="text-primary">
        Map (shown on the phone)
      </Text>
      {passenger && (
        <Pressable onPress={onPassengerTap}>
          <Text weight="bold">{`${passenger.name} · ${t('Ride request')}`}</Text>
        </Pressable>
      )}
      {stations.map((s) => (
        <Pressable key={s.id} onPress={() => onStationTap(s)}>
          <Text className="text-sm text-muted">{s.name}</Text>
        </Pressable>
      ))}
    </View>
  )
}
