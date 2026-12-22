import { useState } from 'react'
import { View } from 'react-native'
import { Asset } from '@/components/asset'
import { IconButton } from '@/components/page'
import { Text } from '@/components/text'
import { Bar, BarButton, Screen } from '@/demo/components/screen'
import { nav, useDemo } from '@/demo/store'
import { DateStrip, Empty, Segmented } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { Group, Row } from '@/demo/ui/row'
import { useT } from '@/lib/i18n'

const DAYS = [
  { d: 'Today', n: 8 },
  { d: 'Mon', n: 9 },
  { d: 'Tue', n: 10 },
  { d: 'Wed', n: 11 },
  { d: 'Thu', n: 12 },
  { d: 'Fri', n: 13 },
  { d: 'Sat', n: 14 },
]
const SLOTS = [
  ['16:00 – 17:00', '៛8,000'],
  ['17:00 – 18:00', '៛8,000'],
  ['18:00 – 19:00', '៛5,000'],
]

export function Bookings() {
  const { t } = useT()
  const [view, setView] = useState('Slots')
  const [kind, setKind] = useState('Hourly guarantee')
  const [day, setDay] = useState(8)
  const { booked, toggleBooking: toggle } = useDemo()

  return (
    <Screen
      title={view === 'Slots' ? 'Book guaranteed earnings' : 'My bookings'}
      back
      right={<IconButton name="sparkle" label="Assistant" onPress={() => nav.push('assistant')} />}
      tabs={
        <Bar>
          <BarButton icon="slots" label="Slots" on={view === 'Slots'} onPress={() => setView('Slots')} />
          <BarButton icon="calendar" label="My bookings" on={view !== 'Slots'} onPress={() => setView('My bookings')} />
        </Bar>
      }
    >
      {view === 'Slots' ? (
        <>
          <DateStrip days={DAYS} selected={day} onSelect={setDay} />
          <Segmented items={['Hourly guarantee', 'Shift']} value={kind} onChange={setKind} />
          {kind === 'Shift' ? (
            <Empty text="No shifts open for this day." />
          ) : (
            <Group>
              {SLOTS.map(([time, amount]) => {
                const k = `${day} ${time}`
                const on = booked.includes(k)
                return (
                  <View key={time} className="flex-row items-center gap-3 py-3">
                    <View className="flex-1">
                      <Text weight="semibold">{time}</Text>
                      <Text className="text-xs text-primary">● Peak zone · Daun Penh</Text>
                      <Text className="text-sm text-muted">{`${amount} ${t('per hour')}`}</Text>
                    </View>
                    <Button variant={on ? 'primary' : 'outline'} label={on ? 'Booked ✓' : 'Book'} onPress={() => toggle(k)} />
                  </View>
                )
              })}
            </Group>
          )}
        </>
      ) : booked.length ? (
        <Group>
          {booked.map((k) => (
            <Row
              key={k}
              title={k.slice(k.indexOf(' ') + 1)}
              sub={`${k.split(' ')[0]} ${t('May')}`}
              right={<Button variant="outline" label="Cancel" onPress={() => toggle(k)} />}
            />
          ))}
        </Group>
      ) : (
        <>
          <View className="items-center pt-6">
            <Asset name="calendar" size={68} />
          </View>
          <Text weight="bold" className="text-center">
            No bookings yet
          </Text>
          <Text className="text-center text-muted">Book a slot to lock in hourly earnings.</Text>
        </>
      )}
    </Screen>
  )
}
