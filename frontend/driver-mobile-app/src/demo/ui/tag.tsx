import { View } from 'react-native'
import { Text } from '@/components/text'

/** On every screen or card whose numbers are made up. Real ones never carry it. */
export function DemoTag({ by }: { /** The AI behind it, while trying the app */ by?: string }) {
  return (
    <View className="self-center rounded-full px-2" style={{ backgroundColor: '#ECEEF0' }}>
      <Text weight="semibold" style={{ color: '#6B727B', fontSize: 11, lineHeight: 18 }}>
        {by ?? 'Demo'}
      </Text>
    </View>
  )
}
