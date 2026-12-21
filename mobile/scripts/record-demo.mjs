// Records the React Native driver app (Expo, rendered for web) as a portrait marketing video,
// driver lifecycle with keywords, then speeds it up x1.5.
//   node scripts/record-demo.mjs            (from dynamic_grab/mobile)
//   node scripts/record-demo.mjs --no-build (reuse dist-web from the last run)
// Output: demo-video/grab_ev_mobile_lifecycle_x1.5.webm + index.html (interactive player)
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { chromium } from 'playwright' // from dynamic_grab/node_modules

const SPEED = 1.5
const W = 432 // portrait canvas: keyword band on top, the app (390 x 844) below
const H = 960
const PHONE = { w: 390, h: 844 }
const ROOT = resolve('.')
const DIST = join(ROOT, 'dist-web')
const OUT = join(ROOT, 'demo-video')
const NAME = `grab_ev_mobile_lifecycle_x${SPEED}.webm`
const PHOTO = join(ROOT, 'assets', 'icons3d', 'tuktuk.png') // stands in for the registration card photo

/* ---------- 1. build the React Native app for web ---------- */
if (!process.argv.includes('--no-build') || !existsSync(DIST)) {
  console.log('Building the Expo app for web…')
  const r = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist-web'], { stdio: 'inherit', shell: true })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

/* ---------- 2. serve it, plus the recording frame page ---------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.woff2': 'font/woff2' }
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path === '/__demo') return res.writeHead(200, { 'Content-Type': 'text/html' }).end(frameHtml())
  let file = join(DIST, path)
  if (!file.startsWith(DIST) || !existsSync(file) || !extname(file)) file = join(DIST, 'index.html') // single-page app fallback
  try {
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file))
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, r))
const BASE = `http://localhost:${server.address().port}`

/* ---------- 3. record ---------- */
await mkdir(OUT, { recursive: true })
const tmp = join(OUT, '.raw')
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, recordVideo: { dir: tmp, size: { width: W * 2, height: H * 2 } } })
await context.addInitScript(() => localStorage.setItem('lang', 'en')) // captions match the app text
const t0 = Date.now()
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const marks = []
const mark = (kind, ch, cap) => marks.push({ t: (Date.now() - t0) / 1000, kind, ch, cap })
const sleep = (ms) => page.waitForTimeout(ms)
const app = () => page.frameLocator('#app')
const ui = (fn, ...args) => page.evaluate(([f, a]) => window.ui[f](...a), [fn, args])

const CHAPTERS = [
  ['Acquisition', 'Attract petrol drivers'],
  ['Onboarding', 'Lead → qualify → register'],
  ['EV adoption', 'Charge at the Grab price'],
  ['Retention', 'Rewards · referrals'],
]
let ch = -1
async function chapter(i) {
  ch = i
  mark('chapter', i, CHAPTERS[i][0])
  await ui('card', '0' + (i + 1), CHAPTERS[i][0], CHAPTERS[i][1], 1700)
  await ui('chapter', i, CHAPTERS[i][0])
}
async function cap(text) {
  mark('step', ch, text)
  await ui('cap', text)
}
const bb = async (loc) => {
  await loc.scrollIntoViewIfNeeded().catch(() => {})
  await sleep(250)
  return loc.boundingBox()
}
async function tap(loc) {
  loc = loc.first()
  await loc.waitFor({ state: 'visible', timeout: 15000 })
  const b = await bb(loc)
  if (b) await ui('tap', b.x + b.width / 2, b.y + b.height / 2)
  await sleep(350)
  await loc.click()
  await sleep(500)
}
async function show(loc, label, ms = 2200) {
  loc = loc.first()
  await loc.waitFor({ state: 'visible', timeout: 15000 })
  const b = await bb(loc)
  if (b) await ui('box', b.x, b.y, b.width, b.height, label ?? '')
  await sleep(ms)
}
const btn = (name, exact = true) => app().getByRole('button', { name, exact })
const text = (t, exact = false) => app().getByText(t, { exact })

