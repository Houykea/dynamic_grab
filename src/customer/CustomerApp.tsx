import { useEffect, useState } from 'react'
import RideMap from './RideMap'
import './customer.css'

/**
 * /customer: the rider's side of the Grab EV story (tuk-tuk, moto, car), as a clickable phone.
 * Notification → EV pop-up → choose ride (EV first) → ride done + points → spend points.
 */

type Screen = 'lock' | 'home' | 'choose' | 'riding' | 'done' | 'rewards'
type Kind = 'tuk' | 'moto' | 'car'
type RideId = Kind | `ev-${Kind}`

const TUKTUK = '/customer/tuktuk.png'
const START_POINTS = 1216
const DRIVER = 'Sokha'

type Ride = { id: RideId; kind: Kind; ev: boolean; km: string; en: string; min: number; price: number; points: number; co2: number }

// Every vehicle comes in EV too: same price, double points, CO₂ saved per trip
const BASE: Record<Kind, { km: string; en: string; min: number; price: number; points: number; co2: number; emoji: string }> = {
  tuk: { km: 'តុកតុក', en: 'tuk-tuk', min: 4, price: 6000, points: 12, co2: 0.4, emoji: '🛺' },
  moto: { km: 'ម៉ូតូ', en: 'moto', min: 3, price: 4000, points: 8, co2: 0.2, emoji: '🛵' },
  car: { km: 'ឡាន', en: 'car', min: 6, price: 12000, points: 24, co2: 0.9, emoji: '🚗' },
}
const KINDS: Kind[] = ['tuk', 'moto', 'car']
const EV_MIN: Record<Kind, number> = { tuk: 2, moto: 2, car: 5 }
const RIDES: Ride[] = [
  ...KINDS.map((k): Ride => ({ ...BASE[k], id: `ev-${k}`, kind: k, ev: true, km: BASE[k].km + ' EV', en: 'EV ' + BASE[k].en, min: EV_MIN[k], points: BASE[k].points * 2 })),
  ...KINDS.map((k): Ride => ({ ...BASE[k], id: k, kind: k, ev: false, en: BASE[k].en[0].toUpperCase() + BASE[k].en.slice(1) })),
]
const rideOf = (id: RideId) => RIDES.find((r) => r.id === id)!

// 3D vehicle pictures; a vehicle without one shows its emoji.
// Standard moto and car reuse the EV pictures until they have their own.
const EV_MOTO = '/customer/ev_moto.png'
const EV_CAR = '/customer/ev_car.png'
const EV_IMG: Record<Kind, string> = { tuk: TUKTUK, moto: EV_MOTO, car: EV_CAR }
const STD_IMG: Record<Kind, string> = { tuk: '/customer/icons/ride.png', moto: EV_MOTO, car: EV_CAR }

/** Vehicle picture: the 3D image when there is one, else the emoji (with a ⚡ tag for EV). */
function Vehicle({ ride }: { ride: Ride }) {
  const [broken, setBroken] = useState(false)
  if (!broken) {
    const src = ride.ev ? EV_IMG[ride.kind] : STD_IMG[ride.kind]
    return <span className="c-veh"><img src={src} alt="" onError={() => setBroken(true)} /></span>
  }
  return (
    <span className="c-veh">
      {BASE[ride.kind].emoji}
      {ride.ev && <i>⚡</i>}
    </span>
  )
}

const riel = (n: number) => n.toLocaleString('en-US') + '៛'

// Steps shown beside the phone, as in the mockup slide
const STEPS: { n: number; label: string; screen: Screen }[] = [
  { n: 1, label: 'Notification', screen: 'lock' },
  { n: 2, label: 'EV pop-up', screen: 'home' },
  { n: 3, label: 'Choose ride · EV first', screen: 'choose' },
  { n: 4, label: 'Ride done · earn points', screen: 'done' },
  { n: 5, label: 'Use points anywhere', screen: 'rewards' },
]

// ?shot shows only the phone at 390×844, for screenshots
const SHOT = new URLSearchParams(location.search).has('shot')

// Deep links for demos: /customer#home, #choose, #riding, #done, #rewards
const SCREENS: Screen[] = ['lock', 'home', 'choose', 'riding', 'done', 'rewards']
const startScreen = (): Screen => {
  const h = location.hash.slice(1) as Screen
  return SCREENS.includes(h) ? h : 'lock'
}

