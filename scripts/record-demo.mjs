// Records the driver lifecycle demo (/demo) and builds an interactive video player.
//   npm run demo:record              → demo-video/grab_ev_driver_lifecycle.webm
//                                      demo-video/index.html  (clickable chapters + keywords)
//   node scripts/record-demo.mjs --shots   also saves a screenshot every 10 s
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

process.env.DEMO_RECORD = '1' // read by vite.config.ts: no dev tools button in the video
const { createServer } = await import('vite')
const { chromium } = await import('playwright')

const OUT = resolve('demo-video')
const NAME = 'grab_ev_driver_lifecycle.webm'
const SIZE = { width: 1280, height: 800 }
const SHOTS = process.argv.includes('--shots')

await mkdir(OUT, { recursive: true })
const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' })
await server.listen()
const url = server.resolvedUrls.local[0].replace(/\/$/, '')

const browser = await chromium.launch()
const tmp = join(OUT, '.raw')
const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: SIZE } })
const t0 = Date.now() // video time 0 (recording starts with the page)
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

let shot = 0
const timer = SHOTS ? setInterval(() => page.screenshot({ path: join(OUT, `shot-${String(shot++).padStart(2, '0')}.png`) }).catch(() => {}), 10000) : null

let marks = []
let ok = false
try {
  console.log('Recording', url + '/demo?record=1')
  await page.goto(url + '/demo?record=1')
  await page.waitForFunction(() => window.__demoDone === true, null, { timeout: 300000, polling: 500 })
  marks = (await page.evaluate(() => window.__demoMarks ?? [])).map((m) => ({ ...m, t: Math.max(0, (m.t - t0) / 1000) }))
  ok = true
} catch (e) {
  console.error('Demo did not finish:', e.message)
  process.exitCode = 1
} finally {
  if (timer) clearInterval(timer)
  const video = page.video()
  await context.close()
  await browser.close()
  await server.close()
  if (video) {
    await rename(await video.path(), join(OUT, NAME))
    await rm(tmp, { recursive: true, force: true })
    console.log('Saved', join(OUT, NAME))
  }
  if (ok) {
    await writeFile(join(OUT, 'chapters.json'), JSON.stringify(marks, null, 2))
    await writeFile(join(OUT, 'index.html'), player(marks))
    console.log('Saved', join(OUT, 'index.html'))
  }
  const real = errors.filter((m) => !/tile\.openstreetmap|Failed to load resource/.test(m))
  if (real.length) console.log('Page errors:\n ' + real.join('\n '))
}

