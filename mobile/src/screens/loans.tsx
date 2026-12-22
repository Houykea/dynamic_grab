import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Image, type ImageSourcePropType, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Asset } from '@/components/asset'
import { Glass, GlassBackdrop } from '@/components/glass'
import { Icon } from '@/components/icon'
import { BottomNav, LangToggle } from '@/components/screen'
import { IconButton } from '@/components/ui/bits'
import { Text } from '@/components/ui/text'
import { DOCS, KIND_OF, ME, SAMPLE_MODELS, SAMPLE_OFFERS, SAMPLE_PRODUCTS, daily, makerDaily, packageOf, rankPackages, rateText, usd, usd2, type MakerPlan, type Offer, type Package } from '@/data/loans'
import { EV_TYPES, INCOME_REPORT } from '@/data/partners'
import { useT } from '@/lib/i18n'
import type { PortalDriver, Stage } from '@/lib/portal'
import { nav, useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'

const GREEN = '#008F45'
const RED = '#C0392B'

// Cash the driver can pay before pickup: filters out packages that need more
const CASH: [label: string, usd: number | null][] = [
  ['Any', null],
  ['$0', 0],
  ['$500', 500],
  ['$1,000', 1000],
]

/**
 * Each lender's mark. Put a lender's logo file in assets/logos/ and add it to LOGOS to show it;
 * until then the mark is the lender's initials on its brand colour.
 */
const LOGOS: Record<string, ImageSourcePropType> = {}
const BRAND: Record<string, [initials: string, color: string]> = {
  'p-aba': ['ABA', '#0B5C7A'],
  'p-amk': ['AMK', '#1D4F91'],
  'p-acleda': ['AC', '#1E3A8A'],
  'p-wing': ['W', '#5BA829'],
  'p-cimb': ['CIMB', '#B91C1C'],
  'p-oinion': ['OI', '#0E7C66'],
  'p-byd': ['BYD', '#1C1C1C'],
}

function BankLogo({ bankId, name, size = 48 }: { bankId: string; name: string; size?: number }) {
  const logo = LOGOS[bankId]
  const [initials, color] = BRAND[bankId] ?? [name.split(/\s+/)[0].slice(0, 3).toUpperCase(), '#1C1C1C']
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: logo ? '#fff' : color, overflow: 'hidden' }} className="items-center justify-center border border-white">
      {logo ? (
        <Image source={logo} style={{ width: size * 0.8, height: size * 0.8 }} resizeMode="contain" accessibilityLabel={name} />
      ) : (
        <Text weight="bold" className="text-white" style={{ fontSize: size / (initials.length > 3 ? 4 : initials.length > 2 ? 3.4 : 2.6) }}>
          {initials}
        </Text>
      )}
    </View>
  )
}

function useCatalog() {
  const { portal } = useDriver()
  return { products: portal?.products ?? SAMPLE_PRODUCTS, models: portal?.models ?? SAMPLE_MODELS, offers: portal?.offers ?? SAMPLE_OFFERS, sample: !portal }
}

const dailyText = (k: Package) => (k.high.toFixed(2) === k.low.toFixed(2) ? usd2(k.low) : `${usd2(k.low)}–${usd2(k.high)}`)

/** Glass segmented control: the chosen item is a solid green pill. */
function GlassTabs({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <Glass radius={20} style={{ padding: 4, flexDirection: 'row' }}>
      {items.map((i) => {
        const on = value === i
        return (
          <Pressable key={i} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(i)} className={cn('min-h-11 flex-1 items-center justify-center rounded-2xl px-2', on && 'bg-primary')}>
            <Text key={String(on)} weight="semibold" className={cn('text-center text-sm', on ? 'text-white' : 'text-ink')}>
              {i}
            </Text>
          </Pressable>
        )
      })}
    </Glass>
  )
}

function Chip({ label }: { label: string }) {
  return (
    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(0, 143, 69, 0.12)' }}>
      <Text weight="semibold" className="text-xs text-primary">
        {label}
      </Text>
    </View>
  )
}

/** Two or three facts side by side in one soft panel. */
function StatRow({ items }: { items: [name: string, value: string][] }) {
  return (
    <View className="flex-row rounded-2xl" style={{ backgroundColor: '#F4F6F5' }}>
      {items.map(([name, value], i) => (
        <View key={name} className="flex-1 px-3 py-2.5" style={i ? { borderLeftWidth: 1, borderLeftColor: '#E3E6EA' } : undefined}>
          <Text className="text-xs text-muted">{name}</Text>
          <Text weight="bold" className="text-base">
            {value}
          </Text>
        </View>
      ))}
    </View>
  )
}

