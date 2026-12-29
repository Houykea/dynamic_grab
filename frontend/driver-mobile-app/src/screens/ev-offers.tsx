// Try out EV: a Loan and a Rent tab, with one card for each bank or EV maker. Every price is a real offer.
// Only loans the driver matches are listed; the best one comes first and is marked Recommended.
import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Conditions } from '@/components/conditions'
import { Icon } from '@/components/icon'
import { Logo } from '@/components/logo'
import { GREEN, StatRow } from '@/components/page'
import { Text } from '@/components/text'
import { Segmented } from '@/demo/ui/bits'
import { lendsFor, lowDailies, makerDaily, monthsFor, rankPackages, rateText, usd, usd2, type Check, type Kind } from '@/data/loans'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'

type CardProps = {
  id: string
  /** Which kind of package it is: Loan, Rent or Rent to buy */
  tag: string
  name: string
  sub: string
  recommended?: boolean
  /** Why it is recommended */
  why?: string
  /** The bank's conditions, once Grab knows the driver */
  checks?: Check[]
  from?: boolean
  daily: number
  kind: Kind
  facts: [name: string, value: string][]
  /** What the driver can still choose on the next page */
  choice?: string
  onPress: () => void
}

/** Who offers it on top, what it costs in the middle, and an arrow to open it. */
function OfferCard({ id, tag, name, sub, recommended, why, checks, from, daily, kind, facts, choice, onPress }: CardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="overflow-hidden bg-white active:opacity-80"
      style={{ borderRadius: 18, borderWidth: recommended ? 2 : 1, borderColor: recommended ? GREEN : '#DDE5DF' }}
    >
      <View className="flex-row items-center gap-3 border-b border-line px-4 py-3">
        <Logo id={id} name={name} size={42} />
        <View className="flex-1 items-start" style={{ gap: 2 }}>
          <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: tag === 'Loan' ? '#E8F3EC' : '#FFF4D6' }}>
            <Text weight="bold" style={{ fontSize: 12, lineHeight: 18, color: tag === 'Loan' ? GREEN : '#8A5A12' }}>
              {tag}
            </Text>
          </View>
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
        <View className="bg-primary-soft px-4 py-2">
          <Text className="text-primary" style={{ fontSize: 13, lineHeight: 20 }}>
            {why}
          </Text>
        </View>
      )}
      <View className="gap-3 p-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-1">
            {from && <Text className="text-sm text-muted">from</Text>}
            <View className="flex-row flex-wrap items-baseline gap-x-1.5">
              <Text weight="bold" className="text-3xl" style={{ color: GREEN }}>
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
        {!!checks && <Conditions checks={checks} />}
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
  if (!model) return null

  const choiceOf = (months: number[]) => (months.length > 1 ? t('You can choose: {l} months', { l: [...months].sort((a, b) => a - b).join(', ') }) : undefined)
  const fit = record ? rankPackages(products, model, null, record).fit : []
  return (
    <>
      {record && !fit.length && <Nothing>No loan fits you yet</Nothing>}
      {fit.map((k, i) => {
        const best = i === 0
        // What it takes from their earnings, how long they pay, and what is good about the offer
        const why = [t('About {n}% of what you earn', { n: Math.round(k.share * 100) }), t('{n} months', { n: k.term }), ...k.why.slice(0, 1).map((w) => t(w))].join(' · ')
        return (
          <OfferCard
            key={k.product.id}
            tag={t('Loan')}
            id={k.product.bankId}
            name={k.product.bank}
            sub={`${t(k.product.name)} · ${rateText(k.product)} ${t('a year')}`}
            recommended={best}
            why={lendsFor(k.product, model.kind) ? (best ? why : undefined) : t('These are its car loan terms. Ask first.')}
            checks={k.checks}
            from={k.high > k.low}
            daily={k.low}
            kind={model.kind}
            facts={[
              [t('Pay first'), usd(k.down)],
              [t('Months'), String(k.term)],
            ]}
            choice={choiceOf(monthsFor(k.product, record!))}
            onPress={() => nav.loan(k.product.id, model.id, k.term)}
          />
        )
      })}
      {!record && (
        <>
          {products
            .filter((p) => p.kinds.includes(model.kind))
            .map((p) => ({ p, daily: lowDailies([p], model)[0] }))
            .sort((a, b) => a.daily - b.daily)
            .map(({ p, daily }) => {
              const months = Math.max(...p.months)
              return (
                <OfferCard
                  key={p.id}
                  tag={t('Loan')}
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
  if (!list.length) return null
  return list.map(({ o, model, plan, daily }) => (
    <OfferCard
      key={o.id}
      tag={t(plan === 'rtb' ? 'Rent to buy' : 'Rent')}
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

/** Loans and rentals on their own tabs: a loan ends with the driver owning the EV, a rental does not. */
export function EvOffers() {
  const { products, models, offers } = useView()
  const [tab, setTab] = useState('Loan')
  const loans = models.some((m) => products.some((p) => p.kinds.includes(m.kind)))
  if (!loans && !offers.length) return <Nothing>No bank or EV maker has an offer now.</Nothing>
  return (
    <>
      <Segmented items={['Loan', 'Rent']} value={tab} onChange={setTab} />
      {tab === 'Loan' ? loans ? <Loans /> : <Nothing>No loan fits you yet</Nothing> : offers.length ? <Rentals /> : <Nothing>No EV maker rents out an EV now. You can get a loan instead.</Nothing>}
    </>
  )
}
