import Lenis from 'lenis'
import * as THREE from 'three'

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** Loads what a product's page shows; returns what builds it once there is a renderer */
async function productStage(product, signal) {
  const [{ createStage }, { PRINTS, STORIES }] = await Promise.all([import('./stage'), import('./stories')])
  const image = (name) => new THREE.TextureLoader().loadAsync('/' + name)
  const binary = (name) =>
    fetch('/' + name, { signal }).then((r) => {
      if (!r.ok) throw new Error(name + ' did not load')
      return r.arrayBuffer()
    })
  const prints = PRINTS.includes(product)
  const [handData, rig, color, normal, rough, veins, picture, mesh, plants, walkers, people, sky, skyNight, wall, wallN, floor, layers, day, sun, night, ground] = await Promise.all([
    binary('hand/hand.bin'),
    binary('hand/finger.bin'),
    image('hand/skin.jpg'),
    image('hand/skin_n.jpg'),
    image('hand/skin_r.jpg'),
    image('veins.png'),
    image(prints ? 'print.png' : 'finger.png'),
    binary('hall/hall.bin'),
    binary('hall/plants.bin'),
    binary('hall/people.bin'),
    image('hall/people.webp'),
    image('hall/sky.jpg'),
    image('hall/sky_night.jpg'),
    image('env/wall.jpg'),
    image('env/wall_n.jpg'),
    image('env/floor.jpg'),
    image('hall/layers.jpg'),
    image('hall/day.jpg'),
    image('hall/sun.jpg'),
    image('hall/night.jpg'),
    image('hall/ground.jpg'),
  ])
  const story = STORIES[product](prints ? picture.image : null)
  return (renderer) => createStage(renderer, handData, rig, veins, { color, normal, rough }, { mesh, plants, walkers, people, sky, skyNight, wall, wallN, floor, layers, day, sun, night, ground }, story, picture)
}

/** Products whose pages show the homepage's hall. One that is not named here gets the older hall of stage.js */
export const IN_HALL = ['st-100v', 'pl-101v', 'sw-100v', 'cw-100v', 'sc-100p', 'cc-100', 'cr-100', 'iv-100m']

