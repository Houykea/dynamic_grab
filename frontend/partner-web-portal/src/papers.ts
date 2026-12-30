/**
 * The papers of a loan, with the same names as the driver app (LoanDoc in driver-mobile-app/src/data/loans.ts).
 * `id` is what the API keeps in documents_needed. The server turns it into the app's own name.
 */
export type Paper = { id: string; label: string; /** The driver adds a photo in the app */ photo: boolean; /** The driver brings the original to the bank */ original: boolean }

export const PAPERS: Paper[] = [
  { id: 'national_id', label: 'National ID card or passport', photo: true, original: true },
  { id: 'family_book', label: 'Family book or residence book', photo: true, original: true },
  { id: 'driver_licence', label: 'Driving licence', photo: true, original: true },
  { id: 'selfie', label: 'A photo of their face', photo: true, original: false },
  { id: 'income', label: 'Pay slip, bank statement or work contract', photo: true, original: true },
  { id: 'bank_statement', label: 'Bank statement, last 6 months', photo: true, original: true },
  { id: 'guarantor', label: 'ID card and signed letter from someone who backs them', photo: true, original: true },
  { id: 'insurance', label: 'Vehicle insurance', photo: false, original: true },
  { id: 'collateral', label: 'Land or house title', photo: false, original: true },
]
/** What most banks ask for: a new loan offer starts with these. */
export const USUAL = ['national_id', 'family_book', 'driver_licence', 'selfie']

/** Names banks typed before the form had boxes to tick. The driver app does not know them. */
const SAME: Record<string, string> = { id: 'national_id', id_card: 'national_id', national_id_card: 'national_id', passport: 'national_id', residence_book: 'family_book', driving_licence: 'driver_licence', driving_license: 'driver_licence', driver_license: 'driver_licence' }
export const paperId = (x: string) => {
  const id = x.trim().toLowerCase().replaceAll(' ', '_')
  return SAME[id] ?? id
}
/** A paper the list does not have is shown as the bank wrote it. */
export const paperOf = (x: string): Paper => {
  const id = paperId(x)
  const text = id.replaceAll('_', ' ')
  return PAPERS.find((p) => p.id === id) ?? { id, label: text.charAt(0).toUpperCase() + text.slice(1), photo: false, original: true }
}
export const papersOf = (list: string[]) => [...new Set(list.map(paperId))].map(paperOf)
