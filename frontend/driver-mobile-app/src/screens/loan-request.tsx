// What a driver needs for a loan: photos to add in the app, papers that others send, and what to take to the bank.
import * as ImagePicker from 'expo-image-picker'
import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Image, Linking, Pressable, View } from 'react-native'
import { Icon, type IconName } from '@/components/icon'
import { Logo } from '@/components/logo'
import { BigButton, Fact, GREEN, Problem, Screen, Section } from '@/components/page'
import { Popup } from '@/components/popup'
import { Text } from '@/components/text'
import { docOf, KIND_LABEL, lendsFor, monthsFor, packageOf, usd, type Kind, type Product } from '@/data/loans'
import { currentOf, inProgress } from '@/data/requests'
import { MOCK } from '@/data/sample'
import { nav as go } from '@/demo/store'
import { DemoTag } from '@/demo/ui/tag'
import type { GrabRecord, Request } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { setPassport, setPhoto, slotsOf, usePapers, type Slot } from '@/lib/papers'
import { useCheckedView, useDriver } from '@/lib/store'
import { useSend } from '@/screens/auth'
import { Applied } from '@/screens/loans'

/** The papers the driver takes along: everything that is theirs, except the photo of their face. */
const toBring = (p: Product) => p.docs.filter((d) => docOf(d)[1] === 'you' && d !== 'selfie')

function Line({ icon, title, note }: { icon: IconName; title: string; note?: string }) {
  return (
    <View className="flex-row items-start gap-3">
      <View style={{ paddingTop: 3 }}>
        <Icon name={icon} size={18} color={GREEN} />
      </View>
      <View className="flex-1">
        <Text>{title}</Text>
        {!!note && <Text className="text-sm text-muted">{note}</Text>}
      </View>
    </View>
  )
}

/** On the page of a loan: everything it takes, in three short lists. */
export function Requirements({ product, down }: { product: Product; down: number }) {
  const { t } = useT()
  const upload = product.docs.filter((d) => slotsOf(d, false))
  const others = product.docs.filter((d) => docOf(d)[1] !== 'you')
  const Part = ({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) => (
    <View className="gap-2 rounded-2xl p-3" style={{ backgroundColor: '#F5F8F5' }}>
      <View className="flex-row items-center gap-2">
        <Icon name={icon} size={20} color={GREEN} />
        <Text weight="bold" className="flex-1">
          {title}
        </Text>
      </View>
      {children}
    </View>
  )
  const Item = ({ text }: { text: string }) => (
    <View className="flex-row gap-2">
      <Text className="text-muted">•</Text>
      <Text className="flex-1">{text}</Text>
    </View>
  )
  return (
    <Section title="What you need for this loan">
      <Part icon="camera" title={t('Add photos in the app')}>
        {upload.map((d) => (
          <Item key={d} text={t(docOf(d)[0])} />
        ))}
      </Part>
      {others.length > 0 && (
        <Part icon="check" title={t('Sent for you')}>
          {others.map((d) => (
            <Item key={d} text={t(docOf(d)[0])} />
          ))}
        </Part>
      )}
      <Part icon="bank" title={t('Take to {p} after it says yes', { p: product.bank })}>
        <Item text={t('The original papers')} />
      </Part>
    </Section>
  )
}

/** What the lender itself says about the loan, and how sure we are of it. */
export function LenderSays({ product, kind }: { product: Product; kind: Kind }) {
  const { t } = useT()
  const { info, rateMin: n } = product
  if (!info) return null
  const { source } = info
  const warnings = [
    ...(lendsFor(product, kind) ? [] : [t('These are its car loan terms. Ask if it lends for this: {k}.', { k: t(KIND_LABEL[kind]) })]),
    ...(product.rateEstimate ? [t('This lender does not publish its interest. We used {n}% as an estimate. Ask for the real one.', { n })] : []),
    ...(product.rateFrom ? [t('Its interest starts at {n}%. Yours can be higher, and then you pay more.', { n })] : []),
  ]
  return (
    <Section title={t('What {p} says', { p: product.bank })}>
      {warnings.map((w) => (
        <View key={w} className="flex-row gap-3 rounded-2xl bg-reward-soft p-3">
          <Icon name="shield" size={20} color="#8A5A12" />
          <Text className="flex-1 text-sm">{w}</Text>
        </View>
      ))}
      {info.notes.map(([text, vars]) => (
        <View key={text} className="flex-row gap-2">
          <Text className="text-muted">•</Text>
          <Text className="flex-1">{t(text, vars)}</Text>
        </View>
      ))}
      <Text className="text-sm text-muted">{t(!info.confirmed ? 'Not confirmed with the lender yet. Ask before you decide.' : source ? 'From the lender’s website, December 2026. Ask the lender before you decide.' : 'Told by the lender. Ask the lender before you decide.')}</Text>
      {source && (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(source)} className="min-h-11 justify-center active:opacity-70">
          <Text weight="semibold" className="text-primary">
            {t('Open the lender’s page')}
          </Text>
        </Pressable>
      )}
    </Section>
  )
}

