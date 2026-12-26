// The posters on Try out EV: the loan and the rental to look at first, for the kind of vehicle this driver drives.
// Every price is a real offer. A driver Grab has checked gets the loan that fits them best; before that, the lowest anyone asks.
import { Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Slides } from '@/components/banner'
import { LANE } from '@/components/road'
import { Text } from '@/components/text'
import { lowDailies, rankPackages, usd, usd2 } from '@/data/loans'
import { useT } from '@/lib/i18n'
import { nav, type Way } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'

type Info = { way: Way; title: string; from?: boolean; daily: number; /** The lowest price a day of all of them */ lowest: number; who?: string; more: string; button: string; open: () => void }

export function useRecommended(): Info[] {
  const { t } = useT()
  const { kind } = useDriver()
  const { products, models, offers, record } = useView()
  const list: Info[] = []

  const mine = models.filter((m) => m.kind === kind)
  if (record) {
    const fit = mine.flatMap((m) => rankPackages(products, m, null, record).fit)
    const best = [...fit].sort((a, b) => a.total - b.total)[0]
    if (best)
      list.push({
        way: 'loan',
        title: 'Best loan for you',
        daily: best.low,
        lowest: Math.min(...fit.map((k) => k.low)),
        from: best.high > best.low,
        who: `${best.product.bank} · ${best.model.name}`,
        more: best.down ? t('Pay {amt} first, then {n} months', { amt: usd(best.down), n: best.term }) : t('Nothing to pay first, {n} months', { n: best.term }),
        button: 'See this loan',
        open: () => nav.loan(best.product.id, best.model.id, best.term),
      })
  } else {
    const low = mine.flatMap((m) => lowDailies(products, m))
    if (low.length) list.push({ way: 'loan', title: 'Loans from banks', from: true, daily: Math.min(...low), lowest: Math.min(...low), more: t('Grab checks you first. It is free.'), button: 'See loans', open: () => nav.ev('loan') })
  }

  const rent = offers.flatMap((o) => (o.rent && mine.some((m) => m.id === o.modelId) ? [{ o, daily: o.rent.daily }] : [])).sort((a, b) => a.daily - b.daily)[0]
  if (rent)
    list.push({
      way: 'rent',
      title: 'Lowest rent for you',
      daily: rent.daily,
      lowest: rent.daily,
      who: `${rent.o.maker} · ${mine.find((m) => m.id === rent.o.modelId)!.name}`,
      more: rent.o.trialDays ? t('{n} days free trial', { n: rent.o.trialDays }) : rent.o.deposit ? t('{amt} deposit', { amt: usd(rent.o.deposit) }) : t('No deposit'),
      button: 'See this rental',
      open: () => nav.makerOffer(rent.o.id, 'rent'),
    })
  return list
}

/** The lane's colours the other way round, so a poster stands out from the Loan and Rent cards under it. */
function Poster({ p }: { p: Info }) {
  const { back, ink } = LANE[p.way]
  return (
    <Pressable accessibilityRole="button" onPress={p.open} className="active:opacity-90" style={{ flex: 1, minHeight: 236, borderRadius: 20, overflow: 'hidden', backgroundColor: ink, padding: 18 }}>
      <View style={{ position: 'absolute', right: -40, bottom: -64, width: 212, height: 212, borderRadius: 106, backgroundColor: back }} />
      <View style={{ position: 'absolute', right: 4, bottom: 2 }}>
        <Asset name="tuktuk" size={136} />
      </View>
      <Text weight="semibold" className="text-sm" style={{ color: '#fff' }}>
        {p.title}
      </Text>
      <View className="flex-row flex-wrap items-baseline gap-x-1.5">
        {p.from && (
          <Text className="text-xs" style={{ color: back }}>
            from
          </Text>
        )}
        <Text weight="bold" style={{ color: back, fontSize: 34, lineHeight: 44 }}>
          {usd2(p.daily)}
        </Text>
        <Text className="text-xs" style={{ color: back }}>
          a day
        </Text>
      </View>
      <View style={{ flexGrow: 1 }}>
        {p.who && (
          <Text weight="semibold" className="text-xs" numberOfLines={2} style={{ color: '#fff' }}>
            {p.who}
          </Text>
        )}
        <Text className="text-xs" style={{ color: '#fff', paddingRight: 128 }}>
          {p.more}
        </Text>
      </View>
      <View className="mt-2 self-start rounded-full px-4 py-1.5" style={{ backgroundColor: back }}>
        <Text weight="bold" className="text-xs" style={{ color: ink }}>
          {p.button}
        </Text>
      </View>
    </Pressable>
  )
}

/** One poster per swipe. */
export function Posters() {
  const all = useRecommended()
  return all.length ? <Slides slides={all.map((p) => [p.way, <Poster key={p.way} p={p} />])} /> : null
}