function PackageCard({ k, rank }: { k: Package; rank?: number }) {
  const { t } = useT()
  const off = k.fails.length > 0
  const best = rank === 1
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.loan(k.product.id, k.term)} className="active:opacity-80">
      <Glass tint={best} strong={best} style={[{ padding: 16, gap: 12 }, best && { borderColor: 'rgba(0, 143, 69, 0.45)', borderWidth: 1.5 }, off && { opacity: 0.72 }]}>
        <View className="flex-row items-center gap-3">
          <BankLogo bankId={k.product.bankId} name={k.product.bank} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg" numberOfLines={1}>
              {k.product.name}
            </Text>
            <Text className="text-sm text-muted">{`${k.product.bank} · ${rateText(k.product)} ${t('a year')}`}</Text>
          </View>
          {rank && (
            <View className={cn('rounded-full px-3 py-1', best ? 'bg-primary' : 'bg-white')}>
              <Text weight="bold" className={cn('text-xs', best ? 'text-white' : 'text-ink')}>
                {best ? t('★ Best fit') : `#${rank}`}
              </Text>
            </View>
          )}
        </View>
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-baseline gap-1.5">
            <Text weight="bold" className="text-4xl" style={{ color: off ? '#1C1C1C' : GREEN }}>
              {usd2(k.low)}
            </Text>
            <Text className="text-muted">{t('a day')}</Text>
          </View>
          <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(0, 143, 69, 0.1)' }}>
            <Icon name="chevron" size={18} color={GREEN} />
          </View>
        </View>
        <StatRow
          items={[
            [t('Up front'), usd(k.down)],
            [t('Loan'), usd(k.loan)],
            [t('Months'), String(k.term)],
          ]}
        />
        {off ? (
          <Text className="text-sm text-reward">{`⚠️ ${k.fails.map((f) => t(f)).join(' · ')}`}</Text>
        ) : (
          k.why.length > 0 && (
            <View className="flex-row flex-wrap gap-1.5">
              {k.why.map((w) => (
                <Chip key={w} label={t(w)} />
              ))}
            </View>
          )
        )}
      </Glass>
    </Pressable>
  )
}

// Where the request is, step by step. The bank or the maker moves it along on the Grab website; the app reads it every 2.5 seconds.
const PLAN_TITLE: Record<MakerPlan, string> = { rent: 'Rent', rtb: 'Rent to buy' }
const PLAN_PIC = { rent: 'calendar', rtb: 'crown' } as const

/** The steps a driver sees for their path. */
type Step = { label: string; stages: Stage[] }
function stepsOf(plan: PortalDriver['plan']): Step[] {
  const steps: Step[] = [
    { label: 'Applied', stages: [] },
    { label: plan === 'loan' ? 'Bank review' : 'Maker review', stages: ['bank_review', 'maker_review'] },
  ]
  // each step lists the stages that wait for it: once approved, the next thing to happen is the EV getting ready
  steps.push({ label: 'Approved', stages: [] }, { label: 'EV ready', stages: ['ordered', 'prep'] }, { label: 'Picked up', stages: ['ready'] })
  return steps
}

const SAY: Record<Stage, string> = {
  lead: 'You shared your income report.',
  bank_review: '{p} is checking your request.',
  maker_review: '{p} is checking your request.',
  declined: '{p} said no this time.',
  ordered: 'Approved! {maker} is getting your EV.',
  prep: 'Approved! {maker} is getting your EV ready.',
  ready: 'Your EV is ready. Pick it up at {maker}.',
  active: 'You have your EV. Daily payments have started.',
  linked: 'Your EV is on the road. Charging is linked.',
}

/** A request the driver made in the app that is still going (or just declined). */
export const activeRequest = (d?: PortalDriver | null) => (d && d.stage !== 'lead' ? d : null)