const openMap = (query: string) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`)

function SmallButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-primary-soft px-2 active:opacity-80" style={{ minHeight: 48 }}>
      <Icon name={icon} size={18} color={GREEN} />
      <Text weight="semibold" className="text-primary">
        {label}
      </Text>
    </Pressable>
  )
}

/** What to take to the bank, where it is, and how to reach it. */
export function VisitBank({ product, down, maker }: { product: Product; down: number; maker: string }) {
  const { t } = useT()
  const { office } = product
  return (
    <>
      <View className="gap-3">
        <Text weight="semibold">{t('Bring the originals, not copies')}</Text>
        {toBring(product).map((d) => (
          <Line key={d} icon="list" title={t(docOf(d)[0])} />
        ))}
      </View>
      <View className="gap-3 rounded-2xl p-3" style={{ backgroundColor: '#F5F8F5' }}>
        <View className="flex-row items-center gap-3">
          <Logo id={product.bankId} name={product.bank} size={42} />
          <View className="flex-1">
            <Text weight="bold">{office ? `${product.bank} · ${t('Head office')}` : product.bank}</Text>
            {office && <Text className="text-sm text-muted">{office.address}</Text>}
          </View>
        </View>
        <View className="flex-row gap-2">
          {office && <SmallButton icon="phone" label="Call" onPress={() => Linking.openURL(`tel:${office.phone.replace(/\s/g, '')}`)} />}
          <SmallButton icon="pin" label={office ? 'Map' : 'Find a branch'} onPress={() => openMap(office ? `${product.bank}, ${office.address}` : `${product.bank} branch`)} />
        </View>
        {office && (
          <Pressable accessibilityRole="link" onPress={() => openMap(`${product.bank} branch near me`)} className="min-h-11 items-center justify-center active:opacity-70">
            <Text weight="semibold" className="text-primary">
              Find a branch near me
            </Text>
          </Pressable>
        )}
      </View>
      {/* A rule of the National Bank of Cambodia */}
      <View className="flex-row gap-3 rounded-2xl bg-reward-soft p-3">
        <Icon name="shield" size={20} color="#8A5A12" />
        <Text className="flex-1 text-sm">The bank looks at your ID card and family book, then gives them back. Do not leave them there.</Text>
      </View>
    </>
  )
}

/** A small place for one photo. The name is under it when a paper has two sides. */
function PhotoTile({ slot, title, named, uri, onPress }: { slot: Slot; title: string; named: boolean; uri?: string; onPress: () => void }) {
  const { t } = useT()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${t(uri ? 'Added' : 'Add photo')}`} onPress={onPress} className="items-center gap-0.5 active:opacity-80">
      <View className="items-center justify-center overflow-hidden" style={{ width: 64, height: 52, borderRadius: 10, borderWidth: 1.5, borderStyle: uri ? 'solid' : 'dashed', borderColor: uri ? GREEN : '#A9BDB0', backgroundColor: '#F5F8F5' }}>
        {uri ? (
          <>
            <Image source={{ uri }} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
            <View className="items-center justify-center rounded-full bg-primary" style={{ width: 22, height: 22 }}>
              <Icon name="check" size={14} color="#fff" />
            </View>
          </>
        ) : (
          <Icon name="camera" size={20} color={GREEN} />
        )}
      </View>
      {named && (
        <Text className="text-muted" style={{ fontSize: 13, lineHeight: 18 }}>
          {t(slot.label)}
        </Text>
      )}
    </Pressable>
  )
}