/** Standalone interactive player: video + clickable chapters and keywords, synced to playback. */
function player(marks) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const chapters = marks.filter((m) => m.kind === 'chapter')
  const steps = marks.filter((m) => m.kind === 'step')
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grab EV Switch · Driver lifecycle demo</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;background:#04261a;color:#fff;font-family:Inter,Segoe UI,system-ui,sans-serif}
  header{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap;padding:18px 28px 10px}
  header b{font-size:22px;color:#7CF0A8}
  header span{opacity:.75}
  main{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;padding:0 28px 28px;max-width:1500px;margin:0 auto}
  .vid{position:relative}
  video{width:100%;border-radius:16px;background:#000;display:block;box-shadow:0 20px 60px #0008}
  .bar{position:relative;height:30px;margin-top:12px;border-radius:8px;background:#ffffff14;cursor:pointer;display:flex;overflow:hidden}
  .bar button{all:unset;cursor:pointer;flex:none;height:100%;display:flex;align-items:center;padding:0 10px;font-size:13px;font-weight:700;color:#ffffffc0;border-right:1px solid #04261a;position:relative;z-index:1;white-space:nowrap;overflow:hidden}
  .bar button.on{color:#06301d}
  .fill{position:absolute;left:0;top:0;bottom:0;background:#7CF0A8;width:0}
  aside{display:flex;flex-direction:column;gap:14px;max-height:calc(100vh - 90px);overflow:auto}
  h2{margin:0;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#7CF0A8}
  ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
  .ch{all:unset;cursor:pointer;display:block;width:100%;padding:10px 12px;border-radius:10px;background:#ffffff0d}
  .ch.on{background:#7CF0A8;color:#06301d}
  .ch small{display:block;font-size:12px;opacity:.7}
  .kw{all:unset;cursor:pointer;display:flex;justify-content:space-between;gap:10px;width:100%;padding:6px 12px;border-radius:99px;font-size:14px;color:#ffffffb0}
  .kw:hover{background:#ffffff14}
  .kw.on{background:#ffffff22;color:#fff;font-weight:700}
  .kw i{font-style:normal;opacity:.5;font-size:12px}
  .now{font-size:34px;font-weight:800;line-height:1.1;min-height:76px}
  .live{display:block;padding:12px;border-radius:12px;border:1px dashed #7CF0A880;font-size:13px;line-height:1.5;opacity:.85}
  .live code{color:#7CF0A8}
  @media (max-width:900px){main{grid-template-columns:1fr}aside{max-height:none}.bar button{font-size:11px;padding:0 6px}}
</style>
</head>
<body>
<header><b>Grab EV Switch</b><span>Driver lifecycle · Acquisition → Onboarding → EV adoption → Retention</span></header>
<main>
  <section class="vid">
    <video id="v" src="${NAME}" controls playsinline preload="metadata"></video>
    <div class="bar" id="bar"><span class="fill" id="fill"></span></div>
  </section>
  <aside>
    <div class="now" id="now">Press play</div>
    <h2>Chapters</h2>
    <ol id="chs">${chapters.map((c, i) => `<li><button class="ch" data-t="${c.t}">${i + 1} · ${esc(c.cap)}<small>${fmt(c.t)}</small></button></li>`).join('')}</ol>
    <h2>Keywords</h2>
    <ol id="kws">${steps.map((s) => `<li><button class="kw" data-t="${s.t}" data-ch="${s.ch}">${esc(s.cap)}<i>${fmt(s.t)}</i></button></li>`).join('')}</ol>
    <p class="live">Live, clickable version of the app: run <code>npm run dev</code> and open <code>/demo</code>. Sample data.</p>
  </aside>
</main>
<script>
  const v = document.getElementById('v'), bar = document.getElementById('bar'), fill = document.getElementById('fill'), now = document.getElementById('now')
  const chs = [...document.querySelectorAll('.ch')], kws = [...document.querySelectorAll('.kw')]
  const chT = chs.map((b) => +b.dataset.t), kwT = kws.map((b) => +b.dataset.t)
  const names = ${JSON.stringify(chapters.map((c) => c.cap))}
  const seek = (t) => { v.currentTime = t; v.play() }
  ;[...chs, ...kws].forEach((b) => (b.onclick = () => seek(+b.dataset.t)))
  // Chapter segments on the progress bar, sized once the video length is known
  const build = () => {
    const d = v.duration || 1
    names.forEach((n, i) => {
      const b = document.createElement('button')
      b.textContent = (i + 1) + ' · ' + n
      b.style.width = (((chT[i + 1] ?? d) - chT[i]) / d) * 100 + '%'
      b.onclick = (e) => { e.stopPropagation(); seek(chT[i]) }
      bar.appendChild(b)
    })
    if (chT[0] > 0) bar.firstElementChild.nextElementSibling.style.marginLeft = (chT[0] / d) * 100 + '%'
  }
  v.addEventListener('loadedmetadata', build, { once: true })
  bar.addEventListener('click', (e) => { const r = bar.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * v.duration) })
  const last = (arr, t) => { let k = -1; arr.forEach((x, i) => { if (x <= t + 0.05) k = i }); return k }
  v.addEventListener('timeupdate', () => {
    const t = v.currentTime
    fill.style.width = (t / (v.duration || 1)) * 100 + '%'
    const c = last(chT, t), k = last(kwT, t)
    chs.forEach((b, i) => b.classList.toggle('on', i === c))
    ;[...bar.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('on', i <= c && t >= chT[i]))
    kws.forEach((b, i) => b.classList.toggle('on', i === k))
    now.textContent = k >= 0 ? kws[k].firstChild.textContent : c >= 0 ? names[c] : 'Grab EV Switch'
    if (k >= 0 && kws[k].scrollIntoViewIfNeeded) kws[k].scrollIntoViewIfNeeded()
  })
</script>
</body>
</html>
`
}