/** The live tracker on the EV Smart Loan tab, after the driver applied. */
function RequestTracker({ onSwitch }: { onSwitch: (path: 'bank' | 'maker') => void }) {
  const { portal } = useDriver()
  const { t } = useT()
  const { products, models } = useCatalog()
  const d = portal!.driver!
  const bankPath = d.plan === 'loan'
  const partner = bankPath ? portal!.bank : portal!.maker
  const model = models.find((m) => m.id === d.modelId)
  const product = products.find((p) => p.bankId === d.bankId && (!model || p.kinds.includes(model.kind)))
  const steps = stepsOf(d.plan)
  const declined = d.stage === 'declined'
  const at = declined ? 1 : steps.findIndex((s) => s.stages.includes(d.stage))
  // picked up: every step done
  const step = d.stage === 'active' || d.stage === 'linked' ? steps.length : at
  const loan = d.loan
  const deal = d.offer
  const reason = bankPath ? loan?.reason : deal?.reason
  // after a no from a bank: the best package from another bank
  const next = declined && bankPath && model ? rankPackages(products.filter((p) => p.bankId !== d.bankId), models, model.kind, null).fit[0] : undefined
  return (
    <Glass tint={!declined} strong style={{ padding: 16, gap: 12 }}>
      <View className="flex-row items-center gap-3">
        <BankLogo bankId={(bankPath ? d.bankId : d.makerId) ?? ''} name={partner} size={44} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {bankPath ? t('Your loan') : t(PLAN_TITLE[d.plan as MakerPlan])}
          </Text>
          <Text className="text-sm text-muted">{[partner, model?.name].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <View className="flex-row">
        {steps.map((s, i) => {
          const done = i < step
          const now = i === step
          const bad = declined && now
          const ring = bad ? RED : done || now ? GREEN : '#D5DAD7'
          const line = (on: boolean, hide: boolean) => <View style={{ flex: 1, height: 3, backgroundColor: hide ? 'transparent' : on ? GREEN : '#E3E6EA' }} />
          return (
            <View key={s.label} className="flex-1 items-center gap-1.5">
              <View className="w-full flex-row items-center">
                {line(i <= step, i === 0)}
                <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: ring, backgroundColor: done ? GREEN : bad ? RED : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                  {done || bad ? (
                    <Text weight="bold" className="text-xs" style={{ color: '#fff' }}>
                      {bad ? '✕' : '✓'}
                    </Text>
                  ) : now ? (
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: GREEN }} />
                  ) : null}
                </View>
                {line(i < step, i === steps.length - 1)}
              </View>
              <Text numberOfLines={2} weight={now ? 'bold' : 'regular'} className="px-0.5 text-center text-[11px] leading-[14px]" style={{ color: i <= step ? '#1C1C1C' : '#9AA19D' }}>
                {t(s.label)}
              </Text>
            </View>
          )
        })}
      </View>
      <View className="rounded-2xl px-3 py-2.5" style={{ backgroundColor: declined ? '#FDECEA' : '#fff' }}>
        <Text weight="bold" className="text-lg" style={{ color: declined ? RED : GREEN }}>
          {t(SAY[d.stage], { p: partner, maker: portal!.maker })}
        </Text>
      </View>

      <SentByGrab partner={partner} sentAt={d.events[0]?.at} />

      {d.stage === 'bank_review' && loan?.docsRequested && product && (
        <View className="gap-2 rounded-2xl bg-white p-3">
          <Text weight="bold">{t('Bring these to {p}', { p: partner })}</Text>
          {product.docs
            .filter((x) => DOCS[x][1] === 'you')
            .map((x) => (
              <View key={x} className="flex-row items-center gap-2">
                <Icon name="list" size={18} color={GREEN} />
                <Text className="flex-1">{DOCS[x][0]}</Text>
              </View>
            ))}
        </View>
      )}

      {!declined && bankPath && loan?.rate != null && loan.amount > 0 && loan.term > 0 && (
        <StatRow
          items={[
            [t('A day'), usd2(daily(loan.amount, loan.rate, loan.term))],
            [t('Rate'), `${loan.rate}%`],
            [t('Months'), String(loan.term)],
          ]}
        />
      )}
      {!declined && !bankPath && deal?.decidedAt && (
        <StatRow
          items={[
            [t('A day'), usd2(deal.daily)],
            deal.months ? [t('Months'), String(deal.months)] : [t('Free trial'), t('{n} days', { n: deal.trialDays })],
          ]}
        />
      )}

      {declined && (
        <View className="gap-2">
          {reason && <Text className="text-muted">{t('Reason: {r}', { r: reason })}</Text>}
          {next && <BigButton label={t('Try {bank}: {amt} a day', { bank: next.product.bank, amt: usd2(next.high) })} onPress={() => nav.loan(next.product.id, next.term)} />}
          <BigButton outline label={bankPath ? 'Try the maker instead' : 'Try a bank loan instead'} onPress={() => onSwitch(bankPath ? 'maker' : 'bank')} />
        </View>
      )}
    </Glass>
  )
}