/** What the bank gets from Grab: the same numbers the driver sees here. */
export function EarningsReport({ record }: { record: GrabRecord }) {
  const { date } = useT()
  const most = Math.max(1, ...record.monthly.map((m) => m.earnings_usd))
  return (
    <View className="gap-3">
      <View className="gap-1.5">
        <Fact strong name="Average a month" value={usd(record.avgMonthly)} />
        <Fact name="Months with Grab" value={String(record.grabMonths)} />
        <Fact name="Trips a month" value={String(record.tripsPerMonth)} />
        <Fact name="Rating" value={record.rating.toFixed(1)} />
      </View>
      {record.monthly.length > 0 && (
        <View className="flex-row items-end gap-2 rounded-2xl px-3 py-3" style={{ backgroundColor: '#F5F8F5' }}>
          {record.monthly.map((m) => (
            <View key={m.month} className="flex-1 items-center">
              <Text weight="semibold" style={{ fontSize: 12, lineHeight: 18 }}>
                {usd(m.earnings_usd)}
              </Text>
              <View style={{ width: '72%', height: Math.max(4, Math.round((56 * m.earnings_usd) / most)), borderRadius: 5, backgroundColor: GREEN }} />
              <Text className="text-muted" style={{ fontSize: 12, lineHeight: 20 }}>
                {date(`${m.month}-15`, { month: 'short' })}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

/** One step: a line that opens and closes, with a tick when it is done. */
function Step({ n, title, note, done, open, last, onToggle, children }: { n: number; title: string; note: string; done: boolean; open: boolean; last?: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <View className="items-center justify-center rounded-full" style={{ width: 32, height: 32, marginTop: 8, borderWidth: 2, borderColor: done || open ? GREEN : '#C9D3CC', backgroundColor: done ? GREEN : '#fff' }}>
          {done ? (
            <Icon name="check" size={17} color="#fff" />
          ) : (
            <Text key={String(open)} weight="bold" style={{ fontSize: 14, lineHeight: 20, color: open ? GREEN : '#66756c' }}>
              {String(n)}
            </Text>
          )}
        </View>
        {!last && <View style={{ flex: 1, width: 2, marginTop: 4, marginBottom: -4, backgroundColor: done ? GREEN : '#DDE5DF' }} />}
      </View>
      <View className="flex-1" style={{ paddingBottom: last ? 0 : 14 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} className="min-h-12 flex-row items-center gap-2 active:opacity-70">
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {title}
            </Text>
            <Text key={note} className="text-sm" style={{ color: done ? GREEN : '#66756c' }}>
              {note}
            </Text>
          </View>
          <Icon name={open ? 'up' : 'down'} size={20} color="#66756c" />
        </Pressable>
        {open && <View className="gap-3 pt-2">{children}</View>}
      </View>
    </View>
  )
}

/** Take a photo or choose one. After a new photo it asks for the next one, so the driver does not go back and forth. */
export function PhotoMenu({ slot, title, count, has, onAdded, onClose }: { slot: Slot; title: string; count: string; has: boolean; onAdded: () => void; onClose: () => void }) {
  const { t } = useT()
  const [problem, setProblem] = useState('')
  // The popup stays until there is a photo: on an iPhone the camera cannot open from a popup that is closing
  const pick = async (camera: boolean) => {
    setProblem('')
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return setProblem('Allow the camera in your phone settings, or choose a photo.')
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 }
      const r = camera ? await ImagePicker.launchCameraAsync({ ...options, cameraType: slot.id === 'selfie' ? ImagePicker.CameraType.front : ImagePicker.CameraType.back }) : await ImagePicker.launchImageLibraryAsync(options)
      if (r.canceled) return
      setPhoto(slot.id, r.assets[0].uri)
      onAdded()
    } catch {
      setProblem('This photo did not open. Try another one.')
    }
  }
  return (
    <Popup onClose={onClose}>
      <View className="gap-1">
        <Text weight="semibold" className="text-center text-sm text-primary">
          {count}
        </Text>
        <Text weight="bold" className="text-center text-xl">
          {title}
        </Text>
        <Text className="text-center text-sm text-muted">{slot.id === 'selfie' ? t('Look at the camera, in good light.') : t('Show all 4 corners. The words must be easy to read.')}</Text>
      </View>
      <View className="gap-3">
        <BigButton label="Take a photo" onPress={() => pick(true)} />
        <BigButton outline label="Choose from my phone" onPress={() => pick(false)} />
        {has && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setPhoto(slot.id, null)
              onClose()
            }}
            className="min-h-11 items-center justify-center active:opacity-70"
          >
            <Text weight="semibold" style={{ color: '#C0392B' }}>
              Remove photo
            </Text>
          </Pressable>
        )}
        {!!problem && <Problem text={problem} />}
      </View>
    </Popup>
  )
}

/** One line of the "what next" list: done, happening now, or still to come. */
function Next({ state, title, note, last }: { state: 'done' | 'now' | 'later'; title: string; note?: string; last?: boolean }) {
  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <View className="items-center justify-center rounded-full" style={{ width: 28, height: 28, borderWidth: 2, borderColor: state === 'later' ? '#C9D3CC' : state === 'now' ? '#C98A1B' : GREEN, backgroundColor: state === 'done' ? GREEN : '#fff' }}>
          {state === 'done' ? <Icon name="check" size={16} color="#fff" /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: state === 'now' ? '#C98A1B' : '#C9D3CC' }} />}
        </View>
        {!last && <View style={{ flex: 1, width: 2, marginVertical: 2, backgroundColor: state === 'done' ? GREEN : '#DDE5DF' }} />}
      </View>
      <View className="flex-1" style={{ paddingBottom: last ? 0 : 14 }}>
        <Text weight={state === 'later' ? 'regular' : 'bold'} className={state === 'later' ? 'text-muted' : ''}>
          {title}
        </Text>
        {!!note && <Text className="text-sm text-muted">{note}</Text>}
      </View>
    </View>
  )
}

