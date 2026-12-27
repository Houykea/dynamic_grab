// Try out EV: a Loan and a Rent tab, with one card for each bank or EV maker. Every price is a real offer.
// Once Grab has checked the driver, the loan that suits them best comes first and is marked Recommended.
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Icon } from '@/components/icon'
import { Logo } from '@/components/logo'
import { GREEN, StatRow } from '@/components/page'
import { Text } from '@/components/text'
import { lowDailies, makerDaily, rankPackages, rateText, usd, usd2, type Kind } from '@/data/loans'
import { useT } from '@/lib/i18n'
import { nav, type Way } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'

const TABS: [Way, string][] = [
  ['loan', 'Loan'],
  ['rent', 'Rent'],
]

/** `mark`: the tab with the driver's request gets a dot. */
export function WayTabs({ value, onChange, mark }: { value: Way; onChange: (w: Way) => void; mark?: Way }) {
  return (
    <View className="flex-row gap-3 border-b border-line" style={{ marginHorizontal: -16, marginTop: -12, paddingHorizontal: 16, paddingBottom: 14 }}>
      {TABS.map(([way, label]) => {
        const on = way === value
        return (
          <Pressable
            key={way}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(way)}
            className="flex-1 flex-row items-center justify-center gap-2"
            style={{ minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: on ? GREEN : '#DDE5DF', backgroundColor: on ? GREEN : '#fff' }}
          >
            <Text weight="semibold" style={{ color: on ? '#fff' : '#17261d' }}>
              {label}
            </Text>
            {mark === way && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: on ? '#FFC72C' : GREEN }} />}
          </Pressable>
        )
      })}
    </View>
  )
}

type CardProps = {
  id: string
  name: string
  sub: string
  recommended?: boolean
  /** Why it is recommended, or why the driver cannot get it yet */
  why?: string
  off?: boolean
  from?: boolean
  daily: number
  kind: Kind
  facts: [name: string, value: string][]
  /** What the driver can still choose on the next page */
  choice?: string
  onPress: () => void
}

/** Who offers it on top, what it costs in the middle, and an arrow to open it. */
function OfferCard({ id, name, sub, recommended, why, off, from, daily, kind, facts, choice, onPress }: CardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="overflow-hidden bg-white active:opacity-80"
      style={{ borderRadius: 18, borderWidth: recommended ? 2 : 1, borderColor: recommended ? GREEN : '#DDE5DF', opacity: off ? 0.75 : 1 }}
    >
      <View className="flex-row items-center gap-3 border-b border-line px-4 py-3">
        <Logo id={id} name={name} size={42} />
        <View className="flex-1">
          <Text weight="bold" numberOfLines={1}>
            {name}
          </Text>
          <Text className="text-xs text-muted" numberOfLines={2}>
            {sub}
          </Text>
        </View>
        {recommended && (
          <View className="rounded-full bg-primary px-2.5 py-0.5">
            <Text weight="bold" style={{ color: '#fff', fontSize: 12, lineHeight: 20 }}>
              Recommended
            </Text>
          </View>
        )}
      </View>
      {!!why && (
        <View className={off ? 'bg-reward-soft px-4 py-2' : 'bg-primary-soft px-4 py-2'}>
          <Text className={off ? 'text-reward' : 'text-primary'} style={{ fontSize: 13, lineHeight: 20 }}>
            {why}
          </Text>
        </View>
      )}
      <View className="gap-3 p-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-1">
            {from && <Text className="text-sm text-muted">from</Text>}
            <View className="flex-row flex-wrap items-baseline gap-x-1.5">
              <Text weight="bold" className="text-3xl" style={{ color: off ? '#17261d' : GREEN }}>
                {usd2(daily)}
              </Text>
              <Text className="text-sm text-muted">a day</Text>
            </View>
          </View>
          {kind === 'tuk-tuk' ? <Asset name="tuktuk" size={84} /> : <Icon name={kind === 'car' ? 'car' : 'bolt'} size={48} color={GREEN} />}
        </View>
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <StatRow items={facts} />
          </View>
          <View className="items-center justify-center rounded-full bg-primary" style={{ width: 40, height: 40 }}>
            <Icon name="chevron" size={22} color="#fff" />
          </View>
        </View>
        {!!choice && (
          <Text className="text-sm text-muted" style={{ marginTop: -2 }}>
            {choice}
          </Text>
        )}
      </View>
    </Pressable>
  )
}

function Nothing({ children }: { children: ReactNode }) {
  return <Text className="py-6 text-center text-muted">{children}</Text>
}

