// The pictures that stand on /biometric/ before its 3D scene is there (FIRST in lib/scene/lay.js), taken from that scene:
//   public/building/site_*.webp   where the film of the construction begins
//   public/building/hall_*.webp   the opening view inside, for a second visit and for those who want no motion
// Run it again when one of the two views changes, while the website runs, and then raise ?v= in lib/scene/stock.js:
//   node tools/building/first.mjs [http://localhost:3000] [port]
// port: of a Chrome that is open for debugging already; without it the tool opens one of its own (CHROME=... if Chrome is
// not in its usual place)
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { FIRST } from '../../lib/scene/lay.js'

const [site = 'http://localhost:3000', given] = process.argv.slice(2)
const to = join(import.meta.dirname, '..', '..', 'public', 'building')
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// A browser of its own, with an empty profile
const profile = given ? null : mkdtempSync(join(tmpdir(), 'showroom-'))
const chrome = given ? null : spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--ignore-gpu-blocklist', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' })
let port = given
let tab = null
async function tidy() {
  if (tab && given) await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`).catch(() => {})
  chrome?.kill()
  if (!profile) return
  await sleep(600)
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
const limit = setTimeout(async () => {
  console.log('took too long: stopped')
  await tidy()
  process.exit(1)
}, 120000)

/** Runs in the page: draws one of the two views in a window of this size, and hands the picture over */
async function take({ kind, window: [w, h], part: [x, y, pw, ph], wide }) {
  const { film, parts, resize, zoom, move, render } = window.__stage
  film.step = () => true // the film stands still
  resize(w, h, 1)
  zoom({ x, y, w: pw, h: ph })
  const size = [wide, Math.round((wide / (pw * w)) * ph * h)]
  parts.renderer.setPixelRatio(1)
  parts.renderer.setSize(...size, false)
  parts.smooth.size(...size, 1)
  parts.building.fine(1)
  // Pictures that add up (lib/scene/smooth.js) make the edges fine
  const draw = (times) => {
    if (kind === 'site') {
      film.again()
      film.set(0)
      while (times--) film.draw()
    } else {
      film.done()
      move({ progress: 0, dt: 0.016 })
      while (times--) render({ progress: 0, resting: true })
    }
  }
  draw(1)
  await new Promise((r) => setTimeout(r, 300))
  parts.smooth.forget()
  draw(40)
  const blob = await new Promise((r) => parts.renderer.domElement.toBlob(r, 'image/webp', 0.98))
  return new Promise((r) => {
    const f = new FileReader()
    f.onload = () => r(f.result.split(',')[1])
    f.readAsDataURL(blob)
  })
}

try {
  if (!given) {
    const told = join(profile, 'DevToolsActivePort')
    for (let i = 0; i < 80 && !existsSync(told); i++) await sleep(250)
    port = readFileSync(told, 'utf8').split('\n')[0]
  }
  tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const socket = new WebSocket(tab.webSocketDebuggerUrl)
  await new Promise((r) => (socket.onopen = r))
  const waiting = new Map()
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    waiting.get(m.id)?.(m.result)
    waiting.delete(m.id)
  }
  let id = 0
  const send = (method, params) =>
    new Promise((done) => {
      waiting.set(++id, done)
      socket.send(JSON.stringify({ id, method, params }))
    })
  const ask = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
  await send('Network.setCacheDisabled', { cacheDisabled: true })
  await send('Page.navigate', { url: site + '/biometric/?debug' })
  for (let i = 0; !(await ask('!!window.__stage?.parts.have.ready').catch(() => false)); i++) {
    if (i > 240) throw new Error('the scene did not load')
    await sleep(250)
  }
  for (const [kind, list] of Object.entries(FIRST))
    for (const shot of list) {
      const data = await ask(`(${take})(${JSON.stringify({ ...shot, kind })})`)
      const file = join(to, shot.name + '.webp')
      await sharp(Buffer.from(data, 'base64')).webp({ quality: kind === 'site' ? 88 : 80, effort: 6, smartSubsample: true }).toFile(file)
      console.log(shot.name.padEnd(10), (statSync(file).size / 1000).toFixed(0), 'kB')
    }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  clearTimeout(limit)
  await tidy()
}
process.exit()