/** Photos the bank does not have yet: add them and send, also after the app was closed. */
export function MissingPhotos({ request, product }: { request: Request; product: Product }) {
  const { t } = useT()
  const { sendPhotos } = useDriver()
  const { busy, problem, send } = useSend()
  const { photos, passport } = usePapers()
  const [asking, setAsking] = useState<{ slot: Slot; title: string } | null>(null)
  const sent = request.sentSlots
  // Made-up data keeps no photos; a bank takes them only until the EV is being prepared
  if (!sent || (request.stage !== 'bank_review' && request.stage !== 'ordered')) return null
  const sentId = sent.some((x) => x.startsWith('id-'))
  const usePassport = sent.includes('passport') || (passport && !sentId)
  const missing = product.docs.flatMap((d) => {
    const s = slotsOf(d, usePassport)
    if (!s) return []
    const name = t(d === 'id' ? (usePassport ? 'Passport' : 'ID card') : docOf(d)[0])
    return s.slots.filter((slot) => !sent.includes(slot.id)).map((slot) => ({ slot, title: s.slots.length > 1 ? `${name}: ${t(slot.label)}` : name }))
  })
  if (!missing.length) return null
  const ready = missing.filter((x) => photos[x.slot.id])
  return (
    <View className="gap-3 rounded-2xl bg-white p-3">
      <Text weight="bold">{t('{n} photos still missing', { n: missing.length })}</Text>
      {missing.map((x) => (
        <View key={x.slot.id} className="flex-row items-center gap-3">
          <Text className="flex-1">{x.title}</Text>
          <PhotoTile slot={x.slot} title={x.title} named={false} uri={photos[x.slot.id]} onPress={() => setAsking(x)} />
        </View>
      ))}
      {!sentId && !sent.includes('passport') && product.docs.includes('id') && (
        <Pressable accessibilityRole="button" onPress={() => setPassport(!passport)} className="min-h-11 justify-center self-start active:opacity-70">
          <Text key={String(passport)} weight="semibold" className="text-primary">
            {passport ? 'Use my ID card' : 'Use my passport'}
          </Text>
        </Pressable>
      )}
      <BigButton label={busy ? 'Sending…' : 'Send the photos'} disabled={busy || !ready.length} onPress={() => send(() => sendPhotos(request.id, ready.map((x) => x.slot.id)))} />
      {!!problem && <Problem text={problem} />}
      {asking && (
        <PhotoMenu
          key={asking.slot.id}
          slot={asking.slot}
          title={asking.title}
          count={t('Photo {a} of {b}', { a: missing.findIndex((x) => x.slot.id === asking.slot.id) + 1, b: missing.length })}
          has={!!photos[asking.slot.id]}
          onAdded={() => setAsking(null)}
          onClose={() => setAsking(null)}
        />
      )}
    </View>
  )
}