function Loans() {
  const { t } = useT()
  const { kind, modelId } = useDriver()
  const { products, models, record } = useView()
  // All banks are compared for the same EV: the one the driver picked, else the cheapest of the kind they drive
  const can = models.filter((m) => products.some((p) => p.kinds.includes(m.kind))).sort((a, b) => a.price - b.price)
  const mine = can.filter((m) => m.kind === kind)
  const evs = mine.length ? mine : can
  const model = evs.find((m) => m.id === modelId) ?? evs[0]
  if (!model) return <Nothing>No bank has an EV loan now. You can rent one instead.</Nothing>

  const choiceOf = (months: number[]) => (months.length > 1 ? t('You can choose: {l} months', { l: [...months].sort((a, b) => a - b).join(', ') }) : undefined)
  const { fit, other } = record ? rankPackages(products, model, null, record) : { fit: [], other: [] }
  return (
    <>
      {[...fit, ...other].map((k, i) => {
        const off = k.fails.length > 0
        const best = i === 0 && !off
        // What it takes from their earnings, how long they pay, and what is good about the offer
        const why = [t('About {n}% of what you earn', { n: Math.round(k.share * 100) }), t('{n} months', { n: k.term }), ...k.why.slice(0, 1).map((w) => t(w))].join(' · ')
        return (
          <OfferCard
            key={k.product.id}
            id={k.product.bankId}
            name={k.product.bank}
            sub={`${t(k.product.name)} · ${rateText(k.product)} ${t('a year')}`}
            recommended={best}
            why={off ? k.fails.map(([f, vars]) => t(f, vars)).join(' · ') : best ? why : undefined}
            off={off}
            from={k.high > k.low}
            daily={k.low}
            kind={model.kind}
            facts={[
              [t('Pay first'), usd(k.down)],
              [t('Months'), String(k.term)],
            ]}
            choice={choiceOf(k.product.months)}
            onPress={() => nav.loan(k.product.id, model.id, k.term)}
          />
        )
      })}
      {!record && (
        <>
          <Text className="text-sm text-muted">Grab checks you first. Then we show which loan suits you best.</Text>
          {products
            .filter((p) => p.kinds.includes(model.kind))
            .map((p) => ({ p, daily: lowDailies([p], model)[0] }))
            .sort((a, b) => a.daily - b.daily)
            .map(({ p, daily }) => {
              const months = Math.max(...p.months)
              return (
                <OfferCard
                  key={p.id}
                  id={p.bankId}
                  name={p.bank}
                  sub={`${t(p.name)} · ${rateText(p)} ${t('a year')}`}
                  from
                  daily={daily}
                  kind={model.kind}
                  facts={[
                    [t('Pay first'), usd(model.price - Math.min(model.price * (1 - p.downPct / 100), p.amountMax))],
                    [t('Months'), String(months)],
                  ]}
                  choice={choiceOf(p.months)}
                  onPress={() => nav.loan(p.id, model.id, months)}
                />
              )
            })}
        </>
      )}
    </>
  )
}

function Rentals() {
  const { t } = useT()
  const { kind } = useDriver()
  const { models, offers } = useView()
  // The kind they drive first, then the cheapest
  const list = offers
    .flatMap((o) => {
      const model = models.find((m) => m.id === o.modelId)
      const plan = o.rent ? ('rent' as const) : o.rtb ? ('rtb' as const) : null
      return model && plan ? [{ o, model, plan, daily: makerDaily(o, plan) }] : []
    })
    .sort((a, b) => Number(b.model.kind === kind) - Number(a.model.kind === kind) || a.daily - b.daily)
  if (!list.length) return <Nothing>No EV maker rents out an EV now. You can get a loan instead.</Nothing>
  return list.map(({ o, model, plan, daily }) => (
    <OfferCard
      key={o.id}
      id={o.makerId}
      name={o.maker}
      sub={[model.name, model.range && `${model.range} km`].filter(Boolean).join(' · ')}
      daily={daily}
      kind={model.kind}
      facts={[plan === 'rtb' ? [t('Yours after'), t('{n} months', { n: o.rtb!.months })] : [t('Free trial'), o.trialDays ? t('{n} days', { n: o.trialDays }) : t('None')], [t('Deposit'), o.deposit ? usd(o.deposit) : t('None')]]}
      // With two plans the driver chooses between them first
      onPress={() => (o.rent && o.rtb ? nav.evStep('rent', { step: '2', model: model.id }) : nav.makerOffer(o.id, plan))}
    />
  ))
}

export const EvOffers = ({ way }: { way: Way }) => (way === 'loan' ? <Loans /> : <Rentals />)
