import { useLocalSearchParams } from 'expo-router'
import type { ReactNode } from 'react'
import { Linking, Pressable, Share, View } from 'react-native'
import { Bullets, Segmented } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { Card } from '@/demo/ui/card'
import { Text } from '@/components/text'
import { ASK, BRING, ENERGY_100KM, EV_TYPES, PARTNERS, SELLERS, SUPPORTERS, partnerById, wayOf, type EvType, type Partner } from '@/demo/data/partners'
import type { Way } from '@/demo/data/plans'
import { riel } from '@/demo/data/types'
import { nav, useDemo } from '@/demo/store'
import { DemoTag } from '@/demo/ui/tag'
import { Fact, Screen as Page } from '@/components/page'
import { usd } from '@/data/loans'
import { useT } from '@/lib/i18n'
import { nav as main } from '@/lib/nav'
import { useView } from '@/lib/store'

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
      <View className="flex-row items-center gap-2">
        <Text weight="bold">Energy for 100 km</Text>
        <DemoTag />
      </View>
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
  if (!p)
    return (
      <Page title="Partner" onBack={nav.pop}>
        <Text>Partner not found.</Text>
      </Page>
    )
  const way = wayOf(p)
  return (
    <Page title={p.name} onBack={nav.pop}>
      <NotWithGrab />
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
    </Page>
  )
}

/** Real: the proof of income Grab makes from this driver's own trips, once Grab has checked them. */
function IncomeReport() {
  const { t } = useT()
  const { record, profile } = useView()
  const rows: [string, string][] = record
    ? [
        ['Months with Grab', String(record.grabMonths)],
        ['Trips a month', String(record.tripsPerMonth)],
        ['Rating', record.rating.toFixed(1)],
        ['Average a month', usd(record.avgMonthly)],
        ['Average a day', usd(record.avgDaily)],
      ]
    : []
  const share = () => Share.share({ message: [t('Grab income report'), ...rows.map(([k, v]) => `${t(k)}: ${v}`)].join('\n') }).catch(() => {})
  return (
    <Card className="gap-3 bg-primary-soft">
      <Text weight="bold" className="text-lg">
        Your Grab income report
      </Text>
      {record ? (
        <>
          <Text className="text-muted">Lenders and rental companies ask for proof of income. This is yours, from your trips. You choose who sees it.</Text>
          {rows.map(([name, value]) => (
            <Fact key={name} name={name} value={value} />
          ))}
          <Button variant="outline" icon="share" label="Share my report" onPress={share} />
        </>
      ) : profile.status === 'new' ? (
        <>
          <Text className="text-muted">Lenders and rental companies ask for proof of income. Grab can make it from your trips after it checks your account.</Text>
          <Button label="Ask Grab to check me" onPress={() => main.tab('smartloan')} />
        </>
      ) : (
        <Text className="text-muted">Your report shows here after Grab checks your account.</Text>
      )}
    </Card>
  )
}

/** These companies have not agreed to anything with Grab, and the page says so. */
function NotWithGrab({ many }: { many?: boolean }) {
  return (
    <Card className="bg-surface">
      <Text className="text-sm text-muted">
        {many
          ? "These companies do not work with Grab yet. This is public information. Ask them for today's price and terms."
          : "This company does not work with Grab yet. This is public information. Ask them for today's price and terms."}
      </Text>
    </Card>
  )
}

/** Other companies to ask, outside Grab. The ones that work with Grab are on the EV Smart Loan tab. */
export function Apply() {
  const { id } = useLocalSearchParams<{ id: Way }>()
  const way: Way = id === 'loan' ? 'loan' : 'rent'
  const { evType, setEvType } = useDemo()
  const forType = (list: Partner[]) => list.filter((p) => p.types.includes(evType))
  const partners = forType(PARTNERS[way])
  const sellers = forType(SELLERS)
  const supporters = forType(SUPPORTERS)
  return (
    <Page title={way === 'rent' ? 'Rent an EV' : 'EV loan'} onBack={nav.pop}>
      <Pressable accessibilityRole="button" onPress={() => main.smartloan(way === 'loan' ? 'bank' : 'maker')}>
        <Card className="flex-row items-center gap-3 border-2 border-primary bg-primary-soft">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
            <Text weight="bold" className="text-white">
              ★
            </Text>
          </View>
          <View className="flex-1">
            <Text weight="bold">{way === 'loan' ? 'See loans that fit you' : 'See rentals that fit you'}</Text>
            <Text className="text-sm text-muted">In EV Smart Loan: cost per day, what you need, apply in the app</Text>
          </View>
          <Text weight="bold" className="text-primary">
            ›
          </Text>
        </Card>
      </Pressable>
      <EvPicker value={evType} onChange={setEvType} />
      <EnergyCard type={evType} />
      <IncomeReport />
      <Text weight="bold">{way === 'loan' ? 'Other lenders to ask' : 'Other companies to ask'}</Text>
      <NotWithGrab many />
      {partners.length ? (
        partners.map((p) => <PartnerCard key={p.id} p={p} />)
      ) : (
        <Card className="gap-3">
          <Text className="text-muted">
            {way === 'loan' ? 'We have not found another lender for this EV yet.' : evType === 'moto' ? 'We have not found a company that rents electric motos yet.' : 'We have not found a company that rents electric cars yet.'}
          </Text>
        </Card>
      )}
      {way === 'loan' && sellers.length > 0 && <Text weight="bold">Where to buy the EV</Text>}
      {way === 'loan' && sellers.map((p) => <PartnerCard key={p.id} p={p} />)}
      {supporters.length > 0 && <Text weight="bold">Also working on EV tuk-tuks</Text>}
      {supporters.map((p) => (
        <PartnerCard key={p.id} p={p} />
      ))}
    </Page>
  )
}
