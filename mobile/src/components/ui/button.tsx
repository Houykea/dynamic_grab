import { cva, type VariantProps } from 'class-variance-authority'
import { Pressable, type PressableProps } from 'react-native'
import { Icon, type IconName } from '@/components/icon'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

// min-h-12 = 48px touch target
const button = cva('min-h-14 flex-row items-center justify-center gap-2 rounded-full px-5 active:opacity-80', {
  variants: {
    variant: {
      primary: 'bg-primary',
      outline: 'border border-line bg-white',
      soft: 'bg-primary-soft',
      dark: 'bg-ink',
      danger: 'bg-danger',
      uc: 'bg-uc',
    },
  },
  defaultVariants: { variant: 'primary' },
})

const LIGHT = { outline: '#1C1C1C', soft: '#008F45' } as const

type Props = PressableProps & VariantProps<typeof button> & { label: string; icon?: IconName; className?: string }

export function Button({ label, icon, variant, className, disabled, ...props }: Props) {
  const color = (variant && LIGHT[variant as keyof typeof LIGHT]) || '#FFFFFF'
  return (
    <Pressable accessibilityRole="button" disabled={disabled} className={cn(button({ variant }), disabled && 'opacity-40', className)} {...props}>
      {icon && <Icon name={icon} size={22} color={color} />}
      <Text weight="semibold" className="text-center" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  )
}
