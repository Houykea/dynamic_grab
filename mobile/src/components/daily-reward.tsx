import { Pressable, View } from 'react-native'
import { Pill, Progress } from '@/components/ui/bits'
import { Text } from '@/components/ui/text'
import { Asset } from '@/components/asset'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'
import { useDriver } from '@/lib/store'

/** One completed trip = one customer. */
export function DailyReward({ trips, onPress }: { trips: number; onPress?: () => void }) {
  const { t } = useT()
  // Grab sets the goal and the reward on the Grab website
  const { dailyGoal: DAILY_GOAL, dailyReward: DAILY_REWARD } = useDriver().settings
  const done = Math.min(trips, DAILY_GOAL)
  const hit = done === DAILY_GOAL
  const vars = { goal: DAILY_GOAL, amt: riel(DAILY_REWARD), left: DAILY_GOAL - done }
  return (
    <Pressable onPress={onPress} className="gap-2 rounded-2xl bg-reward-soft p-4">
      <View className="flex-row items-center justify-between gap-2">
        <Asset name={hit ? 'money' : 'gift'} size={44} />
        <Text weight="bold" className="flex-1">
          {t(hit ? 'You got {amt} today!' : 'Daily reward: {amt}', vars)}
        </Text>
        <Pill label={`${done}/${DAILY_GOAL}`} tone="amber" />
      </View>
      <Progress value={done} max={DAILY_GOAL} className="bg-reward" />
      <Text className="text-sm text-muted">{t(hit ? 'You served {goal} customers today.' : 'Serve {left} more customers today to get it.', vars)}</Text>
    </Pressable>
  )
}
