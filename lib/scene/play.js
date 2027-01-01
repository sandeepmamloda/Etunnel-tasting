import { LONG, REVEALED, STAGES } from './film'

// Shows the film of the construction, until the camera stands in the hall. The page stays where it is meanwhile: who
// wants to scroll already makes the film run faster, and the button or the Escape key leads straight inside.

const LOADS = 0.3 // this much of the line shows the loading, the rest the film
const KEYS = [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home']

/** built: resolves once everything is on the graphics card. size(): picks the size of the pictures, once the shell is
 *  there. due(now): whether it is time for the next one. pace(gap): hears how long it took. warm(): gets the visit ready
 *  in one go; it runs while the finished building stands still. Resolves to false if the visitor leaves the page */
export function play(film, { signal, built, due, pace, size, warm }) {
  const root = document.documentElement
  const el = document.querySelector('[data-hall]')
  const [words, line, skip] = ['[data-stage]', '[data-line]', '[data-skip]'].map((n) => el?.querySelector(n))
  const stop = new AbortController()
  const end = () => stop.abort()
  signal.addEventListener('abort', end, { signal: stop.signal })
  const on = { signal: stop.signal, passive: false }
  const hurry = (e) => {
    if (e.type === 'keydown' && !KEYS.includes(e.key)) return
    if (e.type === 'keydown' && e.target.closest?.('a, button')) return
    if (e.cancelable && !e.ctrlKey) e.preventDefault()
    film.hurry()
  }
  for (const n of ['wheel', 'touchmove', 'keydown']) addEventListener(n, hurry, on)

  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => resolve(false), { signal: stop.signal })
    built.catch((e) => (end(), reject(e)))
    let raf = 0
    let sized = false
    let since = 0
    let settled = 0
    /** The picture of the site comes to where the film begins */
    let arrives = null
    function settle() {
      const { drift } = window.__hall ?? {}
      const still = drift?.effect.target
      if (!still) return
      const scale = getComputedStyle(still).scale
      drift.cancel()
      arrives = still.animate({ scale: [scale, '1'] }, { duration: 600, easing: 'cubic-bezier(0.3, 0, 0.3, 1)', fill: 'forwards' })
    }
    let warmed = false
    let stageNow = -1
    let last = performance.now()
    const finish = () => {
      cancelAnimationFrame(raf)
      end()
      resolve(true)
    }

    /** The hall as a picture while the rest loads, and then the hall itself */
    async function inside() {
      cancelAnimationFrame(raf)
      end()
      root.classList.add('skipped')
      for (const a of [window.__hall?.drift, arrives]) a?.cancel()
      await window.__hall?.show('hall')
      if (words) words.textContent = 'Opening the doors'
      root.classList.remove('ready') // the canvas gives way to the picture below it
      await built
      if (signal.aborted) return resolve(false)
      film.end()
      if (!warmed) warm()
      root.classList.remove('skipped')
      resolve(true)
    }
    const leave = () => inside().catch(reject)
    skip?.addEventListener('click', leave, { signal: stop.signal })
    addEventListener('keydown', (e) => e.key === 'Escape' && leave(), { signal: stop.signal })

    function frame(now) {
      raf = requestAnimationFrame(frame)
      if (!film.ready) {
        last = now
        return
      }
      // Once more than half of the files have come, the others do not take long. The film waits until all of them are on the
      // graphics card: what would hold it up in its first seconds is done by then. Meanwhile the view opens (begin.js)
      const { got = 0, of = 0 } = window.__hall ?? {}
      if (!sized && !film.full && 2 * got > of && now - (since ||= now) < 4000) {
        line?.toggleAttribute('data-waits', true)
        line?.style.setProperty('--done', (LOADS / 2) * (got / of + film.loaded))
        return
      }
      if (!settled) {
        settled = now
        settle()
        return
      }
      if (now - settled < 80) return // the picture has begun to move to its place
      if (!sized) {
        sized = true
        if (window.__hall) window.__hall.line = null
        size()
        last = performance.now()
        return
      }
      if (arrives?.playState === 'running') {
        last = now
        return
      }
      if (!due(now)) return
      const gap = (now - last) / 1000
      last = now
      if (film.full) pace(gap) // before that the loading holds it up now and then
      const more = film.step(Math.min(gap, 0.05))
      film.draw()
      root.classList.add('ready')
      if (film.time > REVEALED + 0.2 && !warmed && film.full) {
        // The building is finished and nothing moves: nobody notices that the next picture takes longer
        warmed = true
        warm()
        film.draw()
        last = performance.now()
      }
      const k = STAGES.findLastIndex(([from]) => film.time >= from)
      if (k !== stageNow && words) words.textContent = STAGES[(stageNow = k)][1]
      line?.style.setProperty('--done', Math.min(1, LOADS + ((1 - LOADS) * film.time) / (LONG - 1)).toFixed(4))
      line?.toggleAttribute('data-waits', film.waiting)
      if (!more) finish()
    }
    raf = requestAnimationFrame(frame)
    signal.addEventListener('abort', () => cancelAnimationFrame(raf))
  })
}
