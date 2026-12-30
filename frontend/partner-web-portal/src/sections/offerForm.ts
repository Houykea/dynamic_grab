/** Loan offers and EV models as form text, and back to what the API takes. Partners and Grab staff fill in the same fields. */
import type { EvModel, LoanProduct, VehicleType } from '../api'
import { PAPERS, USUAL, paperId } from '../papers'

export type LoanBody = Omit<LoanProduct, 'id' | 'bank_id' | 'bank_name' | 'updated_at'>
export type EvBody = Omit<EvModel, 'id' | 'maker_id' | 'maker_name' | 'updated_at'>
/** Either what to save, or what to fix first. */
type Read<T> = { body: T; error?: undefined } | { body?: undefined; error: string }

const bad = (ns: (number | null)[]) => ns.some((n) => n !== null && Number.isNaN(n))
const split = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
const listed = (id: string) => PAPERS.some((p) => p.id === id)
const orNull = (s: string) => (s.trim() ? Number(s) : null)

/** The times to pay back most banks offer. Another number goes in the box for other months. */
export const MONTHS = [12, 18, 24, 36, 48, 60]

export const loanForm = (p?: LoanBody | null) => ({
  name: p?.name ?? '',
  min: String(p?.rate_min_pct ?? ''),
  max: String(p?.rate_max_pct ?? ''),
  /** What the driver can choose from: the ticked ones, and others as text */
  months_on: p?.term_months.filter((n) => MONTHS.includes(n)) ?? [],
  terms: p?.term_months.filter((n) => !MONTHS.includes(n)).join(', ') ?? '',
  amount: String(p?.max_amount_usd ?? ''),
  months: String(p?.min_months_on_grab ?? 0),
  earn: String(p?.min_monthly_earnings_usd ?? 0),
  papers: p ? [...new Set(p.documents_needed.map(paperId))].filter(listed) : USUAL,
  /** Papers that are not in the list, as text */
  docs: p?.documents_needed.filter((x) => !listed(paperId(x))).map((x) => x.replaceAll('_', ' ')).join(', ') ?? '',
  down: String(p?.down_payment_pct ?? 10),
  share: String(p?.max_share_pct ?? 35),
  rating: String(p?.min_rating ?? 4.5),
  answer: p ? String(p.answer_days ?? '') : '2',
  minAmount: String(p?.min_amount_usd ?? ''),
  fee: String(p?.fee_pct ?? ''),
  feeMin: String(p?.fee_min_usd ?? ''),
  from: p?.rate_from ?? false,
  /** Longer or shorter terms by earnings: up to three lines */
  tenors: [0, 1, 2].map((i) => ({ from: String(p?.tenor_rules?.[i]?.from ?? ''), months: p?.tenor_rules?.[i]?.months.join(', ') ?? '' })),
  notes: p?.notes?.join('\n') ?? '',
  source: p?.source_url ?? '',
  types: p?.vehicle_types ?? (['tuktuk'] as VehicleType[]),
  active: p?.is_active ?? true,
})
export type LoanForm = ReturnType<typeof loanForm>
export function readLoan(f: LoanForm): Read<LoanBody> {
  if (![f.name, f.min, f.max, f.amount].every((x) => x.trim())) return { error: 'Fill in the name, interest and biggest loan.' }
  const term_months = [...new Set([...f.months_on, ...split(f.terms).map(Number)])].sort((a, b) => a - b)
  if (!term_months.length) return { error: 'Choose at least one number of months.' }
  if (term_months.some((n) => !Number.isInteger(n) || n < 1 || n > 120)) return { error: 'Months are whole numbers from 1 to 120.' }
  const tenor_rules = f.tenors.filter((r) => r.months.trim()).map((r) => ({ from: Number(r.from || 0), months: split(r.months).map(Number) }))
  if (tenor_rules.some((r) => Number.isNaN(r.from) || r.months.some((n) => !term_months.includes(n)))) return { error: 'By earnings, use only the months you allow above.' }
  const notes = f.notes.split('\n').map((x) => x.trim()).filter(Boolean)
  if (notes.length > 10 || notes.some((x) => x.length > 200)) return { error: 'Up to 10 notes, each at most 200 letters.' }
  if (f.source.trim() && !/^https?:\/\/\S+$/.test(f.source.trim())) return { error: 'The web page must start with https://' }
  const body = {
    name: f.name.trim(),
    rate_min_pct: Number(f.min),
    rate_max_pct: Number(f.max),
    term_months,
    max_amount_usd: Number(f.amount),
    min_months_on_grab: Number(f.months),
    min_monthly_earnings_usd: Number(f.earn),
    documents_needed: [...new Set([...PAPERS.map((x) => x.id).filter((id) => f.papers.includes(id)), ...split(f.docs).map(paperId)])],
    down_payment_pct: Number(f.down),
    max_share_pct: Number(f.share),
    min_rating: Number(f.rating),
    answer_days: orNull(f.answer),
    min_amount_usd: orNull(f.minAmount),
    fee_pct: orNull(f.fee),
    fee_min_usd: orNull(f.feeMin),
    rate_from: f.from,
    tenor_rules,
    notes,
    source_url: f.source.trim() || null,
    vehicle_types: f.types,
    is_active: f.active,
  }
  if (bad([body.rate_min_pct, body.rate_max_pct, body.max_amount_usd, body.answer_days, body.min_amount_usd, body.fee_pct, body.fee_min_usd])) return { error: 'Use numbers only.' }
  if (!f.types.length) return { error: 'Choose at least one vehicle type.' }
  return { body }
}

