import { createContext, Fragment, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { KM } from './dict'

export type Lang = 'km' | 'en'
const STORE = 'lang'

type Vars = Record<string, ReactNode>
type Ctx = {
  lang: Lang
  setLang: (l: Lang) => void
  /** English text in, current-language text out. Missing translations fall back to English. */
  t: (en: string, vars?: Record<string, string | number>) => string
  /** Like t, but {name} slots may hold JSX (e.g. <b>…</b>). */
  tj: (en: string, vars: Vars) => ReactNode
}
const LangCtx = createContext<Ctx | null>(null)

const pick = (lang: Lang, en: string) => (lang === 'km' ? KM[en] ?? en : en)

// Khmer is the default; the choice is remembered between visits
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem(STORE) === 'en' ? 'en' : 'km'))
  useEffect(() => {
    localStorage.setItem(STORE, lang)
    document.documentElement.lang = lang
  }, [lang])
  const t: Ctx['t'] = (en, vars) => {
    let s = pick(lang, en)
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]))
    return s
  }
  const tj: Ctx['tj'] = (en, vars) =>
    pick(lang, en)
      .split(/(\{\w+\})/)
      .map((part, i) => {
        const m = /^\{(\w+)\}$/.exec(part)
        return <Fragment key={i}>{m && m[1] in vars ? vars[m[1]] : part}</Fragment>
      })
  return <LangCtx.Provider value={{ lang, setLang, t, tj }}>{children}</LangCtx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useT() {
  const c = useContext(LangCtx)
  if (!c) throw new Error('useT must be used inside LangProvider')
  return c
}

/** Small pill in the status bar. */
export function LangToggle() {
  const { lang, setLang } = useT()
  return (
    <button className="d-lang" aria-label="Switch language / ប្តូរភាសា" onClick={() => setLang(lang === 'km' ? 'en' : 'km')}>
      {lang === 'km' ? 'EN' : 'ខ្មែរ'}
    </button>
  )
}

/** Large two-option switch, for the Account page. */
export function LangSwitch() {
  const { lang, setLang } = useT()
  return (
    <div className="d-langsw" role="radiogroup" aria-label="Language / ភាសា">
      <span className="d-langsw-l">🌐 ភាសា / Language</span>
      <span className="d-langsw-opts">
        {(['km', 'en'] as const).map((l) => (
          <button key={l} role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
            {l === 'km' ? 'ខ្មែរ' : 'English'}
          </button>
        ))}
      </span>
    </div>
  )
}

/** Translates its text child: <T>Go online</T>. Non-text children pass through. */
export function T({ children }: { children?: ReactNode }) {
  const { t } = useT()
  return <>{typeof children === 'string' ? t(children) : children}</>
}

/** Banner picture: in Khmer, /banners/x.png → /banners/km/x.png, falling back to English if missing. */
export function BannerImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const { lang, t } = useT()
  const km = src.replace('/banners/', '/banners/km/')
  return (
    <img
      key={lang}
      className={className}
      src={lang === 'km' ? km : src}
      alt={t(alt)}
      draggable={false}
      onError={(e) => e.currentTarget.src !== new URL(src, location.href).href && (e.currentTarget.src = src)}
    />
  )
}
