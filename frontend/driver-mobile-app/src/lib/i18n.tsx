import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEMO_KM } from '@/demo/dict'
import { REGISTER_KM } from './dict.register'
import { KM } from './dict'

export type Lang = 'km' | 'en'

type Vars = Record<string, string | number>
type Ctx = {
  lang: Lang
  setLang: (l: Lang) => void
  t: (en: string, vars?: Vars) => string
  date: (iso: string, how?: Intl.DateTimeFormatOptions) => string
}

const MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ']

export const translate = (lang: Lang, en: string, vars: Vars = {}) =>
  Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), lang === 'km' ? (KM[en] ?? REGISTER_KM[en] ?? DEMO_KM[en] ?? en) : en)

const LangContext = createContext<Ctx | null>(null)
const STORE = 'lang'

// Khmer is the default; the choice is remembered on the phone
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('km')

  useEffect(() => {
    AsyncStorage.getItem(STORE).then((v) => v === 'en' && setLangState('en'))
  }, [])

  const setLang = (l: Lang) => {
    setLangState(l)
    AsyncStorage.setItem(STORE, l)
  }

  const t = (en: string, vars?: Vars) => translate(lang, en, vars)

  const date = (iso: string, how: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    new Intl.DateTimeFormat('en-GB', how)
      .formatToParts(new Date(iso))
      // Many browsers have no Khmer dates, so the month names are ours
      .map((p) => (p.type === 'month' && lang === 'km' ? MONTHS[new Date(iso).getMonth()] : p.value))
      .join('')

  return <LangContext.Provider value={{ lang, setLang, t, date }}>{children}</LangContext.Provider>
}

export function useT() {
  const c = useContext(LangContext)
  if (!c) throw new Error('useT must be used inside LangProvider')
  return c
}
