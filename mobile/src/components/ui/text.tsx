import { Text as RNText, type TextProps } from 'react-native'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const FONTS = {
  en: { regular: 'Inter_400Regular', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold' },
  km: { regular: 'KantumruyPro_400Regular', semibold: 'KantumruyPro_600SemiBold', bold: 'KantumruyPro_700Bold' },
}

export type Weight = keyof typeof FONTS.en

/** A plain string child is translated automatically; anything else is shown as is. */
export function Text({ className, weight = 'regular', style, children, ...props }: TextProps & { weight?: Weight }) {
  const { lang, t } = useT()
  return (
    <RNText className={cn('text-base text-ink', className)} style={[{ fontFamily: FONTS[lang][weight] }, style]} {...props}>
      {typeof children === 'string' ? t(children) : children}
    </RNText>
  )
}