let ok = false
try {
  await page.goto(BASE + '/__demo')
  // Title card covers the set-up: presenter tools on (long press on the version), then Home
  mark('intro', 0, 'Grab EV Switch')
  const intro = ui('card', 'Grab Cambodia', 'Grab EV Switch', 'Earn more · Charge easy · Own your EV', 4200)
  await page.evaluate((u) => (document.getElementById('app').src = u), BASE + '/settings')
  const ver = text('Grab Driver · 5.312.0')
  await ver.waitFor({ timeout: 60000 })
  await ver.click({ delay: 1100 }) // long press
  await btn('Reset app data').waitFor({ timeout: 5000 })
  await app().getByRole('button').first().click() // back to Home
  await text('Switch to EV', true).first().waitFor({ timeout: 20000 })
  await intro

  // ---- 1. Acquisition ----
  await chapter(0)
  await cap('Petrol driver')
  await sleep(1600)
  await cap('EV offers on Home')
  await show(text('Switch to EV', true), 'Swipe the offers', 2000)
  await tap(app().getByLabel(/Rent an EV from a Grab rental partner/))
  await cap('Grab partners')
  await show(text('Rental partners', true), 'Partners set the terms', 2200)
  await tap(app().getByRole('button').first())
  await cap('Same trip · more money')
  await show(text("Today's highlights", true), 'EV vs LPG, your own trips', 2400)

  // ---- 2. Onboarding ----
  await chapter(1)
  await cap('Try out EV')
  await tap(btn('Try out EV'))
  await show(text("You're on the list"), 'Lead recorded', 1800)
  await cap('Own an EV?')
  await sleep(1000)
  await tap(text('No, not yet', true))
  await cap('Grab record = credit')
  await show(text('Your Grab record helps you qualify'), 'No bank file needed', 2200)
  await cap('Rent or loan')
  await show(text('Pick how you start', true), 'Two ways to start', 2000)
  await tap(app().getByRole('button').first())
  await cap('Already own one')
  await tap(text('Yes, I have one', true))
  await cap('Register EV')
  await tap(text('EV motorbike', true))
  await tap(app().getByRole('radio').first())
  const plate = app().getByPlaceholder('e.g. 2AB-1234')
  await tap(plate)
  await plate.pressSequentially('2AB-1042', { delay: 70 })
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), tap(btn('Choose photo'))])
  await chooser.setFiles(PHOTO)
  await sleep(700)
  await tap(btn('Submit my EV'))
  await cap('In review → approved')
  await show(text('In review · 1–2 days'), 'Grab checks the EV', 1800)
  await tap(btn('Approve my EV now'))

  // ---- 3. EV adoption ----
  await chapter(2)
  await cap('Welcome, EV driver')
  await show(text('Your EV is approved'), '', 1800)
  await tap(btn('Start now'))
  await cap('Charging map')
  await sleep(2200)
  await cap('Link Charge+ once')
  await tap(app().getByRole('button', { name: /Link Charge\+ to pay/ }))
  await tap(btn('Link'))
  await tap(btn('Send code'))
  await tap(btn('Paste code from SMS'))
  await tap(btn('Continue'))
  await show(text('Grab can', true), 'Driver consent', 1600)
  await tap(btn('Allow'))
  await cap('Grab driver price')
  await show(text(/linked ✓/), 'Discount on every charge', 2200)
  await tap(btn('Find a station'))
  await cap('Nearest charger')
  await tap(text(/ free$/))
  await show(btn('Go'), 'Fits your EV', 1400)
  await tap(btn('Go'))
  await cap('Navigate')
  await btn('Open Charge+').waitFor({ timeout: 15000 })
  await tap(btn('Open Charge+'))
  await cap('Top up from earnings')
  await show(text(/Add at least/), 'Balance too low', 1600)
  await tap(btn('Add from Grab earnings'))
  await tap(btn('៛20,000'))
  await tap(btn('Add'))
  await show(text(/Added to/), 'Cash Wallet → Charge+', 1600)
  await tap(btn('Done'))
  await cap('Scan & charge')
  await tap(btn('Scan charger'))
  await tap(btn('Start charging'))
  await sleep(2600)
  await tap(btn('Stop charging'))
  await cap('Saved on charging')
  await show(text(/^Saved /), 'Grab discount applied', 2400)
  await tap(btn('Back to Grab Driver'))
  await tap(app().getByRole('button').first()) // back to Home
  await tap(btn('Close')) // close the station panel

  // ---- 4. Retention ----
  await chapter(3)
  await cap('Invite friends')
  await tap(app().getByLabel(/Invite a friend/))
  await show(text('Your code', true), 'Drivers recruit drivers', 2200)
  await tap(app().getByRole('button').first())
  await cap('Daily reward')
  await tap(text(/Daily reward/))
  await cap('EV-only bonus')
  await show(text('EV only', true), 'Rewards keep EV drivers', 2400)

  mark('end', 3, 'Acquire → Onboard → Adopt → Retain')
  await ui('end')
  await sleep(4500)
  ok = true
} catch (e) {
  console.error('Demo stopped:', e.message)
  await page.screenshot({ path: join(OUT, 'error.png') }).catch(() => {})
  process.exitCode = 1
} finally {
  const video = page.video()
  await context.close()
  await browser.close()
  server.close()
  if (video && ok) {
    const raw = await video.path()
    // x1.5: scale the input timestamps (Playwright's ffmpeg has no speed filter, but -itsscale works)
    const ffmpeg = findFfmpeg()
    const out = join(OUT, NAME)
    const r = spawnSync(ffmpeg, ['-y', '-itsscale', String(1 / SPEED), '-i', raw, '-c:v', 'libvpx', '-b:v', '5M', '-crf', '8', '-an', out], { stdio: 'pipe' })
    if (r.status !== 0) {
      console.error(String(r.stderr).slice(-800))
      await rename(raw, join(OUT, 'raw_x1.webm'))
    } else console.log('Saved', out)
    const fast = marks.map((m) => ({ ...m, t: +(m.t / SPEED).toFixed(2) }))
    await writeFile(join(OUT, 'chapters.json'), JSON.stringify(fast, null, 2))
    await writeFile(join(OUT, 'index.html'), player(fast))
    console.log('Saved', join(OUT, 'index.html'))
  }
  await rm(tmp, { recursive: true, force: true })
  if (errors.length) console.log('Page errors:\n ' + [...new Set(errors)].slice(0, 5).join('\n '))
}

