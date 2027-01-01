/** What /biometric/ does before its first paint: it says which picture stands there while the 3D scene loads, and asks for
 *  the files of the scene. It runs as text while the page is read (components/Hall.jsx), so it may use nothing from
 *  outside itself; where a visitor comes from another page of the site, components/Scene.jsx calls it.
 *  lay: how a view lies in a window (lay.js) */
export function begin(lay) {
  const root = document.documentElement
  const el = document.querySelector('[data-hall]')
  if (!el) return
  // Under `next dev` React takes the scene away and puts it back once: the page opens in the same way all the same
  if (window.__hall?.el === el) return void root.classList.toggle('building', window.__hall.film)
  const { files, draco, pictures } = JSON.parse(el.dataset.hall)
  root.classList.add('webgl')

  // The film of the construction runs once in a visit, and only for those who start at the top and like things to move.
  // Who comes back from a product's page goes straight into the hall. Who loads the page anew at its top sees it again
  let seen = true
  try {
    const left = sessionStorage.getItem('showroom') // where the visitor was when the page closed (visit.js)
    const anew = document.readyState === 'loading' && performance.getEntriesByType('navigation')[0]?.type === 'reload'
    seen = left !== null && !(anew && left < 60)
  } catch {} // no storage: the short way
  const film = !seen && !location.hash && scrollY < 60 && !matchMedia('(prefers-reduced-motion: reduce)').matches
  root.classList.toggle('building', film)
  /** Puts the picture exactly where the camera will draw the same view. Resolves once it is on the page */
  async function show(kind = hall.kind) {
    const [w, h] = [innerWidth, innerHeight]
    const { src, window: [mw, mh], part: [x, y, width] } = pictures[kind].find((p) => w / h >= p.from)
    if (hall.kind) await Object.assign(new Image(), { src }).decode().catch(() => {})
    hall.kind = kind
    const [now, made] = [lay(w, h, kind === 'hall' ? 1 : 0), lay(mw, mh, kind === 'hall' ? 1 : 0)]
    const k = h / now.up / (mh / made.up)
    const img = el.querySelector('img')
    img.src = src
    img.style.width = k * width * mw + 'px'
    img.style.transform = `translate(${w / 2 - now.x - k * (mw / 2 - made.x - x * mw)}px, ${h / 2 - now.y - k * (mh / 2 - made.y - y * mh)}px)`
  }
  if (!window.__hall) addEventListener('resize', () => root.classList.contains('ready') || window.__hall.el?.isConnected && window.__hall.show())
  const hall = (window.__hall = { el, film, show, kind: '', got: 0, of: files.length, line: el.querySelector('[data-line]') })
  el.querySelector('img').fetchPriority = 'high'
  show(film ? 'site' : 'hall')
  // While everything loads, the view of the site opens slowly. It runs beside the page's other work, so nothing holds it up
  if (film) hall.drift = el.firstElementChild.animate({ scale: ['1.1', '1.02'] }, { duration: 8000, easing: 'cubic-bezier(0.2, 0.3, 0.6, 1)', fill: 'forwards' })

  const get = async (url) => {
    try {
      const r = await fetch(url, { priority: 'low' })
      const blob = r.ok ? await r.blob() : null
      hall.got++
      hall.line?.style.setProperty('--done', (0.1 * hall.got) / hall.of) // play.js takes the line over
      return blob
    } catch {
      return null // fetched() in stock.js asks again
    }
  }
  window.__early = Object.fromEntries(files.map((url) => [url, get(url)]))
  for (const url of draco) fetch(url, { priority: 'low' }).catch(() => {}) // its loader finds them in the browser's cache
}