/** The document Grab issued and sent with the request: the driver can see exactly what the bank or maker got. */
function SentByGrab({ partner, sentAt }: { partner: string; sentAt?: string }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const when = sentAt ? new Date(sentAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''
  return (
    <View className="gap-2 rounded-2xl bg-white p-3">
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} className="min-h-12 flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: '#E6F7EE' }}>
          <Icon name="list" size={20} color={GREEN} />
        </View>
        <View className="flex-1">
          <Text weight="bold">{t('Grab income report')}</Text>
          <Text className="text-xs text-muted">{when ? t('Issued by Grab · sent to {p} on {date}', { p: partner, date: when }) : t('Issued by Grab · sent to {p}', { p: partner })}</Text>
        </View>
        <Text weight="semibold" className="text-primary">
          {open ? t('Hide') : t('View')}
        </Text>
      </Pressable>
      {open && (
        <View className="gap-1.5 border-t pt-2" style={{ borderColor: '#E3E6EA' }}>
          {INCOME_REPORT.map(([k, v]) => (
            <View key={k} className="flex-row justify-between gap-3">
              <Text className="flex-1 text-muted">{t(k)}</Text>
              <Text weight="semibold">{v}</Text>
            </View>
          ))}
          <Text className="pt-1 text-xs text-muted">{t('Only {p} sees it, because you agreed to share it.', { p: partner })}</Text>
        </View>
      )}
    </View>
  )
}

function BigButton({ label, onPress, outline, disabled }: { label: string; onPress: () => void; outline?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={cn('min-h-14 items-center justify-center rounded-full px-4 active:opacity-80', outline ? 'border-2 border-primary bg-white' : 'bg-primary')}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Text weight="bold" className={cn('text-center text-lg', outline ? 'text-primary' : 'text-white')}>
        {label}
      </Text>
    </Pressable>
  )
}

/** The 3 packages that fit this driver best, then the rest. */
export function LoanRecommendations() {
  const { evType } = useDriver()
  const { t } = useT()
  const { products, models, sample } = useCatalog()
  const [cash, setCash] = useState<number | null>(null)
  const [more, setMore] = useState(false)
  const { model, fit, other } = rankPackages(products, models, KIND_OF[evType], cash)

  return (
    <View className="gap-3">
      <View className="gap-2">
        <Text weight="semibold">How much can you pay before pickup?</Text>
        <GlassTabs items={CASH.map(([l]) => t(l))} value={t(CASH.find(([, v]) => v === cash)![0])} onChange={(l) => setCash(CASH.find(([x]) => t(x) === l)![1])} />
      </View>
      <View className="flex-row items-end justify-between pt-1">
        <Text weight="bold" className="text-lg">
          Top 3 for you
        </Text>
        {model && <Text className="text-xs text-muted">{`${model.name} · ${usd(model.price)}`}</Text>}
      </View>
      {fit.length ? (
        fit.slice(0, 3).map((k, i) => <PackageCard key={k.product.id} k={k} rank={i + 1} />)
      ) : (
        <Glass style={{ padding: 16, gap: 6 }}>
          <Text weight="bold">No package fits yet</Text>
          <Text className="text-muted">{other.length ? 'See below what each lender needs. Paying more up front or renting first can help.' : 'No lender offers a loan for this vehicle yet. Try renting instead.'}</Text>
        </Glass>
      )}
      {fit.length > 3 || other.length ? (
        <Pressable accessibilityRole="button" onPress={() => setMore(!more)}>
          <Glass radius={999} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Text weight="semibold" className="text-primary">
              {more ? t('Show less') : t('See all {n} packages', { n: fit.length + other.length })}
            </Text>
          </Glass>
        </Pressable>
      ) : null}
      {more && fit.slice(3).map((k) => <PackageCard key={k.product.id} k={k} />)}
      {more && other.length > 0 && <Text weight="bold">Not a fit right now</Text>}
      {more && other.map((k) => <PackageCard key={k.product.id} k={k} />)}
      {sample && <Text className="text-center text-xs text-muted">Sample loan terms, based on what banks published in 2026.</Text>}
    </View>
  )
}

/** Full-screen glass page: colour wash behind, a glass top bar, scrolling content. */
function GlassPage({ title, back, tabs, footer, children }: { title: string; back?: boolean; tabs?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets()
  return (
    <View className="flex-1">
      <GlassBackdrop />
      <View style={{ paddingTop: top + 6, paddingHorizontal: 12, paddingBottom: 6 }}>
        <Glass strong radius={22} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
          {back ? <IconButton name="back" label="Back" onPress={nav.pop} /> : <View className="w-3" />}
          <Text weight="bold" className="flex-1 px-1 text-xl" numberOfLines={1}>
            {title}
          </Text>
          <LangToggle />
          <View className="w-1" />
        </Glass>
      </View>
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 14, paddingBottom: tabs || footer ? 24 : 24 + bottom }}>
        {children}
      </ScrollView>
      {footer && (
        <View style={{ paddingHorizontal: 12, paddingBottom: 10 + (tabs ? 0 : bottom) }}>
          <Glass strong style={{ padding: 12, gap: 8 }}>
            {footer}
          </Glass>
        </View>
      )}
      {tabs}
    </View>
  )
}