export default function CustomerApp() {
  const [screen, setScreen] = useState<Screen>(startScreen)
  const [popup, setPopup] = useState(true)
  const [ride, setRide] = useState<RideId>('ev-tuk')
  // Deep links past the ride start with the EV ride already counted
  const [points, setPoints] = useState(() => (['done', 'rewards'].includes(startScreen()) ? START_POINTS + 24 : START_POINTS))
  const [earned, setEarned] = useState(24)
  const [co2Month, setCo2Month] = useState(() => (['done', 'rewards'].includes(startScreen()) ? 3.2 : 2.8))
  const [stars, setStars] = useState(5)

  const chosen = rideOf(ride)

  const book = () => setScreen('riding')
  const finish = () => {
    setEarned(chosen.points)
    setPoints((p) => p + chosen.points)
    if (chosen.ev) setCo2Month((c) => +(c + chosen.co2).toFixed(1))
    setScreen('done')
  }
  const jump = (s: Screen) => {
    if (s === 'home') setPopup(true)
    if (s === 'choose') setRide('ev-tuk')
    setScreen(s)
  }
  const reset = () => {
    setPoints(START_POINTS)
    setCo2Month(2.8)
    setRide('ev-tuk')
    setPopup(true)
    setStars(5)
    setScreen('lock')
  }

  const active = screen === 'riding' ? 'choose' : screen

  return (
    <div className={'c-stage' + (SHOT ? ' shot' : '')}>
      <aside className="c-side">
        <h1>Customer journey</h1>
        <p className="c-side-sub">From first EV ride (tuk-tuk, moto or car) to rewards. Tap through the phone, or jump to a step.</p>
        <ol className="c-steps">
          {STEPS.map((s) => (
            <li key={s.n}>
              <button className={active === s.screen ? 'on' : ''} onClick={() => jump(s.screen)}>
                <span className="n">{s.n}</span>
                {s.label}
              </button>
            </li>
          ))}
        </ol>
        <button className="c-reset" onClick={reset}>Restart demo</button>
      </aside>

      <div className="c-phone">
        {screen === 'lock' && <Lock onOpen={() => jump('home')} />}
        {screen === 'home' && (
          <Home
            popup={popup}
            points={points}
            onClose={() => setPopup(false)}
            onTry={() => jump('choose')}
            onRides={() => setScreen('choose')}
            onRewards={() => setScreen('rewards')}
          />
        )}
        {screen === 'choose' && (
          <Choose ride={ride} setRide={setRide} onBack={() => { setPopup(false); setScreen('home') }} onBook={book} />
        )}
        {screen === 'riding' && <Riding ride={chosen} onArrive={finish} />}
        {screen === 'done' && (
          <Done
            ride={chosen}
            earned={earned}
            co2Month={co2Month}
            stars={stars}
            setStars={setStars}
            onDone={() => setScreen('rewards')}
          />
        )}
        {screen === 'rewards' && <Rewards points={points} onBack={() => { setPopup(false); setScreen('home') }} />}
      </div>
    </div>
  )
}

/* ---------- shared bits ---------- */

function Status({ light }: { light?: boolean }) {
  return (
    <div className={'c-status' + (light ? ' light' : '')}>
      <span>5:15</span>
      <span className="c-status-r">●●●● <i className="c-batt" /></span>
    </div>
  )
}

/** 3D icon from public/customer/icons/<name>.png; shows the emoji until that file exists. */
function Pic({ name, emoji }: { name: string; emoji: string }) {
  const [broken, setBroken] = useState(false)
  return broken ? <>{emoji}</> : <img className="c-pic" src={`/customer/icons/${name}.png`} alt="" onError={() => setBroken(true)} />
}

/** GrabRewards coin: public/customer/icons/coin.png, or a drawn "G" coin until it exists. */
function Coin({ big }: { big?: boolean }) {
  const [broken, setBroken] = useState(false)
  const cls = 'c-coin' + (big ? ' big' : '')
  return broken
    ? <span className={cls}>G</span>
    : <img className={cls + ' img'} src="/customer/icons/coin.png" alt="" onError={() => setBroken(true)} />
}

function Back({ onClick, light }: { onClick: () => void; light?: boolean }) {
  return (
    <button className={'c-back' + (light ? ' light' : '')} onClick={onClick} aria-label="Back">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
  )
}

