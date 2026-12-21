import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Linking, Pressable, Share, View } from 'react-native'
import { Screen } from '@/components/screen'
import { Bullets, Pill, Segmented } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Text } from '@/components/ui/text'
import { ASK, BRING, ENERGY_100KM, EV_TYPES, INCOME_REPORT, PARTNERS, SELLERS, SUPPORTERS, livePartners, partnerById, reportGaps, wayOf, type EvType, type Partner } from '@/data/partners'
import type { Way } from '@/data/plans'
import { useT } from '@/lib/i18n'
import { nav, useDriver } from '@/lib/store'
import { riel } from '@/data/types'
import type { PortalView, Stage } from '@/lib/portal'
import { cn } from '@/lib/utils'

function Agree({ text, on, onChange }: { text: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => onChange(!on)} className="min-h-12 flex-row items-center gap-3">
      <View className={cn('h-7 w-7 items-center justify-center rounded-lg border-2', on ? 'border-primary bg-primary' : 'border-line')}>
        {on && (
          <Text weight="bold" className="text-white">
            ✓
          </Text>
        )}
      </View>
      <Text className="flex-1">{text}</Text>
    </Pressable>
  )
}

/** The partner's initials on its colour, in place of a logo. */
export function Badge({ p, size = 44 }: { p: Partner; size?: number }) {
  const [initials, color] = p.badge
  return (
    <View style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: color }} className="items-center justify-center">
      <Text weight="bold" className="text-white" style={{ fontSize: size / (initials.length > 2 ? 3.6 : 2.8) }}>
        {initials}
      </Text>
    </View>
  )
}

/** One partner in the list: tap to see the details. */
function PartnerCard({ p }: { p: Partner }) {
  const { t } = useT()
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.partner(p.id)}>
      <Card className="gap-2">
        <View className="flex-row items-start gap-3">
          <Badge p={p} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {p.name}
            </Text>
            <Text className="text-sm text-muted">{p.kind}</Text>
          </View>
        </View>
        <Text>{p.offer}</Text>
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 text-sm text-muted" numberOfLines={1}>{`📍 ${t(p.contact)}`}</Text>
          <Text weight="semibold" className="text-primary">
            See details ›
          </Text>
        </View>
      </Card>
    </Pressable>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-3">
      <Text weight="bold" className="text-lg">
        {title}
      </Text>
      {children}
    </Card>
  )
}

/** Moto, tuk-tuk or car: the partners and numbers below follow this choice. */
function EvPicker({ value, onChange }: { value: EvType; onChange: (t: EvType) => void }) {
  const label = EV_TYPES.find((x) => x.id === value)!.label
  return (
    <View className="gap-2">
      <Text weight="bold">Which EV?</Text>
      <Segmented items={EV_TYPES.map((x) => x.label)} value={label} onChange={(l) => onChange(EV_TYPES.find((x) => x.label === l)!.id)} />
    </View>
  )
}

function Bar({ name, value, max, green }: { name: string; value: number; max: number; green?: boolean }) {
  return (
    <View className="gap-1">
      <View className="flex-row justify-between">
        <Text className="text-sm text-muted">{name}</Text>
        <Text weight="semibold" className="text-sm">
          {riel(value)}
        </Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-surface">
        <View className={green ? 'h-2 rounded-full bg-primary' : 'h-2 rounded-full bg-muted'} style={{ width: `${(value / max) * 100}%` }} />
      </View>
    </View>
  )
}

/** Fuel against charging for 100 km, for the chosen EV. Sample numbers. */
function EnergyCard({ type }: { type: EvType }) {
  const { t } = useT()
  const e = ENERGY_100KM[type]
  return (
    <Card className="gap-3">
      <Text weight="bold">Energy for 100 km</Text>
      <Bar name={e.fuelName} value={e.fuel} max={e.fuel} />
      <Bar name="Charging (Grab price)" value={e.ev} max={e.fuel} green />
      <Text weight="semibold" className="text-primary">{t('You keep about {n} more', { n: riel(e.fuel - e.ev) })}</Text>
      <Text className="text-xs text-muted">Fuel about ៛4,500 a litre, charging ៛750 a kWh.</Text>
    </Card>
  )
}

