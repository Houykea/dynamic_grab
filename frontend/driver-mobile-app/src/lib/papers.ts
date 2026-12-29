// The photos the driver adds for a loan request. They stay in memory on this phone only: nothing uploads them yet.
import { useSyncExternalStore } from 'react'

/** One photo of one paper. */
export type Slot = { id: string; label: string }
type State = { photos: Record<string, string>; passport: boolean }

const EMPTY: State = { photos: {}, passport: false }
let state = EMPTY
const listeners = new Set<() => void>()
const set = (next: State) => {
  state = next
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const usePapers = () => useSyncExternalStore(subscribe, () => state, () => state)

export const setPhoto = (slot: string, uri: string | null) => {
  const photos = { ...state.photos }
  if (uri) photos[slot] = uri
  else delete photos[slot]
  set({ ...state, photos })
}
export const setPassport = (passport: boolean) => set({ ...state, passport })
export const clearPapers = () => set(EMPTY)
/** The pictures that can be sent: a tester's drawn sample is not a photo. */
export const photosToSend = (slots: string[]) => slots.flatMap((slot) => (state.photos[slot] && !state.photos[slot].startsWith('data:image/svg') ? [{ slot, uri: state.photos[slot] }] : []))

const FRONT_BACK = (doc: string): Slot[] => [{ id: `${doc}-front`, label: 'Front' }, { id: `${doc}-back`, label: 'Back side' }]
/** The photos for one paper, and what makes them good. A paper that is not here is only shown at the bank. */
export function slotsOf(doc: string, passport: boolean): { slots: Slot[]; hint?: string } | null {
  if (doc === 'id') return passport ? { slots: [{ id: 'passport', label: 'Photo page' }], hint: 'The page with your photo.' } : { slots: FRONT_BACK('id'), hint: 'It must not be expired.' }
  if (doc === 'licence') return { slots: FRONT_BACK('licence'), hint: 'It must be yours and not expired.' }
  if (doc === 'family') return { slots: [{ id: 'family', label: 'Your page' }], hint: 'The page with your name and address.' }
  if (doc === 'selfie') return { slots: [{ id: 'selfie', label: 'Your face' }], hint: 'No hat, mask or sunglasses.' }
  if (doc === 'income') return { slots: [{ id: 'income', label: 'Proof of income' }] }
  if (doc === 'statement') return { slots: [{ id: 'statement', label: 'Statement' }] }
  if (doc === 'guarantor') return { slots: [{ id: 'guarantor', label: 'ID and letter' }] }
  return null
}

/** For testers: a made-up picture in every place, so nobody has to use a real ID. */
export function addSamplePhotos() {
  // Not encoded: react-native-web does that itself
  const picture = (word: string) => `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#CFE6D8"/><rect x="24" y="44" width="80" height="104" rx="8" fill="#8DBFA3"/><rect x="124" y="54" width="150" height="14" rx="7" fill="#8DBFA3"/><rect x="124" y="84" width="110" height="14" rx="7" fill="#8DBFA3"/><text x="124" y="140" font-family="sans-serif" font-size="26" font-weight="bold" fill="#0B5A34">${word}</text></svg>`
  const all = ['id-front', 'id-back', 'passport', 'licence-front', 'licence-back', 'family', 'selfie', 'income', 'statement', 'guarantor']
  set({ ...state, photos: Object.fromEntries(all.map((id) => [id, picture('SAMPLE')])) })
}