/* ---------- 1 lock screen ---------- */

function Lock({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="c-lock">
      <Status light />
      <div className="c-lock-mid">
      <div className="c-lock-date">Friday 11 December</div>
      <div className="c-lock-time">5:15</div>
      <button className="c-notif" onClick={onOpen}>
        <img className="c-glogo" src="/customer/grab.png" alt="Grab" />
        <span className="c-notif-txt">
          <span className="t"><span>Grab</span><span>now</span></span>
          <b>Grab EV នៅជិតអ្នក 🌿</b>
          <span className="b">តុកតុក · ម៉ូតូ · ឡាន EV · តម្លៃដូចគ្នា · ពិន្ទុ 2 ដង</span>
        </span>
      </button>
      <p className="c-lock-hint">Tap the notification to open the app</p>
      </div>
      <div className="c-lock-foot">Sent only when an EV is nearby</div>
    </div>
  )
}

/* ---------- 2 home + EV pop-up ---------- */

const SERVICES = [
  { km: 'ការធ្វើដំណើរ', icon: <Pic name="ride" emoji="🛺" />, rides: true },
  { km: 'អាហារ', icon: <Pic name="food" emoji="🍜" /> },
  { km: 'ម៉ាត', icon: <Pic name="mart" emoji="🛒" /> },
  { km: 'Grab EV', icon: <img src={TUKTUK} alt="" />, rides: true, isNew: true },
  { km: 'ដឹកជញ្ជូន', icon: <Pic name="delivery" emoji="📦" /> },
]