/** One maker option: what it costs a day, in one line. */
function PlanCard({ plan, o, onPress }: { plan: MakerPlan; o: Offer; onPress: () => void }) {
  const { t } = useT()
  const day = makerDaily(o, plan)
  const line = plan === 'rent' ? t('Give it back any time') : t('Yours after {n} months', { n: o.rtb!.months })
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Glass style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: '#F1F8F4' }}>
          <Asset name={PLAN_PIC[plan]} size={40} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text weight="bold" className="text-lg">
            {t(PLAN_TITLE[plan])}
          </Text>
          <Text className="text-muted">{line}</Text>
        </View>
        <View className="items-end">
          <Text weight="bold" className="text-2xl text-primary">
            {usd2(day)}
          </Text>
          <Text className="text-xs text-muted">a day</Text>
        </View>
        <Icon name="chevron" size={20} color={GREEN} />
      </Glass>
    </Pressable>
  )
}

/** What the maker of this EV offers: rent or rent to buy. */
function MakerOptions() {
  const { evType } = useDriver()
  const { t } = useT()
  const { models, offers, sample } = useCatalog()
  const model = models.find((m) => m.kind === KIND_OF[evType])
  const o = model && offers.find((x) => x.modelId === model.id)
  if (!model || !o) {
    return (
      <Glass style={{ padding: 16 }}>
        <Text weight="bold">No maker offer for this EV yet.</Text>
      </Glass>
    )
  }
  const plans = (['rent', 'rtb'] as const).filter((p) => (p === 'rent' ? o.rent : o.rtb))
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <BankLogo bankId={o.makerId} name={o.maker} size={44} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {model.name}
          </Text>
          <Text className="text-sm text-muted">{`${o.maker} · ${t('price')} ${usd(model.price)}`}</Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-1.5">
        {o.trialDays > 0 && <Chip label={t('{n} days free trial', { n: o.trialDays })} />}
        <Chip label={o.deposit ? t('{amt} deposit', { amt: usd(o.deposit) }) : t('No deposit')} />
      </View>
      {plans.map((p) => (
        <PlanCard key={p} plan={p} o={o} onPress={() => nav.makerOffer(o.id, p)} />
      ))}
      {sample && <Text className="text-center text-xs text-muted">Sample offers.</Text>}
    </View>
  )
}

