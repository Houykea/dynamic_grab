import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Pill, Progress } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Text } from '@/components/ui/text'
import type { Ride } from '@/data/rides'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'

export type Phase = 'idle' | 'offer' | 'toPickup' | 'atPickup' | 'toDrop' | 'atDrop'

const OFFER_SECONDS = 15

/** New ride request with a visible countdown. */
export function JobOffer({ ride, onAccept, onDecline }: { ride: Ride; onAccept: () => void; onDecline: () => void }) {
  const { t } = useT()
  const [left, setLeft] = useState(OFFER_SECONDS)
  useEffect(() => {
    if (left <= 0) {
      onDecline()
      return
    }
    const id = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [left, onDecline])

  return (
    <>
      <View className="flex-row justify-between">
        <Text weight="semibold">New ride request</Text>
        <Pill label={`${left}s`} tone="amber" />
      </View>
      <View className="flex-row items-center gap-2">
        <Text weight="bold" className="text-3xl">
          {riel(ride.fare)}
        </Text>
        <Pill label={ride.pay} />
      </View>
      <Text className="text-muted">{`${ride.km} ${t('km · about')} ${ride.mins} ${t('min ·')} ${ride.passenger} ★ ${ride.rating.toFixed(1)}`}</Text>
      <View>
        <Text weight="semibold">{`● ${t(ride.pickup.name)}`}</Text>
        <Text className="text-xs text-muted">Pickup · 2 min away</Text>
        <Text weight="semibold">{`■ ${t(ride.dropoff.name)}`}</Text>
        <Text className="text-xs text-muted">Drop-off</Text>
      </View>
      <View className="flex-row gap-2">
        <Button variant="outline" className="flex-1" label="Decline" onPress={onDecline} />
        <Button className="flex-1" label="Accept" onPress={onAccept} />
      </View>
    </>
  )
}

export function TripPanel({ ride, phase, progress, onStart, onComplete }: { ride: Ride; phase: Phase; progress: number; onStart: () => void; onComplete: () => void }) {
  const { t } = useT()
  const moving = phase === 'toPickup' || phase === 'toDrop'
  const [title, sub] = {
    toPickup: [`Picking up ${ride.passenger}`, `${ride.pickup.name} · on the way`],
    atPickup: ["You've arrived", `${ride.passenger} is coming to you at ${ride.pickup.name}`],
    toDrop: [`To ${ride.dropoff.name}`, `${ride.passenger} on board · ${ride.km} km`],
    atDrop: ["You've arrived", `${ride.dropoff.name} · ask ${ride.passenger} to check belongings`],
  }[phase as 'toPickup' | 'atPickup' | 'toDrop' | 'atDrop']

  const stepIdx = phase === 'toPickup' || phase === 'atPickup' ? 0 : 1

  return (
    <>
      <View className="flex-row justify-between">
        {['Pickup', 'Drop-off', 'Paid'].map((s, k) => (
          <Text key={s} weight={k === stepIdx ? 'bold' : 'regular'} className={k <= stepIdx ? 'text-sm text-primary' : 'text-sm text-muted'}>
            {`${k < stepIdx ? '✓' : k + 1}. ${t(s)}`}
          </Text>
        ))}
      </View>
      <Text weight="bold" className="text-lg">
        {title}
      </Text>
      <Text className="text-muted">{sub}</Text>
      <Progress value={moving ? progress : 1} max={1} />
      {phase === 'atPickup' && <Button label={`${ride.passenger} ${t('is on board · Start trip')}`} onPress={onStart} />}
      {phase === 'atDrop' && <Button label={`${t('Complete trip ·')} ${riel(ride.fare)}`} onPress={onComplete} />}
      {moving && <Button label={phase === 'toPickup' ? 'Driving to pickup…' : 'Driving to drop-off…'} disabled />}
    </>
  )
}