function findFfmpeg() {
  const base = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
  const dir = existsSync(base) ? readdirSync(base).find((d) => d.startsWith('ffmpeg')) : null
  const exe = dir && readdirSync(join(base, dir)).find((f) => f.startsWith('ffmpeg'))
  return exe ? join(base, dir, exe) : 'ffmpeg'
}

/* ---------- recording frame: keyword band + the app ---------- */
function frameHtml() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#04261a;font-family:Inter,Segoe UI,system-ui,sans-serif;color:#fff}
#band{position:absolute;left:0;right:0;top:0;height:${H - PHONE.h - 8}px;padding:12px 20px 0;display:flex;flex-direction:column;gap:4px;background:radial-gradient(circle at 50% 0,#0f6b40,#04261a 80%)}
#steps{display:flex;gap:4px}#steps i{flex:1;height:4px;border-radius:2px;background:#ffffff30}#steps i.on{background:#7CF0A8}
#k{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#7CF0A8;margin-top:4px}
#c{font-size:27px;font-weight:800;line-height:1.1;letter-spacing:-.02em;animation:in .35s ease-out}
#app{position:absolute;left:${(W - PHONE.w) / 2}px;top:${H - PHONE.h - 4}px;width:${PHONE.w}px;height:${PHONE.h}px;border:0;border-radius:22px;background:#fff}
.tap{position:fixed;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:#7CF0A888;border:3px solid #fff;pointer-events:none;animation:tap .6s ease-out forwards;z-index:9}
.box{position:fixed;border:3px solid #7CF0A8;border-radius:14px;box-shadow:0 0 0 5px #7CF0A833;pointer-events:none;animation:box 2.4s ease-out forwards;z-index:8}
.box b{position:absolute;left:-3px;bottom:calc(100% + 7px);white-space:nowrap;padding:6px 12px;border-radius:9px;background:#7CF0A8;color:#06301d;font-size:15px;font-weight:800;box-shadow:0 6px 18px #0006}
.card{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:24px;background:radial-gradient(circle at 50% 45%,#0f6b40,#04261a 75%);animation:card var(--ms) ease-in-out forwards}
.card span{font-size:15px;font-weight:800;letter-spacing:.2em;color:#7CF0A8;text-transform:uppercase}.card b{font-size:46px;line-height:1.05;font-weight:800}.card small{font-size:18px;opacity:.8}
.end{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:#04261af2;animation:in .5s}
.end b{font-size:40px;font-weight:800}.end i{font-style:normal;color:#7CF0A8;font-size:26px}.end small{margin-top:14px;font-size:16px;opacity:.8}
.end em{font-style:normal;margin-top:18px;padding:10px 18px;border-radius:99px;background:#7CF0A8;color:#06301d;font-weight:800;font-size:15px}
@keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes tap{from{transform:scale(.4);opacity:1}to{transform:scale(1.4);opacity:0}}
@keyframes box{0%{opacity:0}12%{opacity:1}82%{opacity:1}100%{opacity:0}}
@keyframes card{0%{opacity:0}12%{opacity:1}86%{opacity:1}100%{opacity:0}}
</style></head><body>
<div id="band"><div id="steps"><i></i><i></i><i></i><i></i></div><div id="k">Grab EV · Driver lifecycle</div><div id="c">&nbsp;</div></div>
<iframe id="app" title="Grab Driver"></iframe>
<script>
const $=(s)=>document.querySelector(s)
const add=(cls,html,css)=>{const e=document.createElement('div');e.className=cls;e.innerHTML=html;Object.assign(e.style,css||{});document.body.appendChild(e);return e}
window.ui={
  chapter(i,label){[...document.querySelectorAll('#steps i')].forEach((e,k)=>e.classList.toggle('on',k<=i));$('#k').textContent=(i+1)+' · '+label},
  cap(t){const c=$('#c');c.textContent=t;c.style.animation='none';c.offsetWidth;c.style.animation=''},
  tap(x,y){const e=add('tap','',{left:x+'px',top:y+'px'});setTimeout(()=>e.remove(),700)},
  box(x,y,w,h,label){document.querySelectorAll('.box').forEach(e=>e.remove());const e=add('box',label?'<b>'+label+'</b>':'',{left:x-5+'px',top:y-5+'px',width:w+10+'px',height:h+10+'px'});setTimeout(()=>e.remove(),2500)},
  card(k,title,sub,ms){return new Promise(r=>{const e=add('card','<span>'+k+'</span><b>'+title+'</b><small>'+sub+'</small>');e.style.setProperty('--ms',ms+'ms');setTimeout(()=>{e.remove();r()},ms)})},
  end(){add('end','<b>Acquire</b><i>↓</i><b>Onboard</b><i>↓</i><b>Adopt</b><i>↓</i><b>Retain</b><small>One Grab app across the EV lifecycle</small><em>Next: 90-day pilot · 300 drivers</em>')}
}
</script></body></html>`
}

/* ---------- interactive player (portrait video + clickable chapters and keywords) ---------- */
function player(marks) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
  const chs = marks.filter((m) => m.kind === 'chapter')
  const steps = marks.filter((m) => m.kind === 'step')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grab EV Switch · Mobile app demo</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#04261a;color:#fff;font-family:Inter,Segoe UI,system-ui,sans-serif;display:flex;justify-content:center;gap:28px;padding:20px;flex-wrap:wrap}
video{height:calc(100vh - 40px);max-height:960px;max-width:100%;aspect-ratio:${W}/${H};border-radius:18px;background:#000;box-shadow:0 20px 60px #0008}
aside{width:300px;display:flex;flex-direction:column;gap:12px}h1{margin:0;font-size:22px;color:#7CF0A8}p{margin:0;opacity:.75;font-size:14px}
h2{margin:8px 0 0;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#7CF0A8}ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
button{all:unset;cursor:pointer;display:flex;justify-content:space-between;gap:10px;width:100%;padding:8px 12px;border-radius:10px;font-size:14px;box-sizing:border-box}
.ch{background:#ffffff10;font-weight:700}.ch.on{background:#7CF0A8;color:#06301d}.kw{color:#ffffffb0}.kw:hover{background:#ffffff14}.kw.on{background:#ffffff22;color:#fff;font-weight:700}button i{font-style:normal;opacity:.55;font-size:12px}
.now{font-size:28px;font-weight:800;min-height:64px;line-height:1.1}
</style></head><body>
<video id="v" src="${NAME}" controls playsinline preload="metadata"></video>
<aside><h1>Grab EV Switch</h1><p>React Native driver app · ${SPEED}× speed · sample data</p><div class="now" id="now">Press play</div>
<h2>Chapters</h2><ol>${chs.map((c, i) => `<li><button class="ch" data-t="${c.t}">${i + 1} · ${esc(c.cap)}<i>${fmt(c.t)}</i></button></li>`).join('')}</ol>
<h2>Keywords</h2><ol>${steps.map((s) => `<li><button class="kw" data-t="${s.t}">${esc(s.cap)}<i>${fmt(s.t)}</i></button></li>`).join('')}</ol></aside>
<script>
const v=document.getElementById('v'),now=document.getElementById('now'),chs=[...document.querySelectorAll('.ch')],kws=[...document.querySelectorAll('.kw')]
;[...chs,...kws].forEach(b=>b.onclick=()=>{v.currentTime=+b.dataset.t;v.play()})
const last=(a,t)=>{let k=-1;a.forEach((b,i)=>{if(+b.dataset.t<=t+.05)k=i});return k}
v.addEventListener('timeupdate',()=>{const t=v.currentTime,c=last(chs,t),k=last(kws,t);chs.forEach((b,i)=>b.classList.toggle('on',i===c));kws.forEach((b,i)=>b.classList.toggle('on',i===k));now.textContent=k>=0?kws[k].firstChild.textContent:'Grab EV Switch'})
</script></body></html>`
}