/** The "EV Smart Loan" tab: where my request is, then bank or maker, then the best options. */
export function SmartLoan() {
  const { evType, setEvType, portal } = useDriver()
  const { t } = useT()
  const mine = activeRequest(portal?.driver)
  const [path, setPath] = useState<'bank' | 'maker'>(mine && mine.plan !== 'loan' ? 'maker' : 'bank')
  const label = EV_TYPES.find((x) => x.id === evType)!.label
  // Tuk-tuks first: Grab starts there
  const order = ['tuktuk', 'moto', 'car'] as const
  const choice = (id: 'bank' | 'maker', pic: 'money' | 'tuktuk', title: string, sub: string) => {
    const on = path === id
    return (
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPath(id)} className="flex-1 active:opacity-80">
        {/* colours as styles: class names that change after the first render don't update on the web */}
        <View className="min-h-32 items-center justify-center gap-1 rounded-3xl p-3" style={{ backgroundColor: on ? '#E8F6EE' : '#fff', borderWidth: 2, borderColor: on ? GREEN : '#E3E6EA' }}>
          {on && (
            <View style={{ position: 'absolute', top: 10, right: 10, width: 24, height: 24, borderRadius: 12, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' }}>
              <Text weight="bold" className="text-xs" style={{ color: '#fff' }}>
                ✓
              </Text>
            </View>
          )}
          <Asset name={pic} size={48} />
          <Text weight="bold" className="text-lg" style={{ color: on ? GREEN : '#1C1C1C' }}>
            {t(title)}
          </Text>
          <Text className="text-center text-xs" style={{ color: '#6B7280' }}>
            {t(sub)}
          </Text>
        </View>
      </Pressable>
    )
  }
  return (
    <GlassPage title="EV Smart Loan" tabs={<BottomNav kind="main" active="smartloan" />}>
      {mine && <RequestTracker onSwitch={setPath} />}
      <View style={{ borderRadius: 26, padding: 18, backgroundColor: GREEN, flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
        <View className="flex-1 gap-1.5">
          <Text weight="bold" className="text-2xl leading-8" style={{ color: '#fff' }}>
            Own your EV, pay daily
          </Text>
          <Text style={{ color: 'rgba(255, 255, 255, 0.85)' }}>Paid from your Grab earnings.</Text>
          <View className="flex-row flex-wrap gap-1.5 pt-1.5">
            {[t('{n} months with Grab', { n: ME.grabMonths }), t('Rating {n}', { n: ME.rating.toFixed(1) }), t('About {amt} a day', { amt: usd(ME.avgDaily) })].map((l) => (
              <View key={l} className="rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)' }}>
                <Text weight="semibold" className="text-xs" style={{ color: '#fff' }}>
                  {l}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <Asset name={evType === 'tuktuk' ? 'tuktuk' : 'bolt'} size={92} />
      </View>
      <View className="gap-2">
        <Text weight="bold" className="text-lg">
          Which EV?
        </Text>
        <GlassTabs
          items={order.map((id) => t(EV_TYPES.find((x) => x.id === id)!.label))}
          value={t(label)}
          onChange={(l) => setEvType(order.find((id) => t(EV_TYPES.find((x) => x.id === id)!.label) === l)!)}
        />
      </View>
      <View className="gap-2">
        <Text weight="bold" className="text-lg">
          Get it from
        </Text>
        <View className="flex-row gap-3">
          {choice('bank', 'money', 'Bank', 'Loan')}
          {choice('maker', 'tuktuk', 'Maker', 'Rent · Rent to buy')}
        </View>
      </View>
      {path === 'bank' ? <LoanRecommendations /> : <MakerOptions />}
      <Pressable accessibilityRole="button" onPress={() => nav.apply('loan')}>
        <Glass style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="people" size={22} color={GREEN} />
          <Text weight="semibold" className="flex-1">
            Other lenders
          </Text>
          <Icon name="chevron" size={20} color={GREEN} />
        </Glass>
      </Pressable>
    </GlassPage>
  )
}

function Section({ title, right, children, tint }: { title: string; right?: ReactNode; children: ReactNode; tint?: boolean }) {
  return (
    <Glass tint={tint} style={{ padding: 16, gap: 10 }}>
      <View className="flex-row items-center justify-between">
        <Text weight="bold" className="text-lg">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </Glass>
  )
}

function Row({ name, value, strong }: { name: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row justify-between gap-3">
      <Text className="flex-1 text-muted">{name}</Text>
      <Text weight={strong ? 'bold' : 'semibold'} className={strong ? 'text-primary' : ''}>
        {value}
      </Text>
    </View>
  )
}

/** Everything a driver should know before applying: cost per day, whether they qualify, documents and next steps. */
export function LoanDetail() {
  const { id, term: termParam } = useLocalSearchParams<{ id: string; term: string }>()
  const { t } = useT()
  const { evType, portal, applyFor } = useDriver()
  const { products, models } = useCatalog()
  const product = products.find((p) => p.id === id)
  const model = models.find((m) => m.kind === KIND_OF[evType] && product?.kinds.includes(m.kind)) ?? models.find((m) => product?.kinds.includes(m.kind))
  const months = product ? [...product.months].sort((a, b) => a - b) : []
  const [term, setTerm] = useState(Number(termParam) || months[0])
  const [ok, setOk] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle')

  if (!product || !model) {
    return (
      <GlassPage title="Loan package" back>
        <Text>This loan is no longer offered.</Text>
      </GlassPage>
    )
  }
  const k = packageOf(product, model, months.includes(term) ? term : months[0], null)
  const r = product.rules
  const mine = portal?.driver
  const applied = !!activeRequest(mine) && mine!.stage !== 'declined'
  const checks: [state: boolean | null, text: string, you: string][] = [
    [ME.grabMonths >= r.grabMonths, t('Driving with Grab {n}+ months', { n: r.grabMonths }), t('You: {n} months', { n: ME.grabMonths })],
    [ME.rating >= r.minRating, t('Rating {n}+', { n: r.minRating.toFixed(1) }), t('You: {n}', { n: ME.rating.toFixed(1) })],
    [k.share <= r.maxShare, t('Repayment under {n}% of your earnings', { n: Math.round(r.maxShare * 100) }), t('You: about {n}% of {amt} a day', { n: Math.round(k.share * 100), amt: usd(ME.avgDaily) })],
    [null, t('Age {a} to {b}', { a: r.ageMin, b: r.ageMax }), 'The bank checks your ID card'],
  ]
  const canApply = k.fails.length === 0
  const apply = async () => {
    setState('sending')
    const sent = await applyFor(k)
    setState(sent ? 'idle' : 'failed')
  }

  return (
    <GlassPage
      title={product.name}
      back
      footer={
        applied ? (
          <Applied partner={mine?.plan === 'loan' ? portal?.bank || product.bank : portal?.maker || ''} />
        ) : (
          <>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => setOk(!ok)} className="min-h-11 flex-row items-center gap-3">
              <View className="h-7 w-7 items-center justify-center rounded-lg border-2" style={{ backgroundColor: ok ? GREEN : '#fff', borderColor: ok ? GREEN : '#9CA3AF' }}>
                {ok && <Text weight="bold" className="text-white">✓</Text>}
              </View>
              <Text className="flex-1 text-sm">{t('Grab may send my income report to {bank}', { bank: product.bank })}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!ok || !canApply || state === 'sending'}
              onPress={apply}
              className="min-h-14 items-center justify-center rounded-full bg-primary active:opacity-80"
              style={{ opacity: !ok || !canApply || state === 'sending' ? 0.4 : 1 }}
            >
              <Text weight="bold" className="text-white">
                {state === 'sending' ? t('Sending…') : t('Apply with {bank}', { bank: product.bank })}
              </Text>
            </Pressable>
            {state === 'failed' && <Text className="text-center text-sm text-reward">Could not reach Grab. Open the Grab website and try again.</Text>}
          </>
        )
      }
    >
      {/* 1. Lender, vehicle and price */}
      <Glass tint strong style={{ padding: 18, gap: 12 }}>
        <View className="flex-row items-center gap-3">
          <BankLogo bankId={product.bankId} name={product.bank} size={56} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {product.bank}
            </Text>
            <Text className="text-sm text-muted">{`${rateText(product)} ${t('a year')} · ${t('decision in {n} days', { n: product.approvalDays })}`}</Text>
          </View>
        </View>
        <View className="rounded-2xl p-3" style={{ backgroundColor: '#F6F7F8' }}>
          <Text weight="bold" className="text-lg">
            {model.name}
          </Text>
          <Text className="mb-2 text-sm text-muted">{`${model.maker} · ${model.range} km · ${model.battery} kWh`}</Text>
          <Row name="Vehicle price" value={usd(model.price)} />
          <Row name="You pay before pickup" value={usd(k.down)} />
          <Row name="Loan" value={usd(k.loan)} strong />
        </View>
      </Glass>

      {/* 2. What it costs each day */}
      <Section title="What you pay each day">
        <GlassTabs items={months.map((m) => t('{n} months', { n: m }))} value={t('{n} months', { n: k.term })} onChange={(l) => setTerm(months.find((m) => t('{n} months', { n: m }) === l)!)} />
        <Text weight="bold" className="text-4xl text-primary">
          {dailyText(k)}
        </Text>
        <Text className="text-sm text-muted">
          {t('Total interest {a}', { a: k.interest[0].toFixed(0) === k.interest[1].toFixed(0) ? usd(k.interest[0]) : `${usd(k.interest[0])}–${usd(k.interest[1])}` })}
        </Text>
        {['Taken from your Grab earnings. No trips to the bank.', 'Missed a day? It is added to the next day.'].map((x) => (
          <View key={x} className="flex-row gap-2">
            <Text className="text-primary">•</Text>
            <Text className="flex-1 text-sm">{x}</Text>
          </View>
        ))}
      </Section>

      {/* 3. Do I qualify? */}
      <Section
        title="Do you qualify?"
        right={
          <View className={cn('rounded-full px-3 py-1', canApply ? 'bg-primary' : 'bg-reward-soft')}>
            <Text weight="bold" className={cn('text-xs', canApply ? 'text-white' : 'text-reward')}>
              {canApply ? t('You can apply') : t('Not yet')}
            </Text>
          </View>
        }
      >
        {checks.map(([pass, text, you]) => (
          <View key={text} className="flex-row items-start gap-3">
            <View className={cn('mt-0.5 h-7 w-7 items-center justify-center rounded-full', pass === false ? 'bg-reward-soft' : pass ? 'bg-primary' : 'bg-white')}>
              <Text weight="bold" className={cn('text-xs', pass === false ? 'text-reward' : pass ? 'text-white' : 'text-muted')}>
                {pass === false ? '✕' : pass ? '✓' : '?'}
              </Text>
            </View>
            <View className="flex-1">
              <Text>{text}</Text>
              <Text className="text-xs text-muted">{you}</Text>
            </View>
          </View>
        ))}
        {k.loan < product.amountMin && <Text className="text-sm text-reward">The vehicle costs less than their smallest loan.</Text>}
        {k.share > r.maxShare && <Text className="text-sm text-reward">Pick a longer term to bring the daily payment down.</Text>}
      </Section>

      {/* 4. Documents */}
      <Section title="Documents to prepare">
        {product.docs.map((d) => {
          const [label, who] = DOCS[d]
          return (
            <View key={d} className="flex-row items-center gap-3 rounded-2xl px-3 py-2.5" style={{ backgroundColor: '#F6F7F8' }}>
              <Icon name="list" size={18} color={GREEN} />
              <Text className="flex-1">{label}</Text>
              <Text weight="semibold" className={cn('text-xs', who === 'you' ? 'text-muted' : 'text-primary')}>
                {who === 'you' ? 'You' : who === 'grab' ? 'Grab sends it' : 'The maker sends it'}
              </Text>
            </View>
          )
        })}
      </Section>

      {/* 5. Fine print */}
      <Text className="text-center text-xs text-muted">
        {[product.collateral ? 'Collateral needed.' : 'No collateral.', product.guarantor ? 'Guarantor needed.' : 'No guarantor.', 'Final approval and rate by the bank.']
          .map((x) => t(x))
          .join(' ')}
      </Text>
    </GlassPage>
  )
}

/** After applying: one line, and the way to follow it. */
function Applied({ partner }: { partner: string }) {
  const { t } = useT()
  return (
    <View className="gap-2">
      <Text weight="bold" className="text-center text-lg text-primary">
        {t('✓ Sent to {p}', { p: partner })}
      </Text>
      <BigButton outline label={t('See my request')} onPress={() => nav.reset('smartloan')} />
    </View>
  )
}

/** One maker option in full: what it costs, what to bring, and the button to ask. */
export function OfferDetail() {
  const { id, plan: planParam } = useLocalSearchParams<{ id: string; plan: string }>()
  const plan: MakerPlan = planParam === 'rtb' ? 'rtb' : 'rent'
  const { t } = useT()
  const { portal, applyOffer } = useDriver()
  const { offers, models } = useCatalog()
  const o = offers.find((x) => x.id === id)
  const model = o && models.find((m) => m.id === o.modelId)
  const [ok, setOk] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle')
  if (!o || !model) {
    return (
      <GlassPage title="Offer" back>
        <Text>This offer has ended.</Text>
      </GlassPage>
    )
  }
  const mine = activeRequest(portal?.driver)
  const applied = !!mine && mine.stage !== 'declined'
  const day = makerDaily(o, plan)
  const send = async () => {
    setState('sending')
    setState((await applyOffer(o, plan, model)) ? 'idle' : 'failed')
  }
  const facts: [string, string][] = [
    ...(plan !== 'rent' ? [[t('Yours after'), t('{n} months', { n: o.rtb!.months })] as [string, string]] : []),
    [t('Free trial'), o.trialDays ? t('{n} days', { n: o.trialDays }) : t('None')],
    [t('Deposit'), o.deposit ? usd(o.deposit) : t('None')],
  ]
  const bring = ['National ID card or passport', 'Driving licence']
  const note = plan === 'rent' ? 'Give it back any time.' : 'The EV is yours after the last payment.'

  return (
    <GlassPage
      title={PLAN_TITLE[plan]}
      back
      footer={
        applied ? (
          <Applied partner={mine!.plan === 'loan' ? portal?.bank ?? '' : portal?.maker ?? o.maker} />
        ) : (
          <>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => setOk(!ok)} className="min-h-12 flex-row items-center gap-3">
              <View className="h-8 w-8 items-center justify-center rounded-lg border-2" style={{ backgroundColor: ok ? GREEN : '#fff', borderColor: ok ? GREEN : '#9CA3AF' }}>
                {ok && <Text weight="bold" className="text-white">✓</Text>}
              </View>
              <Text className="flex-1">{t('Grab may send my income report to {p}', { p: o.maker })}</Text>
            </Pressable>
            <BigButton label={state === 'sending' ? t('Sending…') : t('Ask {p}', { p: o.maker })} disabled={!ok || state === 'sending'} onPress={send} />
            {state === 'failed' && <Text className="text-center text-sm text-reward">Could not reach Grab. Try again.</Text>}
          </>
        )
      }
    >
      <Glass tint strong style={{ padding: 18, gap: 10 }}>
        <View className="flex-row items-center gap-3">
          <BankLogo bankId={o.makerId} name={o.maker} size={56} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {model.name}
            </Text>
            <Text className="text-sm text-muted">{`${o.maker} · ${t('price')} ${usd(model.price)}`}</Text>
          </View>
        </View>
        <Text className="text-muted">{t('You pay a day')}</Text>
        <Text weight="bold" className="text-5xl text-primary">
          {usd2(day)}
        </Text>
        <Text>{t(note, { maker: o.maker })}</Text>
      </Glass>

      <Section title="The deal">
        {facts.map(([k, v]) => (
          <Row key={k} name={k} value={v} />
        ))}
        <Text className="text-sm text-muted">Taken from your Grab earnings each day.</Text>
      </Section>

      <Section title="Bring">
        {bring.map((x) => (
          <View key={x} className="flex-row items-center gap-3 rounded-2xl px-3 py-3" style={{ backgroundColor: '#F6F7F8' }}>
            <Icon name="list" size={18} color={GREEN} />
            <Text className="flex-1">{x}</Text>
          </View>
        ))}
      </Section>
    </GlassPage>
  )
}
