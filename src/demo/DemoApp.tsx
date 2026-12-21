import { useCallback, useEffect, useRef, useState } from 'react'
import './demo.css'

/**
 * Interactive demo of the driver lifecycle: plays the REAL driver app (in a phone iframe) and taps
 * through it, with one or two keywords per step. Chapters are clickable; ?record=1 hides controls
 * and sets window.__demoDone when finished (used by scripts/record-demo.mjs).
 */
const CHAPTERS = [
  { id: 'acq', label: 'Acquisition', tag: 'Attract petrol drivers' },
  { id: 'onb', label: 'Onboarding', tag: 'Lead → qualify → register' },
  { id: 'ev', label: 'EV adoption', tag: 'Charging map that fits your EV' },
  { id: 'ret', label: 'Retention', tag: 'Rewards · referrals' },
] as const

const PHONE_W = 414
const PHONE_H = 868
const RECORD = new URLSearchParams(location.search).has('record')

type Ctx = {
  fast: boolean
  sleep: (ms: number) => Promise<void>
  load: (hash?: string) => Promise<void>
  el: (sel: string, text?: string, timeout?: number) => Promise<HTMLElement>
  tap: (sel: string, text?: string) => Promise<void>
  show: (sel: string, text?: string, label?: string) => Promise<void>
  type: (sel: string, value: string) => Promise<void>
  choose: (sel: string, value: string) => Promise<void>
}
type Step = { ch: number; cap?: string; run: (c: Ctx) => Promise<void> }

const STEPS: Step[] = [
  // ---- 1. Acquisition ----
  { ch: 0, cap: 'Petrol driver', run: async (c) => { await c.load(); await c.sleep(1800) } },
  { ch: 0, cap: 'Same trip · +1,900៛', run: async (c) => { await c.show('.d-hi', undefined, '+1,900៛ every trip'); await c.sleep(2600) } },
  { ch: 0, cap: 'EV offers', run: async (c) => { await c.tap('.d-cslide[aria-hidden="false"] .d-banner'); await c.sleep(1800) } },
  { ch: 0, cap: '1-tap interest', run: async (c) => { await c.tap('.d-body > .d-btn'); await c.sleep(1800); await c.tap('[aria-label="Back"]') } },

  // ---- 2. Onboarding ----
  { ch: 1, cap: 'Try out EV', run: async (c) => { await c.tap('.d-trybtn'); await c.sleep(800) } },
  { ch: 1, cap: 'Lead recorded', run: async (c) => { await c.show('.d-lead', undefined, 'Lead saved for Grab'); await c.sleep(2000) } },
  { ch: 1, cap: 'Own an EV?', run: async (c) => { await c.show('.d-tryh'); await c.sleep(1400); await c.tap('.d-choice', 'No, not yet') } },
  { ch: 1, cap: 'Pre-qualified · Grab data', run: async (c) => { await c.show('.d-qual', undefined, 'No bank file needed'); await c.sleep(2400) } },
  { ch: 1, cap: 'Rent · Own · Smart Loan', run: async (c) => { await c.show('.d-ways', undefined, '3 ways to start'); await c.sleep(2400); await c.tap('[aria-label="Back"]') } },
  { ch: 1, cap: 'Already own one', run: async (c) => { await c.tap('.d-choice', 'Yes, I have one'); await c.sleep(1000) } },
  {
    ch: 1,
    cap: 'Register EV',
    run: async (c) => {
      await c.tap('.d-seg button', 'EV motorbike')
      await c.choose('select.d-input', 'Honda EM1 e:')
      await c.type('input.d-input', '2AB-1042')
      await c.tap('.d-upload')
      await c.sleep(600)
      await c.tap('.d-btn', 'Submit my EV')
    },
  },
  { ch: 1, cap: 'In review → approved', run: async (c) => { await c.show('.d-done', undefined, 'Verified by Grab'); await c.sleep(2000); await c.tap('.d-demo', 'approve') } },

  // ---- 3. EV adoption: charging map ----
  { ch: 2, cap: 'Welcome, EV driver', run: async (c) => { await c.show('.d-evw-list'); await c.sleep(1800); await c.tap('.d-btn', 'Start now') } },
  { ch: 2, cap: 'Map fits your EV', run: async (c) => { await c.el('.leaflet-marker-icon.d-st'); await c.sleep(2400) } },
  { ch: 2, cap: 'Swap · Socket · Plug', run: async (c) => { await c.show('.d-sheet .d-group', undefined, 'Only places that fit'); await c.sleep(2600) } },
  { ch: 2, cap: 'Honda swap · Grab price', run: async (c) => { await c.tap('.leaflet-marker-icon[title^="Honda pack swap · Aeon"]'); await c.sleep(2400) } },
  { ch: 2, cap: 'Go', run: async (c) => { await c.tap('.d-stpanel .d-job-actions .d-btn:not(.ghost)'); await c.el('.d-stpanel .d-btn', 'Scan and pay', 15000) } },
  { ch: 2, cap: 'Scan & pay in Grab', run: async (c) => { await c.show('.d-receipt', undefined, 'Grab price · no extra app'); await c.sleep(2200); await c.tap('.d-stpanel .d-btn', 'Scan and pay') } },
  { ch: 2, cap: 'Discount applied', run: async (c) => { await c.show('.d-stpanel', undefined, 'Saved instantly'); await c.sleep(2200); await c.tap('.d-stpanel .d-btn', 'Done') } },
  {
    ch: 2,
    cap: 'Drivers add spots',
    run: async (c) => {
      await c.tap('.d-report')
      await c.sleep(1400)
      await c.tap('.d-bsheet .d-btn', 'Send to Grab')
      await c.sleep(1400)
      await c.tap('.d-bsheet .d-btn', 'Done')
    },
  },

  // ---- 4. Retention ----
  { ch: 3, cap: 'Invite friends', run: async (c) => { await c.tap('.d-sheet .d-banner'); await c.show('.d-code', undefined, 'Drivers recruit drivers'); await c.sleep(2400); await c.tap('[aria-label="Back"]') } },
  { ch: 3, cap: 'Daily reward', run: async (c) => { await c.tap('.d-sheet .d-daily'); await c.sleep(2000) } },
  { ch: 3, cap: 'EV-only bonus', run: async (c) => { await c.show('.d-body', undefined, 'EV-only rewards'); await c.sleep(2400) } },
]

