import { Text as RNText, type TextProps } from 'react-native'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const FONTS = {
  en: { regular: 'Inter_400Regular', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold' },
  km: { regular: 'KantumruyPro_400Regular', semibold: 'KantumruyPro_600SemiBold', bold: 'KantumruyPro_700Bold' },
}

const KHMER = /[\u1780-\u17FF]/

export type Weight = keyof typeof FONTS.en

/** A plain string child is translated automatically; anything else is shown as is. */
export function Text({ className, weight = 'regular', style, children, ...props }: TextProps & { weight?: Weight }) {
  const { lang, t } = useT()
  const text = typeof children === 'string' ? t(children) : children
  // Khmer letters need the Khmer font even in English mode (e.g. the "ខ្មែរ" language button)
  const font = lang === 'km' || (typeof text === 'string' && KHMER.test(text)) ? 'km' : 'en'
  return (
    <RNText className={cn('text-base text-ink', className)} style={[{ fontFamily: FONTS[font][weight] }, style]} {...props}>
      {text}
    </RNText>
  )
}
