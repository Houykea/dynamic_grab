import { describe, expect, it } from 'vitest'
import type { GrabRecord } from '@/lib/api'
import { KM } from '../../lib/dict'
import { BANK_LOANS, TENORS } from '../bank-loans'
import { monthsFor, packageOf, rankPackages, rateText, type Model } from '../loans'

const earns = (n: number): GrabRecord => ({ grabMonths: 14, tripsPerMonth: 300, rating: 4.8, avgMonthly: n, avgDaily: n / 30, monthly: [], checkedAt: '2026-12-01T00:00:00Z' })
const tuktuk: Model = { id: 't', makerId: 'm', maker: 'M', kind: 'tuk-tuk', name: 'E-tuk-tuk', range: 120, battery: 7, warranty: 36, price: 3200 }
const car: Model = { ...tuktuk, id: 'c', kind: 'car', name: 'EV car', price: 18000 }
const loan = (id: string) => BANK_LOANS.find((p) => p.id === id)!

describe('bank loans', () => {
  it('has ten banks, for a tuk-tuk and for a car', () => {
    for (const m of [tuktuk, car]) expect(new Set(BANK_LOANS.filter((p) => p.kinds.includes(m.kind)).map((p) => p.bank)).size).toBe(10)
  })
  it('puts the bank that names tuk-tuks first, and calls no car terms the cheapest', () => {
    const { fit } = rankPackages(BANK_LOANS, tuktuk, null, earns(600))
    expect(fit[0].product.id).toBe('loan-sathapana')
    for (const k of fit) expect(k.why.join()).not.toMatch(/Cheapest/)
  })
  it('counts the fee: 1% of the loan, never less than the minimum', () => {
    expect(packageOf(loan('loan-canadia'), tuktuk, 24, null, earns(600)).fee).toBe(250)
    expect(packageOf(loan('loan-aba-car'), car, 60, null, earns(600)).fee).toBe(180)
  })
  it('keeps the limits banks publish', () => {
    expect(packageOf(loan('loan-wing'), tuktuk, 24, null, earns(600)).fails[0][0]).toMatch(/only lends/)
    expect(packageOf(loan('loan-wing-car'), car, 96, null, earns(600)).fails).toEqual([])
    expect(packageOf(loan('loan-jtrust'), tuktuk, 24, null, earns(999)).fails[0][0]).toMatch(/need to earn/)
    expect(packageOf(loan('loan-jtrust'), tuktuk, 24, null, earns(1000)).fails).toEqual([])
  })
  it('marks interest that is an estimate or only a start', () => {
    expect(['aba', 'wing', 'canadia'].map((b) => rateText(loan(`loan-${b}`)))).toEqual(['~8.99%', '12%+', '7.75–8.25%'])
  })
  it('has Khmer for everything the banks say', () => {
    for (const p of BANK_LOANS) for (const [text] of p.info!.notes) expect(KM[text], text).toBeTruthy()
  })
})

describe('loan length by earnings', () => {
  const acleda = loan('loan-acleda')
  it.each([
    [1000, [12, 24, 36, 48, 60]],
    [580, [12, 24, 36, 48, 60]],
    [579, [24, 36, 48, 60]],
    [480, [24, 36, 48, 60]],
    [479, [36, 48, 60]],
    [0, [36, 48, 60]],
  ])('$%i a month', (n, months) => expect(monthsFor(acleda, earns(n))).toEqual(months))
  it('refuses a short loan on low earnings, never a long one', () => {
    expect(packageOf(acleda, tuktuk, 12, null, earns(530)).fails[0][0]).toMatch(/you can choose/)
    for (const n of [400, 530, 600, 1000]) for (const m of [36, 48, 60]) expect(packageOf(acleda, tuktuk, m, null, earns(n)).fails).toEqual([])
    expect(packageOf(acleda, tuktuk, 12, null, earns(400)).fails[0][0]).toMatch(/you can choose/)
    expect(packageOf(acleda, tuktuk, 24, null, earns(600)).fails).toEqual([])
  })
  it('only suggests lengths that match', () => {
    for (const n of [400, 530, 600, 1000]) for (const k of rankPackages(BANK_LOANS, tuktuk, null, earns(n)).fit) expect(monthsFor(k.product, earns(n))).toContain(k.term)
  })
  it('leaves something to choose for everyone, and no length unused', () => {
    for (const p of BANK_LOANS.filter((x) => x.rules.tenors)) {
      for (const r of TENORS) expect(monthsFor(p, earns(r.from)).length).toBeGreaterThan(0)
      for (const m of p.months) expect(TENORS.some((r) => r.months.includes(m))).toBe(true)
    }
  })
  it('has no such rule for cars', () => expect(monthsFor(loan('loan-aba-car'), earns(400))).toHaveLength(8))
})