function Home(p: { popup: boolean; points: number; onClose: () => void; onTry: () => void; onRides: () => void; onRewards: () => void }) {
  return (
    <div className="c-home">
      <div className="c-hbar">
        <Status light />
        <div className="c-hbar-row">
          <span className="c-scan">⌗</span>
          <span className="c-search">🔍 ស្វែងរកនៅ Grab</span>
          <button className="c-ptsbtn" onClick={p.onRewards}><Coin /> {p.points.toLocaleString('en-US')}</button>
        </div>
      </div>
      <div className="c-scroll">
        <div className="c-svc">
          {SERVICES.map((s) => (
            <button key={s.km} onClick={s.rides ? (s.isNew ? p.onTry : p.onRides) : undefined}>
              <span className="ic">{s.icon}{s.isNew && <em>NEW</em>}</span>
              <span className="l">{s.km}</span>
            </button>
          ))}
        </div>
        <button className="c-banner" onClick={p.onTry}>
          <span>
            <b>ជិះ EV ទទួលពិន្ទុ 2 ដង</b>
            <small>EV tuk-tuk, moto or car: double points</small>
          </span>
          <img src={TUKTUK} alt="" />
        </button>
        <h3 className="c-h3">ណែនាំសម្រាប់អ្នក</h3>
        <div className="c-cards">
          <div className="c-food" style={{ background: '#F3E9DC' }}><span><Pic name="tea" emoji="🧋" /></span><b>Tea House</b><small>Buy 1 get 1</small></div>
          <div className="c-food" style={{ background: '#E4EEF8' }}><span><Pic name="icecream" emoji="🍦" /></span><b>Ice Cream Bar</b><small>-30% today</small></div>
          <div className="c-food" style={{ background: '#FBE6E4' }}><span><Pic name="chicken" emoji="🍗" /></span><b>Chicken Shop</b><small>Free delivery</small></div>
          <div className="c-food" style={{ background: '#E7F4EA' }}><span><Pic name="salad" emoji="🥗" /></span><b>Green Bowl</b><small>New</small></div>
        </div>
      </div>
      <nav className="c-nav">
        <button className="on"><span><Pic name="home" emoji="🏠" /></span>ទំព័រដើម</button>
        <button><span><Pic name="moments" emoji="🧭" /></span>Moments</button>
        <button onClick={p.onRewards}><span><Pic name="rewards" emoji="🎁" /></span>រង្វាន់</button>
        <button><span><Pic name="activity" emoji="🧾" /></span>សកម្មភាព</button>
        <button><span><Pic name="messages" emoji="💬" /></span>សារ</button>
      </nav>

      {p.popup && (
        <div className="c-dim" onClick={p.onClose}>
          <div className="c-pop" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Grab EV">
            <div className="c-pop-art">
              <span className="chip">⚡ Grab EV</span>
              <button className="x" onClick={p.onClose} aria-label="Close">✕</button>
              <img src={TUKTUK} alt="" />
            </div>
            <div className="c-pop-in">
              <h3>Grab EV មកដល់ហើយ!</h3>
              <div className="en">EV rides are here</div>
              <div className="c-evkinds">
                {KINDS.map((k) => (
                  <span key={k}><Vehicle ride={rideOf(`ev-${k}`)} />{BASE[k].km}</span>
                ))}
              </div>
              <Feat ic="🔇" km="ស្ងាត់ ជិះស្រួល" en="Silent, smooth ride" />
              <Feat ic="🍃" km="គ្មានផ្សែង គ្មានក្លិនសាំង" en="No smoke, no fuel smell" />
              <Feat ic="🏷️" km="តម្លៃដូចការជិះធម្មតា" en="Same price as a normal ride" />
              <button className="c-btn" onClick={p.onTry}>សាកជិះ EV ឥឡូវ</button>
              <button className="c-later" onClick={p.onClose}>លើកក្រោយ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const Feat = ({ ic, km, en }: { ic: string; km: string; en: string }) => (
  <div className="c-feat">
    <span className="ic">{ic}</span>
    <div>{km}<div className="en">{en}</div></div>
  </div>
)

/* ---------- 3 choose ride ---------- */

function Choose({ ride, setRide, onBack, onBook }: { ride: RideId; setRide: (r: RideId) => void; onBack: () => void; onBook: () => void }) {
  const chosen = rideOf(ride)
  const row = (r: Ride) => (
    <button key={r.id} className={'c-opt' + (r.id === ride ? ' on' : '')} onClick={() => setRide(r.id)}>
      <span className="v"><Vehicle ride={r} /></span>
      <span className="nm">
        {r.km}
        {r.id === 'ev-tuk' && <span className="badge">ណែនាំ</span>}
        <small>
          {r.ev && <><em>ពិន្ទុ 2 ដង</em> · </>}
          {r.min} min away
        </small>
      </span>
      <span className="p">{riel(r.price)}</span>
    </button>
  )
  return (
    <div className="c-choose">
      <div className="c-maparea">
        <RideMap bottomPad={24} />
        <div className="c-maptop"><Status /><Back onClick={onBack} /></div>
        <div className="c-where">
          <div><i className="dot g" />Aeon Mall 1</div>
          <div><i className="dot k" />Russian Market</div>
        </div>
      </div>
      <div className="c-sheet">
        <div className="c-grip" />
        <div className="c-opts">
          <div className="c-sec ev">⚡ EV · ស្ងាត់ · គ្មានផ្សែង · ពិន្ទុ 2 ដង</div>
          {RIDES.filter((r) => r.ev).map(row)}
          <div className="c-sec">ធម្មតា · Standard</div>
          {RIDES.filter((r) => !r.ev).map(row)}
        </div>
        {!chosen.ev && (
          <button className="c-nudge" onClick={() => setRide(`ev-${chosen.kind}`)}>
            🌿 Same price on an <b>EV {BASE[chosen.kind].en}</b>, with double points. Switch?
          </button>
        )}
        <button className="c-btn" onClick={onBook}>កក់ {chosen.km}</button>
      </div>
    </div>
  )
}

/* ---------- riding (between 3 and 4) ---------- */

function Riding({ ride, onArrive }: { ride: Ride; onArrive: () => void }) {
  const [t, setT] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const ms = 5000
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - start) / ms)
      setT(k)
      if (k >= 1) clearInterval(id)
    }, 40)
    return () => clearInterval(id)
  }, [])
  const left = Math.max(0, Math.ceil(12 * (1 - t)))
  return (
    <div className="c-choose">
      <div className="c-maparea tall">
        <RideMap topPad={56} bottomPad={24} progress={t} vehicle={{ src: ride.ev ? EV_IMG[ride.kind] : STD_IMG[ride.kind], emoji: BASE[ride.kind].emoji }} />
        <div className="c-maptop"><Status /></div>
      </div>
      <div className="c-sheet">
        <div className="c-grip" />
        <div className="c-ride-h">{t < 1 ? `On the way · ${left} min left` : 'You have arrived'}</div>
        <div className="c-bar"><i style={{ width: `${t * 100}%` }} /></div>
        <div className="c-driver">
          <span className="av">👨🏽</span>
          <div>
            <b>{DRIVER}</b> · ★ 4.9
            <small>{ride.en[0].toUpperCase() + ride.en.slice(1)} · 2AB-1234</small>
          </div>
          {ride.ev && <span className="badge">⚡ EV</span>}
        </div>
        {ride.ev && <p className="c-quiet">🔇 Quiet ride, no fumes. You're earning double points.</p>}
        <button className="c-btn" onClick={onArrive}>{t < 1 ? 'Skip to drop-off' : 'Finish ride'}</button>
      </div>
    </div>
  )
}

