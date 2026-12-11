import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { Icon } from '@/components/icon'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

export function Pill({ label, tone = 'green' }: { label: string; tone?: 'green' | 'grey' | 'amber' }) {
  const box = { green: 'bg-primary-soft', grey: 'bg-surface', amber: 'bg-reward-soft' }[tone]
  const text = { green: 'text-primary', grey: 'text-muted', amber: 'text-reward' }[tone]
  return (
    <View className={cn('self-start rounded-full px-3 py-0.5', box)}>
      <Text weight="semibold" className={cn('text-xs', text)}>
        {label}
      </Text>
    </View>
  )
}

export function Progress({ value, max, className = 'bg-primary' }: { value: number; max: number; className?: string }) {
  return (
    <View className="h-2 overflow-hidden rounded-full bg-line">
      <View className={cn('h-2 rounded-full', className)} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </View>
  )
}

export function Segmented({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View className="flex-row rounded-2xl bg-surface p-1">
      {items.map((i) => (
        <Pressable
          key={i}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === i }}
          onPress={() => onChange(i)}
          className={cn('min-h-11 flex-1 items-center justify-center rounded-xl px-2', value === i && 'bg-primary')}
        >
          {/* key: a fresh label when it switches, so the web build does not keep the old white text */}
          <Text key={String(value === i)} weight="semibold" className={cn('text-center text-sm', value === i ? 'text-white' : 'text-muted')}>
            {i}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

export function DateStrip({ days, selected, onSelect }: { days: { d: string; n: number }[]; selected: number; onSelect: (n: number) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {days.map((x) => (
        <Pressable
          key={x.n}
          onPress={() => onSelect(x.n)}
          className={cn('min-w-14 items-center rounded-2xl border px-3 py-2', selected === x.n ? 'border-primary bg-primary-soft' : 'border-line')}
        >
          <Text className="text-xs text-muted">{x.d}</Text>
          <Text weight="bold">{x.n}</Text>
        </Pressable>
      ))}
    </ScrollView>
  )
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Close" />
      <View className="gap-3 rounded-t-3xl bg-white p-5 pb-8">{children}</View>
    </Modal>
  )
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <View className="gap-2">
      {items.map((p) => (
        <View key={p} className="flex-row gap-2">
          <Text weight="bold" className="text-primary">
            ✓
          </Text>
          <Text className="flex-1">{p}</Text>
        </View>
      ))}
    </View>
  )
}

export function Empty({ text }: { text: string }) {
  return <Text className="py-6 text-center text-muted">{text}</Text>
}

export function Success({ big }: { big?: boolean }) {
  return (
    <View className={cn('items-center justify-center rounded-full bg-primary', big ? 'h-20 w-20' : 'h-10 w-10')}>
      <Text weight="bold" className={cn('text-white', big ? 'text-4xl' : 'text-xl')}>
        ✓
      </Text>
    </View>
  )
}

/** Header button: white icon on the green bar. */
export function IconButton({ name, label, onPress }: { name: Parameters<typeof Icon>[0]['name']; label: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="h-12 w-12 items-center justify-center active:opacity-60">
      <Icon name={name} color="#fff" />
    </Pressable>
  )
}
