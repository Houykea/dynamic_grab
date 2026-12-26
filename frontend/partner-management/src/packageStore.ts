/** Grab staff's own packages, kept in this browser until the server has a place for them. */
import type { EvModel, LoanProduct } from '../../partner-web-portal/src/api'
import type { FileInfo } from '../../partner-web-portal/src/sections/files'
import { evForm, loanForm, readEv, readLoan } from '../../partner-web-portal/src/sections/offerForm'

/** The pictures are small JPGs kept as data addresses. The files themselves are in fileStore.ts. */
export type Pkg = { id: string; photo?: string; poster?: string; files?: FileInfo[]; rolledOut?: boolean } & ({ kind: 'loan'; loan: LoanProduct } | { kind: 'ev'; ev: EvModel })

/** How packages were kept before they had the partners' fields. */
type OldPkg = { id: string; kind: 'rent' | 'loan'; model: string; makerId: string; bankId?: string; rentPerDay?: number; deposit?: number; price?: number; rate?: number; term?: number; downPct?: number; rolledOut?: boolean }

const KEY = 'gp-packages'

function upgrade(p: Pkg | OldPkg): Pkg[] {
  if ('loan' in p || 'ev' in p) return [p]
  const old = p as OldPkg
  const base = { id: old.id, rolledOut: old.rolledOut }
  const text = (n?: number) => String(n ?? 0)
  const updated_at = new Date().toISOString()
  if (old.kind === 'loan') {
    const { body } = readLoan({ ...loanForm(), name: old.model, min: text(old.rate), max: text(old.rate), terms: text(old.term), amount: text(old.price), down: text(old.downPct) })
    return body ? [{ ...base, kind: 'loan', loan: { ...body, id: old.id, bank_id: old.bankId ?? '', bank_name: '', updated_at } }] : []
  }
  const { body } = readEv({ ...evForm(), name: old.model, price: text(old.price), rent: text(old.rentPerDay), deposit: text(old.deposit) })
  return body ? [{ ...base, kind: 'ev', ev: { ...body, id: old.id, maker_id: old.makerId, maker_name: '', updated_at } }] : []
}

export function loadPackages(): Pkg[] {
  try {
    return ((JSON.parse(localStorage.getItem(KEY) ?? '') as (Pkg | OldPkg)[]) ?? []).flatMap(upgrade)
  } catch {
    return []
  }
}
/** False when the browser has no room left. */
export function storePackages(list: Pkg[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