/** After the request is sent: it is finished, what the bank is doing, what comes next, and the report the bank sees. */
function Finished({ product, request, record, down, maker, slots }: { product: Product; request: Request; record: GrabRecord; down: number; maker: string; slots: string[] }) {
  const photos = slots.length
  const { t, date } = useT()
  const [report, setReport] = useState(false)
  const waiting = request.stage === 'bank_review'
  return (
    <View className="gap-4">
      <View className="items-center gap-2 rounded-3xl px-4 py-5" style={{ backgroundColor: '#F5F8F5' }}>
        <View className="items-center justify-center rounded-full bg-primary" style={{ width: 56, height: 56 }}>
          <Icon name="check" size={32} color="#fff" />
        </View>
        <Text weight="bold" className="text-center text-xl">
          {t('Request finished')}
        </Text>
        <Text className="text-center text-muted">{t('We sent your request to {p}.', { p: product.bank })}</Text>
        <View className="flex-row items-center gap-2 rounded-full px-3 py-1" style={{ backgroundColor: waiting ? '#FBF1DC' : '#DDEFE3' }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: waiting ? '#C98A1B' : GREEN }} />
          <Text weight="semibold" className="text-sm">
            {t(waiting ? 'Pending from {p}' : 'Answered by {p}', { p: product.bank })}
          </Text>
        </View>
      </View>

      <Section title={t('What next')}>
        <View>
          <Next state="done" title={t('You sent your request')} note={date(request.sentAt, { day: 'numeric', month: 'short' })} />
          <Next state={waiting ? 'now' : 'done'} title={t('{p} is checking it', { p: product.bank })} note={product.approvalDays ? t('It takes about {n} days. We will tell you in your Inbox.', { n: product.approvalDays }) : t('We will tell you in your Inbox.')} />
          <Next state="later" last title={t('Go to the bank')} note={t('Only after {p} says yes', { p: product.bank })} />
        </View>
      </Section>

      <Section title={t('Take to the bank after yes')}>
        <VisitBank product={product} down={down} maker={maker} />
      </Section>

      <Section title={t('Your request report')}>
        <View className="gap-1.5">
          <Fact name={t('Bank')} value={product.bank} />
          {!!request.loan && <Fact name={t('Loan')} value={usd(request.loan.amount)} />}
          <Fact name={t('Photos sent')} value={String(request.photos ?? photos)} />
        </View>
        <MissingPhotos request={request} product={product} />
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: report }} onPress={() => setReport(!report)} className="min-h-11 flex-row items-center gap-2 active:opacity-70">
          <Text weight="semibold" className="flex-1 text-primary">
            {t(report ? 'Hide earnings report' : 'See earnings report')}
          </Text>
          <Icon name={report ? 'up' : 'down'} size={20} color={GREEN} />
        </Pressable>
        {report && <EarningsReport record={record} />}
      </Section>
    </View>
  )
}
/** Two short steps, one open at a time: the photos, then what the bank sees. The visit comes after the bank says yes. */
export function LoanRequest() {
  const { id, model: modelId, term } = useLocalSearchParams<{ id: string; model: string; term: string }>()
  const { t } = useT()
  const { applyLoan } = useDriver()
  const { busy, problem, send } = useSend()
  const { products, models, requests, record, profile } = useCheckedView()
  const { photos, passport } = usePapers()
  const [ok, setOk] = useState(false)
  const [missed, setMissed] = useState(false)
  const [asking, setAsking] = useState<{ slot: Slot; title: string } | null>(null)
  // null: the step to do next. 0: all closed
  const [picked, setPicked] = useState<number | null>(null)
  const product = products.find((p) => p.id === id)
  const model = models.find((m) => m.id === modelId && product?.kinds.includes(m.kind))
  if (!product || !model) {
    return (
      <Screen title="Request loan" onBack={nav.back}>
        <Text>This loan is not available now.</Text>
      </Screen>
    )
  }
  const months = product.months.includes(Number(term)) ? Number(term) : (monthsFor(product, record)[0] ?? Math.min(...product.months))
  const k = packageOf(product, model, months, null, record)
  const mine = currentOf(requests)
  const busyElsewhere = inProgress(mine) && !(mine!.productId === product.id && mine!.modelId === model.id)
  const sent = inProgress(mine) && !busyElsewhere
  const papers = product.docs.flatMap((d) => {
    const s = slotsOf(d, passport)
    if (!s) return []
    const name = t(d === 'id' ? (passport ? 'Passport' : 'ID card') : docOf(d)[0])
    return [{ d, name, hint: s.hint, slots: s.slots.map((slot) => ({ slot, title: s.slots.length > 1 ? `${name}: ${t(slot.label)}` : name })) }]
  })
  const all = papers.flatMap((p) => p.slots)
  const missing = all.filter((x) => !photos[x.slot.id])
  const left = missing.length
  const next = left ? 2 : 3
  const open = picked ?? (sent ? 0 : next)
  const toggle = (n: number) => setPicked(open === n ? 0 : n)
  const added = () => {
    // Only when the driver replaces a photo is there nothing to go on to
    const fresh = asking && missing.some((x) => x.slot.id === asking.slot.id)
    const after = fresh ? missing.filter((x) => x.slot.id !== asking.slot.id) : []
    setAsking(after[0] ?? null)
    if (fresh && !after.length) setPicked(null)
  }
  const apply = () => {
    if (!ok) return setMissed(true)
    send(() => applyLoan(product.id, model.id, k.term, all.flatMap((x) => (photos[x.slot.id] ? [x.slot.id] : []))))
  }
  const submit = () => {
    // Photos first: open the step and ask for the next missing one
    if (left) {
      setPicked(2)
      return setAsking(missing[0])
    }
    apply()
  }

  return (
    <Screen
      title="Request loan"
      onBack={nav.back}
      right={MOCK && <DemoTag />}
      footer={
        sent || busyElsewhere ? (
          <Applied r={mine!} here={sent} />
        ) : (
          <>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ok }}
              onPress={() => {
                setOk(!ok)
                setMissed(false)
              }}
              className="min-h-11 flex-row items-center gap-3"
            >
              <View className="h-7 w-7 items-center justify-center rounded-lg border-2" style={{ backgroundColor: ok ? GREEN : '#fff', borderColor: ok ? GREEN : missed ? '#C0392B' : '#9CA3AF' }}>
                {ok && <Icon name="check" size={17} color="#fff" />}
              </View>
              <Text className="flex-1 text-sm">{t('Grab can show {bank} my earnings and these photos', { bank: product.bank })}</Text>
            </Pressable>
            {missed && <Problem text="Tick the box first." />}
            {!!problem && <Problem text={problem} />}
            {left > 0 && <Text className="text-center text-sm text-muted">{t('Add {n} photos first', { n: left })}</Text>}
            <BigButton label={busy ? 'Sending…' : t('Send request to {b}', { b: product.bank })} disabled={busy || k.fails.length > 0} onPress={submit} />
            {/* This is a demo: nobody has to photograph a real ID to try it */}
            {left > 0 && <BigButton outline label="Send without photos" disabled={busy || k.fails.length > 0} onPress={apply} />}
          </>
        )
      }
    >
      <View className="flex-row items-center gap-3">
        <Logo id={product.bankId} name={product.bank} size={48} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {product.bank}
          </Text>
          <Text className="text-sm text-muted">{`${model.name} · ${t('Loan')} ${usd(k.loan)} · ${t('{n} months', { n: k.term })}`}</Text>
        </View>
      </View>

      {sent ? (
        <Finished product={product} request={mine!} record={record} down={k.down} maker={model.maker} slots={all.map((x) => x.slot.id)} />
      ) : (
      <View>
        <Step n={1} title={t('Your details')} note={t('From your Grab account')} done open={open === 1} onToggle={() => toggle(1)}>
          <View className="gap-1.5">
            <Fact name={t('Name')} value={profile.name} />
            <Fact name={t('Phone')} value={profile.phone} />
            <Fact name={t('Area')} value={profile.area} />
            {!!profile.grabDriverId && <Fact name={t('Grab driver ID')} value={profile.grabDriverId} />}
          </View>
          <Text className="text-sm text-muted">{t('We filled this in for you. Your ID number is read from your ID card photo.')}</Text>
          <Pressable accessibilityRole="link" onPress={() => go.push('support')} className="min-h-11 justify-center self-start active:opacity-70">
            <Text weight="semibold" className="text-primary">
              {t('Something wrong? Tell Grab')}
            </Text>
          </Pressable>
        </Step>

        <Step n={2} title={t('Your photos')} note={left ? t('{a} of {b} added', { a: all.length - left, b: all.length }) : t('All {n} added', { n: all.length })} done={!left} open={open === 2} onToggle={() => toggle(2)}>
          {papers.map(({ d, name, hint, slots }) => (
            <View key={d} className="flex-row items-center gap-3 border-t border-line pt-3">
              <View className="flex-1">
                <Text weight="semibold">{name}</Text>
                {!!hint && <Text className="text-sm text-muted">{t(hint)}</Text>}
                {d === 'id' && !sent && !busyElsewhere && (
                  <Pressable accessibilityRole="button" onPress={() => setPassport(!passport)} hitSlop={8} className="self-start justify-center active:opacity-70" style={{ minHeight: 32 }}>
                    <Text key={String(passport)} weight="semibold" className="text-sm text-primary">
                      {passport ? 'Use my ID card' : 'Use my passport'}
                    </Text>
                  </Pressable>
                )}
              </View>
              {slots.map((x) => (
                <PhotoTile key={x.slot.id} slot={x.slot} title={x.title} named={slots.length > 1} uri={photos[x.slot.id]} onPress={() => !sent && !busyElsewhere && setAsking(x)} />
              ))}
            </View>
          ))}
          {MOCK && <Text className="text-sm text-muted">Demo: your photos stay on this phone. No bank gets them.</Text>}
        </Step>

        <Step n={3} last title={t('Your earnings report')} note={sent ? t('Sent to {b}', { b: product.bank }) : t('See what {p} will see', { p: product.bank })} done={sent} open={open === 3} onToggle={() => toggle(3)}>
          <EarningsReport record={record} />
          <Text className="text-sm text-muted">{t('Grab made this from your trips. {p} sees only this and your photos.', { p: product.bank })}</Text>
          <Pressable accessibilityRole="link" onPress={() => go.push('support')} className="min-h-11 justify-center self-start active:opacity-70">
            <Text weight="semibold" className="text-primary">
              Is a number wrong? Tell Grab
            </Text>
          </Pressable>
        </Step>

      </View>
      )}
      {asking && (
        <PhotoMenu
          key={asking.slot.id}
          slot={asking.slot}
          title={asking.title}
          count={t('Photo {a} of {b}', { a: all.findIndex((x) => x.slot.id === asking.slot.id) + 1, b: all.length })}
          has={!!photos[asking.slot.id]}
          onAdded={added}
          onClose={() => setAsking(null)}
        />
      )}
    </Screen>
  )
}