/* ---------- 4 ride done ---------- */

function Done(p: { ride: Ride; earned: number; co2Month: number; stars: number; setStars: (n: number) => void; onDone: () => void }) {
  const ev = p.ride.ev
  const base = BASE[p.ride.kind]
  return (
    <div className="c-done">
      <div className="c-done-top">
        <Status light />
        <div className="ok">✓</div>
        <h3>អ្នកបានមកដល់ហើយ</h3>
        <p>{p.ride.en[0].toUpperCase() + p.ride.en.slice(1)} ride · {riel(p.ride.price)} · paid</p>
      </div>
      <div className="c-done-body">
        <div className="c-card c-pts">
          <div className="big"><Coin /> +{p.earned}</div>
          <div className="l">ពិន្ទុ GrabRewards {ev && <em>(2 ដង សម្រាប់ EV)</em>}</div>
          <div className="en">{ev ? `Normal ${base.en} ride: +${base.points}` : `On an EV ${base.en} this ride would earn +${base.points * 2}`}</div>
        </div>
        {ev && (
          <div className="c-card c-co2">
            <span className="leaf">🌱</span>
            <div className="t">អ្នកបានសន្សំ CO₂ {p.ride.co2} kg<div className="en">This month: {p.co2Month} kg saved</div></div>
            <button>ចែករំលែក</button>
          </div>
        )}
        <div className="c-card c-stars">
          <span>វាយតម្លៃអ្នកបើក {DRIVER}</span>
          <div>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={n <= p.stars ? 'on' : ''} onClick={() => p.setStars(n)} aria-label={`${n} stars`}>★</button>
            ))}
          </div>
        </div>
      </div>
      <button className="c-btn c-btn-bottom" onClick={p.onDone}>រួចរាល់</button>
    </div>
  )
}

/* ---------- 5 rewards ---------- */

const USES = [
  { km: 'អាហារ', en: 'Use points on Food', icon: <Pic name="food" emoji="🍜" /> },
  { km: 'ម៉ាត', en: 'Use points on Mart', icon: <Pic name="mart" emoji="🛒" /> },
  { km: 'ការធ្វើដំណើរ', en: 'Use points on Rides', icon: <img src={TUKTUK} alt="" /> },
  { km: 'ការដឹកជញ្ជូន', en: 'Use points on Delivery', icon: <Pic name="delivery" emoji="📦" /> },
]

function Rewards({ points, onBack }: { points: number; onBack: () => void }) {
  const [used, setUsed] = useState<string | null>(null)
  const canRedeem = points >= 500
  return (
    <div className="c-rw">
      <div className="c-rw-top">
        <Status light />
        <Back light onClick={onBack} />
        <div className="lbl">GrabRewards</div>
        <div className="bal"><Coin big /> {points.toLocaleString('en-US')} <small>ពិន្ទុ</small></div>
        <span className="chip">⚡ ជិះ EV បានពិន្ទុ 2 ដង</span>
      </div>
      <div className="c-rw-body">
        <h4>ប្រើពិន្ទុរបស់អ្នក</h4>
        <div className="c-grid">
          {USES.map((u) => (
            <button key={u.km} className={'c-tile' + (used === u.km ? ' on' : '')} onClick={() => setUsed(u.km)}>
              <span className="e">{u.icon}</span>
              <b>{u.km}</b>
              <span className="en">{u.en}</span>
            </button>
          ))}
        </div>
        <div className="c-card c-redeem">
          <Coin />
          <div>
            <b>ពិន្ទុ 500 = បញ្ចុះ 2,000៛</b>
            <div className="en">
              {used
                ? canRedeem ? `2,000៛ off your next ${USES.find((u) => u.km === used)!.en.replace('Use points on ', '')} order` : 'You need 500 points'
                : 'Redeem on any Grab service'}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