const firstOf = (ch: number) => STEPS.findIndex((s) => s.ch === ch)

class Stopped extends Error {}

export default function DemoApp() {
  const frame = useRef<HTMLIFrameElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  // Scale the phone to the stage height
  useEffect(() => {
    const el = holder.current
    if (!el) return
    const ro = new ResizeObserver(() => setZoom(Math.min(1, (el.clientHeight - 8) / PHONE_H)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const [step, setStep] = useState(-1)
  const [cap, setCap] = useState('')
  const [tapAt, setTapAt] = useState<{ x: number; y: number; k: number } | null>(null)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number; k: number; label?: string } | null>(null)
  const [card, setCard] = useState<{ kicker: string; title: string; sub: string; k: number; ms: number } | null>(null)
  const [paused, setPaused] = useState(false)
  const [done, setDone] = useState(false)
  const run = useRef(0) // run token: a newer run stops the older one
  const pausedRef = useRef(false)
  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  const start = useCallback((fromCh: number) => {
    const token = ++run.current
    const skipTo = firstOf(fromCh)
    setDone(false)
    setCap('')
    setTapAt(null)
    setBox(null)
    setCard(null)
    ;(window as unknown as { __demoDone?: boolean }).__demoDone = false

    const alive = () => {
      if (token !== run.current) throw new Stopped()
    }
    const sleepRaw = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
    const win = () => frame.current!.contentWindow as Window & typeof globalThis
    const doc = () => frame.current!.contentDocument!

    // iframe px → page px (the phone is scaled to fit the screen)
    const toPage = (r: DOMRect) => {
      const f = frame.current!.getBoundingClientRect()
      const s = f.width / PHONE_W
      return { x: f.left + r.left * s, y: f.top + r.top * s, w: r.width * s, h: r.height * s }
    }

    const make = (fast: boolean): Ctx => {
      const sleep = async (ms: number) => {
        let left = fast ? Math.min(ms, 120) : ms
        while (left > 0) {
          alive()
          await sleepRaw(Math.min(left, 100))
          if (!pausedRef.current) left -= 100
        }
        alive()
      }
      const find = (sel: string, text?: string) =>
        [...doc().querySelectorAll<HTMLElement>(sel)].find((e) => !text || e.textContent?.includes(text)) ?? null
      const el = async (sel: string, text?: string, timeout = 8000) => {
        const t0 = Date.now()
        for (;;) {
          alive()
          const e = frame.current?.contentDocument ? find(sel, text) : null
          if (e) return e
          if (Date.now() - t0 > timeout) throw new Error(`Demo: "${sel}" ${text ?? ''} not found`)
          await sleepRaw(100)
        }
      }
      const reveal = async (e: HTMLElement) => {
        e.scrollIntoView({ block: 'center', behavior: fast ? 'auto' : 'smooth' })
        await sleep(450)
      }
      return {
        fast,
        sleep,
        el,
        load: async (hash = '') =>
          new Promise<void>((resolve) => {
            const f = frame.current!
            f.onload = () => {
              // Show only the phone, not the app's grey page around it
              const st = f.contentDocument!.createElement('style')
              st.textContent = 'html,body,.d-stage{background:transparent!important}'
              f.contentDocument!.head.appendChild(st)
              resolve()
            }
            f.src = `/?demo=${Date.now()}${hash}`
          }).then(() => el('.d-phone').then(() => sleep(400))),
        show: async (sel, text, label) => {
          const e = await el(sel, text)
          await reveal(e)
          if (!fast) setBox({ ...toPage(e.getBoundingClientRect()), k: Date.now(), label })
        },
        tap: async (sel, text) => {
          const e = await el(sel, text)
          await reveal(e)
          if (!fast) {
            const p = toPage(e.getBoundingClientRect())
            setBox(null)
            setTapAt({ x: p.x + p.w / 2, y: p.y + p.h / 2, k: Date.now() })
            await sleep(380)
          }
          e.click()
          await sleep(300)
        },
        type: async (sel, value) => {
          const e = (await el(sel)) as HTMLInputElement
          await reveal(e)
          const set = Object.getOwnPropertyDescriptor(win().HTMLInputElement.prototype, 'value')!.set!
          for (let i = 1; i <= value.length; i++) {
            set.call(e, value.slice(0, i))
            e.dispatchEvent(new (win().Event)('input', { bubbles: true }))
            await sleep(70)
          }
        },
        choose: async (sel, value) => {
          const e = (await el(sel)) as HTMLSelectElement
          await reveal(e)
          const set = Object.getOwnPropertyDescriptor(win().HTMLSelectElement.prototype, 'value')!.set!
          set.call(e, value)
          e.dispatchEvent(new (win().Event)('change', { bubbles: true }))
          await sleep(500)
        },
      }
    }

    ;(async () => {
      // Fresh sample data and English captions-to-app match for each run
      localStorage.removeItem('uc-net')
      localStorage.removeItem('grab-points')
      localStorage.setItem('lang', 'en')
      // Time marks for the interactive video player (scripts/record-demo.mjs reads them)
      type Mark = { t: number; ch: number; cap: string; kind: 'intro' | 'chapter' | 'step' | 'end' }
      const marks: Mark[] = []
      ;(window as unknown as { __demoMarks?: Mark[] }).__demoMarks = marks
      const mark = (m: Omit<Mark, 't'>) => marks.push({ ...m, t: Date.now() })
      const showCard = async (c: { kicker: string; title: string; sub: string }, ms: number) => {
        setCard({ ...c, k: Date.now(), ms })
        await sleepRaw(ms)
        alive()
        setCard(null)
      }
      try {
        if (skipTo === 0) {
          mark({ ch: 0, cap: 'Grab EV Switch', kind: 'intro' })
          await showCard({ kicker: 'Grab Cambodia', title: 'Grab EV Switch', sub: 'Earn more · Charge easy · Own your EV' }, 3200)
        }
        let lastCh = -1
        for (let i = 0; i < STEPS.length; i++) {
          const s = STEPS[i]
          const fast = i < skipTo
          if (!fast && s.ch !== lastCh) {
            lastCh = s.ch
            mark({ ch: s.ch, cap: CHAPTERS[s.ch].label, kind: 'chapter' })
            setCap('')
            setBox(null)
            await showCard({ kicker: '0' + (s.ch + 1), title: CHAPTERS[s.ch].label, sub: CHAPTERS[s.ch].tag }, 1900)
          }
          if (!fast) {
            setStep(i)
            if (s.cap) {
              setCap(s.cap)
              mark({ ch: s.ch, cap: s.cap, kind: 'step' })
            }
          }
          await s.run(make(fast))
        }
        setBox(null)
        setStep(STEPS.length)
        mark({ ch: 3, cap: 'Acquire → Onboard → Adopt → Retain', kind: 'end' })
        setDone(true)
        await sleepRaw(5000)
        ;(window as unknown as { __demoDone?: boolean }).__demoDone = true
      } catch (e) {
        if (!(e instanceof Stopped)) {
          console.error(e)
          setCap(String((e as Error).message))
        }
      }
    })()
  }, [])

  // Keep the driver's language choice outside the demo
  useEffect(() => {
    const before = localStorage.getItem('lang')
    const id = setTimeout(() => start(0), 300)
    return () => {
      clearTimeout(id)
      run.current++
      if (before) localStorage.setItem('lang', before)
    }
  }, [start])

  const ch = step >= STEPS.length ? 3 : Math.max(0, STEPS[Math.max(0, step)].ch)
  const chSteps = STEPS.map((s, i) => ({ ...s, i })).filter((s) => s.ch === ch && s.cap)
  const pct = (c: number) => {
    const idx = STEPS.map((s, i) => ({ s, i })).filter((x) => x.s.ch === c)
    if (step >= STEPS.length || step > idx[idx.length - 1].i) return 100
    if (step < idx[0].i) return 0
    return ((step - idx[0].i + 1) / idx.length) * 100
  }

  return (
    <div className={'dm' + (RECORD ? ' rec' : '')}>
      <header className="dm-top">
        <span className="dm-brand">
          <b>Grab</b> EV · Driver lifecycle
        </span>
        <nav className="dm-chapters">
          {CHAPTERS.map((c, i) => (
            <button key={c.id} className={(i === ch && !done ? 'on' : '') + (pct(i) === 100 ? ' done' : '')} onClick={() => start(i)} disabled={RECORD}>
              <span className="dm-n">{i + 1}</span>
              <span className="dm-l">{c.label}</span>
              <i style={{ width: pct(i) + '%' }} />
            </button>
          ))}
        </nav>
      </header>

      <main className="dm-stage">
        <section className="dm-side">
          <span className="dm-kicker">
            {ch + 1} · {CHAPTERS[ch].label}
          </span>
          <h1 key={cap} className="dm-cap">
            {cap}
          </h1>
          <p className="dm-tag">{CHAPTERS[ch].tag}</p>
          <ul className="dm-keys">
            {chSteps.map((s) => (
              <li key={s.i} className={s.i === step ? 'on' : s.i < step ? 'past' : ''}>
                {s.cap}
              </li>
            ))}
          </ul>
        </section>

        <div className="dm-phone" ref={holder}>
          <iframe ref={frame} title="Grab driver app" width={PHONE_W} height={PHONE_H} style={{ zoom }} />
        </div>

        <section className="dm-side right">
          <ol className="dm-flow">
            {CHAPTERS.map((c, i) => (
              <li key={c.id} className={i === ch && !done ? 'on' : i < ch || done ? 'past' : ''}>
                <b>{c.label}</b>
                <span>{c.tag}</span>
              </li>
            ))}
          </ol>
          <p className="dm-note">Live prototype · sample data</p>
        </section>
      </main>

      {!RECORD && (
        <footer className="dm-ctl">
          <button onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? '▶ Play' : '❚❚ Pause'}
          </button>
          <button onClick={() => start(0)}>↺ Restart</button>
          <span>Tap a chapter to jump</span>
        </footer>
      )}

      {box && (
        <span key={box.k} className="dm-box" style={{ left: box.x - 6, top: box.y - 6, width: box.w + 12, height: box.h + 12 }}>
          {box.label && <b className="dm-callout">{box.label}</b>}
        </span>
      )}
      {tapAt && <span key={tapAt.k} className="dm-tap" style={{ left: tapAt.x, top: tapAt.y }} />}

      {card && (
        <div key={card.k} className="dm-card" style={{ animationDuration: card.ms + 'ms' }}>
          <span className="dm-card-k">{card.kicker}</span>
          <b>{card.title}</b>
          <span className="dm-card-s">{card.sub}</span>
        </div>
      )}

      {done && (
        <div className="dm-end">
          <span>Acquire</span>
          <i>→</i>
          <span>Onboard</span>
          <i>→</i>
          <span>Adopt</span>
          <i>→</i>
          <span>Retain</span>
          <small>One Grab app across the EV lifecycle</small>
          <em className="dm-cta">Next: 90-day pilot · 300 drivers · Phnom Penh</em>
        </div>
      )}
    </div>
  )
}