export const evForm = (m?: EvBody | null) => ({
  name: m?.model_name ?? '',
  type: m?.vehicle_type ?? ('tuktuk' as VehicleType),
  price: String(m?.price_usd ?? ''),
  warranty: String(m?.battery_warranty_months ?? ''),
  rent: String(m?.rent_per_day_usd ?? ''),
  rtb: String(m?.rtb_per_day_usd ?? ''),
  rtbMonths: String(m?.rtb_months ?? ''),
  trial: String(m?.trial_days ?? 0),
  deposit: String(m?.deposit_usd ?? 0),
  range: String(m?.range_km ?? ''),
  battery: String(m?.battery_kwh ?? ''),
  stock: String(m?.stock ?? 0),
  active: m?.is_active ?? true,
})
export type EvForm = ReturnType<typeof evForm>
/** The two ways a driver gets an EV: buying it with a bank loan, or renting it from the maker. */
export type EvPart = 'sale' | 'rent'
export const isForRent = (m: Pick<EvBody, 'rent_per_day_usd' | 'rtb_per_day_usd'>) => m.rent_per_day_usd != null || m.rtb_per_day_usd != null

export function readEv(f: EvForm): Read<EvBody> {
  if (!f.name.trim() || !f.price.trim()) return { error: 'Fill in the model name and price.' }
  const body = {
    model_name: f.name.trim(),
    vehicle_type: f.type,
    price_usd: Number(f.price),
    battery_warranty_months: orNull(f.warranty),
    rent_per_day_usd: orNull(f.rent),
    rtb_per_day_usd: orNull(f.rtb),
    rtb_months: orNull(f.rtbMonths),
    trial_days: Number(f.trial),
    deposit_usd: Number(f.deposit),
    range_km: orNull(f.range),
    battery_kwh: orNull(f.battery),
    stock: Number(f.stock),
    is_active: f.active,
  }
  if (bad([body.price_usd, body.stock, body.battery_warranty_months, body.rent_per_day_usd])) return { error: 'Use numbers only.' }
  if ((body.rtb_per_day_usd === null) !== (body.rtb_months === null)) return { error: 'Rent to buy needs both a daily price and a number of months.' }
  return { body }
}