/** Everything about one partner: what they offer, what the driver gets, what to ask and bring, and where to find them. */
export function PartnerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const p = partnerById(id)
  const { t } = useT()
  const { portal, reportMade, sendLead } = useDriver()
  const [unreachable, setUnreachable] = useState(false)
  if (!p) return <Screen title="Partner" back><Text>Partner not found.</Text></Screen>
  const way = wayOf(p)
  const mine = portal?.driver
  // Supporters do not rent or lend: no report to send them
  const forReport = way === 'rent' || way === 'loan'
  const canSend = forReport && reportMade && (!mine || mine.stage === 'declined')
  const send = async () => {
    const ok = await sendLead(way as Way, p.name)
    setUnreachable(!ok)
    if (ok) nav.pop()
  }
  return (
    <Screen title={p.name} back>
      <Card className="items-center gap-2 bg-primary-soft">
        <Badge p={p} size={72} />
        <Text weight="bold" className="text-center text-xl">
          {p.name}
        </Text>
        <Text className="text-center text-muted">{p.kind}</Text>
      </Card>
      <Section title="What they offer">
        <Text>{p.offer}</Text>
        {p.note && <Text className="text-sm text-reward">{`⚠️ ${t(p.note)}`}</Text>}
      </Section>
      <Section title="Benefits for you">
        <Bullets items={p.benefits} />
      </Section>
      <Section title="Ask before you sign">
        <Bullets items={ASK[way]} />
      </Section>
      <Section title="What to bring">
        <Bullets items={BRING[way]} />
      </Section>
      <Section title="Contact and location">
        <Text>{`📍 ${t(p.contact)}`}</Text>
        <Button icon="pin" label="Open in Maps" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.map)}`)} />
        <View className="flex-row gap-2">
          {p.website && <Button className="flex-1" variant="soft" label="Website" onPress={() => Linking.openURL(p.website!)} />}
          <Button className="flex-1" variant="outline" label="Source" onPress={() => Linking.openURL(p.source)} />
        </View>
      </Section>
      {canSend && <Button icon="share" label="Send my income report" onPress={send} />}
      {forReport && !reportMade && <Text className="text-center text-sm text-muted">Make your Grab income report on the previous page to send it here.</Text>}
      {unreachable && <Text className="text-sm text-reward">Could not reach Grab. Open the Grab website and try again.</Text>}
    </Screen>
  )
}

/** The one thing Grab still does: proof of income from the driver's trips, only with their OK. */
function IncomeReport({ made, onMake }: { made: boolean; onMake: () => void }) {
  const { t } = useT()
  const [ok, setOk] = useState(false)
  // Grab sets who can make a report on the Grab website
  const gaps = reportGaps(useDriver().settings)
  const share = () =>
    Share.share({ message: [t('Grab income report'), ...INCOME_REPORT.map(([k, v]) => `${t(k)}: ${v}`)].join('\n') })
  return (
    <Card className="gap-3 bg-primary-soft">
      <Text weight="bold" className="text-lg">
        Your Grab income report
      </Text>
      <Text className="text-muted">Lenders and rental companies ask for proof of income. Grab can make it from your trips. You choose who sees it.</Text>
      {!made && gaps.length > 0 ? (
        <>
          <Text weight="semibold">Before Grab can make your report:</Text>
          {gaps.map(([text, vars]) => (
            <Text key={text}>{`• ${t(text, vars)}`}</Text>
          ))}
          <Text className="text-sm text-muted">Keep driving with Grab. The report opens as soon as you are ready.</Text>
        </>
      ) : !made ? (
        <>
          <Agree text="I agree that Grab makes this report for me" on={ok} onChange={setOk} />
          <Button label="Make my report" disabled={!ok} onPress={onMake} />
        </>
      ) : (
        <>
          {INCOME_REPORT.map(([name, value]) => (
            <View key={name} className="flex-row justify-between gap-3">
              <Text className="flex-1 text-muted">{name}</Text>
              <Text weight="semibold">{value}</Text>
            </View>
          ))}
          <Text className="text-xs text-muted">Open a partner below to send it, or share it another way.</Text>
          <Button variant="outline" label="Share another way" onPress={share} />
        </>
      )}
    </Card>
  )
}

const STAGE_LABEL: Record<Stage, string> = {
  lead: 'New',
  bank_review: 'Bank review',
  maker_review: 'Maker review',
  declined: 'Declined',
  ordered: 'Ordered',
  prep: 'Preparing',
  ready: 'Ready',
  active: 'Handed over',
  linked: 'Charging linked',
}

// English text with {bank} / {maker} filled in after translation
const STATUS: Record<Stage, string> = {
  lead: 'Grab got your report and is checking it.',
  bank_review: '{bank} is checking your loan.',
  maker_review: '{maker} is checking your request.',
  declined: '{bank} said no this time. You can ask to rent instead.',
  ordered: 'Your EV is ordered from {maker}.',
  prep: '{maker} is getting your EV ready.',
  ready: 'Your EV is ready. Pick it up at {maker}.',
  active: '{maker} handed over your EV.',
  linked: 'Your EV is on the road and charging is linked.',
}

/** Where the driver's request is: Grab and the partners move it along on the Grab website. */
function LeadStatus({ p }: { p: PortalView }) {
  const { t } = useT()
  const stage = p.driver!.stage
  return (
    <Card className="gap-2 border-2 border-primary">
      <View className="flex-row items-center justify-between gap-2">
        <Text weight="bold">Your request</Text>
        <Pill label={STAGE_LABEL[stage]} tone={stage === 'declined' ? 'grey' : stage === 'lead' ? 'amber' : 'green'} />
      </View>
      <Text>{t(STATUS[stage], { bank: p.bank, maker: p.maker })}</Text>
    </Card>
  )
}
/** Rent or loan: who offers it and how to reach them. The driver deals with the partner directly. */
export function Apply() {
  const { id } = useLocalSearchParams<{ id: Way }>()
  const way: Way = id === 'loan' ? 'loan' : 'rent'
  const { portal, reportMade, makeReport, evType, setEvType, settings } = useDriver()
  const forType = (list: Partner[]) => livePartners(list, settings).filter((p) => p.types.includes(evType))
  const partners = forType(PARTNERS[way])
  const sellers = forType(SELLERS)
  const supporters = forType(SUPPORTERS)
  const mine = portal?.driver ? portal : null
  return (
    <Screen title={way === 'rent' ? 'Rent an EV' : 'EV loan'} back>
      {mine && <LeadStatus p={mine} />}
      <Card className="gap-1">
        <Text weight="bold">How it works</Text>
        <Text className="text-muted">
          {way === 'rent'
            ? 'Send your income report to a partner you choose. The partner checks it and gets your EV ready. You pick it up there.'
            : 'Send your income report to a lender you choose. The lender decides on your loan. The loan is between you and the lender.'}
        </Text>
        <Text className="text-sm text-muted">Grab starts with EV tuk-tuks. Motos and cars use the same steps.</Text>
      </Card>
      <EvPicker value={evType} onChange={setEvType} />
      {way === 'loan' && (
        <Pressable accessibilityRole="button" onPress={() => nav.reset('smartloan')}>
          <Card className="flex-row items-center gap-3 border-2 border-primary bg-primary-soft">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
              <Text weight="bold" className="text-white">★</Text>
            </View>
            <View className="flex-1">
              <Text weight="bold">See your top 3 loan packages</Text>
              <Text className="text-sm text-muted">In EV Smart Loan: cost per day, what you need, apply in the app</Text>
            </View>
            <Text weight="bold" className="text-primary">›</Text>
          </Card>
        </Pressable>
      )}
      <EnergyCard type={evType} />
      <IncomeReport made={reportMade} onMake={makeReport} />
      <Text weight="bold">{way === 'loan' ? 'Other lenders to ask' : 'Possible partners'}</Text>
      {partners.length ? (
        partners.map((p) => <PartnerCard key={p.id} p={p} />)
      ) : (
        <Card className="gap-3">
          <Text className="text-muted">
            {evType === 'moto' ? 'We have not found a company that rents electric motos yet.' : 'We have not found a company that rents electric cars yet.'}
          </Text>
          <Button variant="soft" label="See EV loans instead" onPress={() => nav.apply('loan')} />
        </Card>
      )}
      {way === 'loan' && sellers.length > 0 && <Text weight="bold">Where to buy the EV</Text>}
      {way === 'loan' && sellers.map((p) => <PartnerCard key={p.id} p={p} />)}
      {supporters.length > 0 && <Text weight="bold">Also working on EV tuk-tuks</Text>}
      {supporters.map((p) => (
        <PartnerCard key={p.id} p={p} />
      ))}
    </Screen>
  )
}