/** Runs one story in `host`, driven by the page's scroll, until `signal` aborts */
export async function run(host, product, signal, meterClass) {
  const root = document.documentElement
  const main = document.querySelector('#story')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const debug = new URLSearchParams(location.search).has('debug')
  // Each block of text sits at a fixed point of the story and fades by its place on screen
  const sections = [...main.querySelectorAll('[data-panel]')]
  // A page can show a part of a product's tale, with other sections above and below it: from and to say which part
  const from = Number(main.dataset.from ?? 0)
  const to = Number(main.dataset.to ?? 1)
  const stops = sections.map((el) => from + Number(el.style.getPropertyValue('--at')) * (to - from))
  const away = () => {
    const { top, bottom } = main.getBoundingClientRect()
    return bottom < 60 || top > 60 // the header is over an ordinary section
  }
  function updatePanels() {
    for (const el of sections) {
      const c = el.getBoundingClientRect().top / innerHeight // 0 = centred
      const near = clamp(2 - Math.abs(c) * 4.4)
      el.style.opacity = near.toFixed(3)
      el.style.visibility = near > 0 ? 'visible' : 'hidden'
    }
  }
  // Pinning the text changed the layout, so a link such as /#products has to land again
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  // The page can be scrolled while the scene still loads
  const early = () => {
    updatePanels()
    root.classList.toggle('reading', away())
  }
  early()
  addEventListener('scroll', early, { signal, passive: true })

  // The showroom of /biometric/ has a building of its own; both sides load only what they show
  const inHall = !product || IN_HALL.includes(product)
  const load = !inHall ? productStage(product, signal) : product ? import('./bench').then(async (m) => ((assets) => (renderer) => m.createBench(renderer, assets))(await m.loadBench(product, signal))) : import('./visit').then((m) => ((files) => (renderer) => m.createVisit(renderer, files))(m.loadVisit(signal)))
  const create = await load
  await document.fonts.ready // the screens in the scene use the page font
  if (signal.aborted) return

  // A canvas of its own: a lost WebGL context cannot be used again
  const canvas = host.appendChild(document.createElement('canvas'))
  // No see-through canvas for the hall: soft edges would let the page shine through
  const context = !inHall ? null : canvas.getContext('webgl2', { alpha: false, antialias: !!product, depth: true, stencil: false, powerPreference: 'high-performance' })
  const renderer = new THREE.WebGLRenderer({ canvas, ...(context && { context }), antialias: inHall, powerPreference: 'high-performance' })
  const stage = create(renderer)
  if (debug) window.__stage = stage
  let raf = 0
  let meter = null
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(raf)
    meter?.remove()
    canvas.remove()
    renderer.dispose()
    renderer.forceContextLoss() // frees everything on the graphics card
  })

  // Where nothing moves by itself (stage.still) there are two sizes: a light one on the way, and a very sharp one as
  // soon as the camera stands. Of that one only the product
  // is drawn again and again, on top of a picture of the hall
  const { still = false } = stage
  // A browser's own zoom (Ctrl and +) changes the pixels in a CSS pixel, not those of the window: it always gets all of them
  const touch = matchMedia('(pointer: coarse)').matches
  const pixels = (x) => innerWidth * innerHeight * x * x
  const fine = () => {
    const x = devicePixelRatio || 1
    return still && !touch && pixels(x) < 3.8e6 ? x : Math.min(x, 2)
  }
  const floor = () => (pixels(screen) < 2.4e6 ? screen : Math.max(1, screen * 0.75)) // a slow device goes no lower than this at rest
  let screen = fine()
  let rest = Math.max(screen, 1.25)
  let most = still ? Math.min(screen, 1.25) : 0 // the size on the way goes up to this while the device keeps up
  let dpr = still ? 0.85 : Math.min(devicePixelRatio || 1, 1.25)
  let resting = still
  let drawn = false // the picture on the screen is the one that belongs there
  const resize = () => {
    const now = fine()
    if (still && now !== screen) {
      for (const k = now / screen; screen !== now; screen = now) [rest, dpr, most] = [rest * k, dpr * k, most * k]
    }
    stage.resize(innerWidth, innerHeight, resting && !stage.adds ? rest : dpr, screen) // pictures that add up need no larger one at rest
    drawn = false
  }
  resize()

  // Even steps look smooth, not many: pictures come at every 1st, 2nd or 3rd beat of the screen, whichever this device
  // can always keep, and at a size that fits into that time
  let beat = 1 / 60 // seconds between two beats of the screen
  let every = 1
  async function listen() {
    const ticks = []
    await new Promise((done) => {
      const tick = (t) => (ticks.push(t) < 14 && !signal.aborted ? requestAnimationFrame(tick) : done())
      requestAnimationFrame(tick)
    })
    const gaps = ticks.slice(1).map((t, i) => t - ticks[i]).sort((a, b) => a - b)
    beat = clamp(gaps[stage.adds ? 2 : gaps.length >> 1] / 1000, 1 / 240, 1 / 30) // the building's files are being unpacked meanwhile: some beats are missing
  }
  let beats = 0
  let tick = 0
  let before = 0
  /** Counts the beats; says whether it is time for the next picture */
  function due(now) {
    const gap = (now - tick) / 1000
    tick = now
    if (stage.adds && gap > 0.004 && gap < 0.8 * beat && Math.abs(gap - before) < 0.1 * gap) {
      every = Math.max(1, Math.round((every * beat) / gap)) // the screen is faster than it seemed
      beat = gap
    }
    before = gap
    beats += Math.max(1, Math.round(gap / beat)) // in time, because a busy browser leaves beats out
    if (still && beats < every) return false
    beats = 0
    return true
  }
  /** ms: what a picture at the present size takes. Picks a size, and every how many beats a picture comes */
  function fit(ms) {
    const low = 0.6 * Math.max(1, screen)
    if (stage.adds) {
      // More than half of the work is the same for every size, and the page around the picture takes a quarter of the time.
      // Better fewer pictures at an even pace than many that come late
      const size = (n) => dpr * Math.sqrt(Math.max(0, (n * beat * 740) / ms - 0.6) / 0.4)
      for (every = 1; size(every) < low && (every + 1) * beat < 0.036; ) every++
      dpr = clamp(size(every), low, most)
    } else {
      const room = (n) => n * beat * 1000 * 0.72 // the page around the picture needs time as well
      if (ms > room(1)) every = Math.max(1, Math.floor(1 / beat / 45))
      dpr = clamp(dpr * Math.sqrt(room(every) / ms), low, most)
    }
    if (debug) console.log(`screen ${(1 / beat).toFixed(0)} Hz, ${ms.toFixed(1)} ms at 0.85x: every ${every}, ${dpr.toFixed(2)}x`)
    if (dpr < 0.8 * Math.max(1, screen)) rest = floor() // a slow device: no need to try the largest size first
  }
  const lates = [] // for each of the last pictures: whether it came late
  let steady = false
  if (debug) window.__steady = (n) => ((steady = true), n && (every = n))
  /** Follows what the device really does. gap: seconds since the last picture. Pictures that add up can change their size
   *  at any moment without anyone seeing it */
  function pace(gap) {
    if (steady || gap > 0.25) return // not slow, only held up by something else
    lates.push(gap > (every + 0.5) * beat)
    if (lates.length > 30) lates.shift()
    if (lates.filter(Boolean).length < 12) return // a few hitches have nothing to do with the size
    lates.length = 0
    const low = 0.6 * Math.max(1, screen)
    if (dpr > low) dpr = Math.max(low, dpr * 0.86)
    else if ((every + 1) * beat < 0.036) [every, dpr] = [every + 1, Math.min(most, 0.85 * screen)] // more time for each: a larger size again
    else stage.simplify() // the floor stops reflecting
    stage.resize(innerWidth, innerHeight, dpr, screen)
  }
  function measure() {
    resting = false
    resize()
    fit(stage.cost())
    resting = true
  }
  if (stage.film) {
    // /biometric/ builds its house first, while the rest still loads
    await listen()
    if (signal.aborted) return
    let visit = null
    const came = await stage.open({
      signal,
      due,
      pace,
      size() {
        resting = false
        resize()
        fit(stage.film.cost())
        resize()
      },
      /** Finds the size for the visit; the film goes on with its own */
      warm(again) {
        const film = [dpr, every]
        dpr = 0.85 * screen
        measure()
        visit = [dpr, every]
        ;[dpr, every] = film
        stage.resize(innerWidth, innerHeight, dpr, screen)
        if (!again) return
        again()
        fit(stage.film.cost()) // now that everything is there
        stage.resize(innerWidth, innerHeight, dpr, screen)
      },
    })
    if (visit) [dpr, every] = visit
    if (!came) return
  } else {
    await stage.prepare()
    if (signal.aborted) return
    if (still) {
      await listen()
      if (signal.aborted) return
      measure()
    }
  }
  addEventListener('resize', resize, { signal })
  resize()

  // Smooth scrolling. It moves in step with the pictures, so that text and scene go together
  const lenis = new Lenis({ lerp: 0.085, anchors: true, stopInertiaOnNavigate: true })
  signal.addEventListener('abort', () => lenis.destroy())
  if (debug) window.__lenis = lenis

  const scrollProgress = () => {
    const { top, bottom } = main.getBoundingClientRect()
    // A stage may go on a little (beyond) while the next section of the page covers it
    return from + clamp(-top / Math.max(1, main.offsetHeight - innerHeight)) * (to - from) + (stage.beyond ?? 0) * clamp(1 - bottom / innerHeight)
  }
  let grip = null
  const target = { x: 0, y: 0 }
  const mouse = { x: 0, y: 0 }
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch' || grip) return // a product in the hand turns, the hall stands
      const [x, y] = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]
      // A hand that only trembles does not take the sharp picture away
      if (still && resting && Math.hypot(x - target.x, y - target.y) < 0.015) return
      Object.assign(target, { x, y })
    },
    { signal },
  )

  // The product in front can be taken by hand. A finger that moves up or down scrolls the page as always
  const { hands } = stage
  if (hands) {
    const on = (e) => !e.target.closest?.('a, button, header') && hands.hit(e.clientX / innerWidth, e.clientY / innerHeight)
    const let_go = (e) => {
      if (!grip || e.pointerId !== grip.id) return
      hands.release(e.type === 'pointerup' && grip.far < 6)
      grip = null
      root.classList.remove('gripped')
    }
    addEventListener(
      'pointerdown',
      (e) => {
        if (grip || e.button || !on(e)) return
        grip = { id: e.pointerId, at: hands.at(), x: e.clientX, y: e.clientY, far: 0 }
        hands.hold()
        root.classList.add('gripped')
      },
      { signal },
    )
    addEventListener(
      'pointermove',
      (e) => {
        if (!grip) {
          if (e.pointerType !== 'touch') root.classList.toggle('grip', on(e))
          return
        }
        if (e.pointerId !== grip.id) return
        const [x, y] = [e.clientX - grip.x, e.clientY - grip.y]
        grip.far += Math.abs(x) + Math.abs(y)
        const k = 5 / Math.min(innerWidth, 900) // radians for each pixel
        hands.drag(x * k, e.pointerType === 'touch' ? 0 : y * k * 0.7)
        Object.assign(grip, { x: e.clientX, y: e.clientY })
        if (grip.far > 6) root.classList.add('turned') // no hint any more
      },
      { signal },
    )
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, let_go, { signal })
    addEventListener('selectstart', (e) => grip && e.preventDefault(), { signal })
    signal.addEventListener('abort', () => root.classList.remove('grip', 'gripped', 'at-product', 'turned'))
  }

  let shown = -1
  let leaning = false // the camera follows the cursor
  let since = 0
  let progress = stage.film?.played ? 0 : scrollProgress() // after the film the camera stands at the beginning
  let speed = 0
  let time = 0
  let last = performance.now()

  // Resolution drops if the device cannot hold the frame rate. A stage may ask to stay sharper than that
  const { slow = 45, least = 0.6, patience = 1, follow = 8 } = stage
  let late = 0
  let sum = 0
  let count = 0
  let fps = 0
  if (debug) {
    window.__sharp = (x) => ((dpr = x), (late = -1e9), resize())
    meter = document.body.appendChild(document.createElement('output'))
    meter.className = meterClass
  }

  // Pinching only stretches what is there. So the canvas goes over the part that is seen and draws that part anew: at once
  // in the light size, a little larger than the view so that no edge shows, and exactly and sharp once the fingers rest
  const eye = still && stage.zoom ? window.visualViewport : null
  let looked = ''
  function look(exact) {
    const s = eye.scale
    const more = exact || s < 1.01 ? 0 : 0.12
    const box = (at, size, all) => {
      const from = clamp((at - size * more) / all)
      return [from, clamp((at + size * (1 + more)) / all) - from]
    }
    const [[x, w], [y, h]] = s < 1.01 ? [[0, 1], [0, 1]] : [box(eye.offsetLeft, eye.width, innerWidth), box(eye.offsetTop, eye.height, innerHeight)]
    stage.zoom({ x, y, w, h })
    Object.assign(canvas.style, w === 1 && h === 1 ? { position: '', left: '', top: '', width: '', height: '' } : { position: 'absolute', left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' })
    drawn = false
  }

  function frame(now) {
    raf = requestAnimationFrame(frame)
    if (!due(now)) return
    lenis.raf(now)
    const raw = (now - last) / 1000
    last = now
    if (raw > 0.5) return // tab was in the background
    // Where other sections cover the scene there is nothing to draw
    const { top, bottom } = main.getBoundingClientRect()
    root.classList.toggle('reading', away())
    if (bottom <= 0 || top >= innerHeight * 1.2) {
      drawn = false
      return
    }
    const dt = Math.min(raw, 0.05)

    // The first pictures of the hall at rest are heavy, and only those
    const counts = drawn && !(resting && now - since < 500)
    if (counts) sum += raw
    if (stage.adds && drawn) pace(raw)
    if (still && counts && ++count === 24) {
      fps = count / sum
      if (stage.adds) {
        // pace() has done it
      } else if (resting) {
        late = fps < 0.8 / (every * beat) ? late + 1 : 0
        if (late > 1 && rest > floor()) {
          late = 0
          rest = Math.max(floor(), rest * 0.88)
          resize()
        }
      } else {
        // Too slow all the same: smaller from the next time on, for a change of size on the way would show
        late = fps < 0.8 / (every * beat) ? late + 1 : 0
        if (late > 2) {
          late = 0
          const low = 0.6 * Math.max(1, screen)
          if (dpr > low) dpr = Math.max(low, dpr * 0.88)
          else if (fps < 26 && !leaning) stage.simplify() // the floor stops reflecting
        }
      }
      sum = count = 0
      if (meter) meter.textContent = `${fps.toFixed(0)} fps · ${dpr.toFixed(2)}x` + (stage.adds ? `, every ${every}` : `, ${rest.toFixed(2)}x at rest`)
    } else if (!still && drawn && ++count === 60) {
      fps = count / sum
      late = fps < slow && time > 2 ? late + 1 : 0
      if (late < patience) {
        // fast enough, or only a hitch
      } else if (dpr <= Math.max(0.85, least) && stage.simplify()) {
        // the floor stops reflecting; measure again before touching the resolution
      } else if (dpr > least) {
        dpr = Math.max(least, dpr * 0.8)
        resize()
      }
      sum = count = 0
      if (meter) meter.textContent = `${fps.toFixed(0)} fps · ${dpr.toFixed(2)}x`
    }

    const goal = scrollProgress()
    if (reduced.matches) {
      // No travel: one still picture per block of text
      progress = stops.reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a))
      time = 2
      speed = 0
    } else {
      time += dt
      const before = progress
      progress += (goal - progress) * (1 - Math.exp(-dt * follow))
      if (Math.abs(goal - progress) < 1e-5) progress = goal
      const v = clamp(Math.abs(progress - before) / Math.max(dt, 0.001) / 0.22)
      speed += (v - speed) * (1 - Math.exp(-dt * 6))
      const k = 1 - Math.exp(-dt * (still ? 9 : 5))
      const [x, y] = [mouse.x, mouse.y]
      mouse.x += (target.x - mouse.x) * k
      mouse.y += (target.y - mouse.y) * k
      if (Math.abs(target.x - mouse.x) + Math.abs(target.y - mouse.y) < 2e-3) Object.assign(mouse, target)
      leaning = mouse.x !== x || mouse.y !== y
    }
    updatePanels()
    if (still) {
      const moved = stage.move({ progress, dt, resting: resting || (leaning && progress === shown), calm: reduced.matches })
      if (grip && hands.at() !== grip.at) {
        grip = null // the page went on to another product
        root.classList.remove('gripped')
      }
      if (hands) root.classList.toggle('at-product', hands.at() >= 0)
      const view = eye ? [eye.scale, eye.offsetLeft, eye.offsetTop].map((v) => v.toFixed(2)).join() : ''
      const other = view !== looked
      if (progress !== shown || other || leaning) {
        looked = view
        shown = progress
        since = now
        if (resting) {
          resting = false
          sum = count = 0
          resize()
        }
        if (other) look(false)
      } else if (!resting && now - since > 140) {
        resting = true
        sum = count = 0
        resize()
        if (eye?.scale > 1.01) look(true)
      } else if (drawn && !moved) {
        sum = count = 0 // the picture stays: no work for the graphics card until something moves
        return
      }
    }
    drawn = true
    const light = stage.render({ progress, speed, time, mouse, resting })
    root.classList.toggle('night', light < 0.5)
    root.classList.add('ready')
  }
  removeEventListener('scroll', early)
  raf = requestAnimationFrame(frame)
}
