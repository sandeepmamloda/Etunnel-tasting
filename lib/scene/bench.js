import * as THREE from 'three'
import { createReadout } from './readout'
import { createRealHand, HAND } from './real-hand'
import { scanFrag } from './scan'
import { createShowroom, loadShowroom } from './showroom'
import { PRINTS } from './stories'
import { TALES } from './tales'
import { GAP } from './walk'

// A product page in the homepage's hall: the same bay, light and product. tales.js says what happens there; the hand, the
// infrared light, the dark, the scan picture and the camera, which all of them share, are here.
// A tale's update(p, time) returns
//   light 1 day, 0 dark;  lines  the hall's blue lines;  hand { position, rotation, open } or null;  waits  1 while it opens
//   ir, see, front  infrared strength, how visible the veins are, scan line in cm from the tip;  lamp  a small light { color, power, at }
//   lift, alpha, pick, match, flash  the scan picture: risen and read, seen, picked out, matched, and the moment of that

const { lerp, smoothstep, clamp } = THREE.MathUtils
const STEP = 1.0502 // height of the round step the products stand on
const DAY = new THREE.Color(1, 1, 1)
const DARK = new THREE.Color().setRGB(0.05, 0.06, 0.105) // while the infrared light is on
const BLUE = new THREE.Color().setRGB(0.08, 0.2, 0.66) // the hall in the light of its blue lines
const LINES = new THREE.Color().setRGB(0.16, 0.95, 2.6)
const plain = (m) => m.name.replace(/\.\d+$/, '')

export async function loadBench(product, signal) {
  const picture = (name) => new THREE.TextureLoader().loadAsync(name)
  const shape = fetch(HAND.shape, { signal }).then((r) => {
    if (!r.ok) throw new Error('the hand did not load')
    return r.arrayBuffer()
  })
  const print = PRINTS.includes(product)
  const [hall, data, color, normal, rough, veins, scan, scanVeins] = await Promise.all([
    loadShowroom(signal),
    shape,
    picture(HAND.color),
    picture(HAND.normal),
    picture(HAND.rough),
    picture('/veins.png'),
    picture(print ? '/print.png' : '/hand/scan_photo.webp?v=3'),
    print ? null : picture('/hand/scan_veins.webp?v=3'),
  ])
  return { product, print, hall, data, skin: { color, normal, rough }, veins, scan, scanVeins }
}

/** Splits meshes into what hangs together, and sorts that by `name(middle, size, material)`: { name: [{ geometry, matrix, material }] } */
function sorted(list, name) {
  const out = {}
  const v = new THREE.Vector3()
  for (const { geometry, matrix, material } of list) {
    const pos = geometry.attributes.position
    const index = geometry.index?.array ?? Uint32Array.from({ length: pos.count }, (_, i) => i)
    const up = Int32Array.from({ length: pos.count }, (_, i) => i)
    const root = (i) => {
      while (up[i] !== i) i = up[i] = up[up[i]]
      return i
    }
    const same = new Map() // points in one place belong together, also where the surface has an edge
    for (let i = 0; i < pos.count; i++) {
      const key = `${Math.round(pos.getX(i) * 5e4)} ${Math.round(pos.getY(i) * 5e4)} ${Math.round(pos.getZ(i) * 5e4)}`
      if (same.has(key)) up[root(i)] = root(same.get(key))
      else same.set(key, i)
    }
    for (let i = 0; i < index.length; i += 3) {
      up[root(index[i + 1])] = root(index[i])
      up[root(index[i + 2])] = root(index[i])
    }
    const boxes = new Map()
    for (let i = 0; i < pos.count; i++) {
      const r = root(i)
      if (!boxes.has(r)) boxes.set(r, new THREE.Box3())
      boxes.get(r).expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(matrix))
    }
    const names = new Map([...boxes].map(([r, box]) => [r, name(box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()), plain(material))]))
    const faces = {}
    for (let i = 0; i < index.length; i += 3) (faces[names.get(root(index[i]))] ??= []).push(index[i], index[i + 1], index[i + 2])
    for (const [key, f] of Object.entries(faces)) {
      const g = new THREE.BufferGeometry()
      for (const [a, b] of Object.entries(geometry.attributes)) g.setAttribute(a, b)
      g.setIndex(f)
      ;(out[key] ??= []).push({ geometry: g, matrix, material })
    }
  }
  return out
}

export function createBench(renderer, a) {
  const room = createShowroom(renderer, a.hall)
  const { scene, camera, turners, lamp, keys, back, uTint, uStand, widen, dressed, studio, guests, draw, onTop, isKept, groups, put, shade } = room.parts
  camera.near = 0.02
  const { bays } = a.hall.info
  const bay = bays.findIndex((b) => b.name === a.product)
  const key = keys[bay % 2]
  turners[bay].pivot.clear() // the tale has its own
  turners[bay].under.clear()
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy())

  // --- what is added to the hall. Layer 1 is drawn again and again while the page rests
  const guest = new THREE.Group()
  scene.add(guest)
  guests.push(guest)
  a.veins.wrapS = a.veins.wrapT = THREE.RepeatWrapping
  const { mesh: hand, u: skin, open, contact } = createRealHand(a.data, a.skin, a.veins, sharp)
  hand.scale.setScalar(0.01)
  hand.rotation.order = 'YXZ'
  guest.add(hand)
  const glow = new THREE.PointLight(0xffffff, 0, 0.14, 2)
  guest.add(glow)
  const spot = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d')
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    for (const [at, light] of [[0, 1], [0.2, 0.95], [0.27, 0.34], [0.55, 0.09], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${light})`)
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c.canvas)
  })()

  const dims = [] // things of a bright colour, which would shine in the dark: { material, day, night }
  const [tint, light] = [new THREE.Color(), new THREE.Color()]
  const placed = [] // the products and what belongs to them
  const kit = {
    group: guest,
    print: a.scan.image,
    contact: (rotation, normal) => contact(rotation, normal).multiplyScalar(0.01),
    /** The product's parts by name; add(frame) puts one into the scene, with `frame` as its own origin. swap: materials by name;
     *  only: for which parts they are swapped */
    sort(name, swap = {}, only, from = 'goods') {
      const parts = sorted(groups[`${from} ${bay}`], name)
      return Object.fromEntries(
        Object.entries(parts).map(([part, list]) => [
          part,
          {
            add(frame) {
              const g = put(guest, list, frame?.clone().invert(), (m) => (plain(m) === 'Status lamp' ? lamp : ((!only || only(part)) && swap[plain(m)]) || null))
              placed.push(g)
              const holder = new THREE.Group() // moves without losing its frame
              guest.add(holder)
              holder.add(g)
              frame?.decompose(holder.position, holder.quaternion, new THREE.Vector3())
              return holder
            },
          },
        ]),
      )
    },
    shade(x0, z0, x1, z1) {
      const m = shade(x0, z0, x1, z1, 0.0012)
      guest.add(m)
      return m
    },
    status: (from, to, k, day) => lamp.color.lerpColors(from, to, k).multiplyScalar(lerp(0.35 + 0.65 * k, 1, day)),
    /** For a picture drawn in screens.js, on a mesh from Blender */
    screen(texture) {
      texture.flipY = false
      const lit = new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color(1.15, 1.15, 1.2), side: THREE.DoubleSide })
      dims.push({ material: lit, day: lit.color.clone(), night: 0.42 })
      return lit
    },
    /** The laptop beside a product; moved by `by` from its place on the homepage */
    laptop(texture, by) {
      const g = put(guest, groups.laptop, new THREE.Matrix4().fromArray(a.hall.info.pc))
      placed.push(g)
      const own = new Map()
      g.traverse((o) => {
        if (!o.isMesh) return
        if (!own.has(o.material)) own.set(o.material, o.material.clone())
        o.material = own.get(o.material)
      })
      for (const m of own.values()) dims.push({ material: m, day: m.color.clone(), night: 0.1 })
      const [o, u, v] = bays[1].screen.map((p) => new THREE.Vector3(...p))
      const face = new THREE.BufferGeometry()
      const n = u.clone().cross(v).normalize().multiplyScalar(0.0006)
      const at = [o, o.clone().add(u), o.clone().add(u).add(v), o.clone().add(v)].flatMap((p) => p.add(n).toArray())
      face.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
      face.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
      face.setIndex([0, 1, 2, 0, 2, 3])
      const lit = new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color(1.15, 1.15, 1.2), side: THREE.DoubleSide })
      dims.push({ material: lit, day: lit.color.clone(), night: 0.5 })
      const holder = new THREE.Group().add(g, new THREE.Mesh(face, lit))
      g.add(shade(-0.16, -0.163, 0.16, 0.111, 0.0012))
      holder.position.copy(by)
      holder.position.y -= a.hall.info.pc[13]
      guest.add(holder)
    },
    /** Infrared lamps on both walls of a slot, wherever those are. Returns what sets their strength */
    lamps(height, places, of) {
      const material = new THREE.MeshBasicMaterial({ map: spot, color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      const all = new THREE.Group()
      const disc = new THREE.PlaneGeometry(0.0125, 0.0125)
      guest.updateMatrixWorld(true)
      const walls = guest.children.filter((o) => o.isGroup)
      const ray = new THREE.Raycaster()
      const ahead = new THREE.Vector3()
      for (const side of [-1, 1])
        for (const x of places) {
          ray.set(new THREE.Vector3(x / 1000, height, 0), new THREE.Vector3(0, 0, side))
          const hit = ray.intersectObjects(walls, true)[0]
          if (!hit || hit.distance > 0.04) continue
          const n = hit.normal.clone().transformDirection(hit.object.matrixWorld)
          if (n.z * side > 0) n.negate()
          const m = new THREE.Mesh(disc, material)
          m.position.copy(hit.point).addScaledVector(n, 0.0005)
          m.lookAt(ahead.copy(m.position).add(n))
          all.add(m)
        }
      ;(of?.() ?? guest).add(all)
      return (strength) => {
        material.color.setRGB(3.4, 0.24, 0.1).multiplyScalar(strength)
        all.visible = strength > 0.003
      }
    },
  }
  const tale = TALES[a.product](kit)
  /** Puts the middle of what stands on the round step over the step's own, and returns how far things reach from there */
  function settle() {
    const v = new THREE.Vector3()
    const all = [] // x and z of points, at the moments when things rest there
    for (const p of [0, 0.2, 0.5, 1]) {
      tale.update(p, 0)
      guest.updateMatrixWorld(true)
      for (const g of placed) {
        const seen = []
        let low = Infinity
        g.traverse((o) => {
          const at = o.geometry?.attributes.position
          for (let i = 0; at && i < at.count; i += 3) {
            v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld)
            low = Math.min(low, v.y)
            seen.push([v.x, v.z])
          }
        })
        if (low < STEP + 0.035) for (const at of seen) all.push(at)
      }
    }
    // The middle of the smallest circle round them: steps towards the farthest point, shorter and shorter
    let [x, z] = [bay * GAP, 0]
    const farthest = () => all.reduce((a, b) => (Math.hypot(a[0] - x, a[1] - z) > Math.hypot(b[0] - x, b[1] - z) ? a : b))
    for (let i = 1; i < 120; i++) {
      const [a, b] = farthest()
      x += (a - x) / (i + 1)
      z += (b - z) / (i + 1)
    }
    const [a, b] = farthest()
    guest.position.x -= x - bay * GAP
    guest.position.z -= z
    return Math.hypot(a - x, b - z)
  }
  guest.position.set(bay * GAP + tale.place[0], STEP, tale.place[1])
  guest.traverse((o) => o.layers.enable(1))
  widen(bay, settle() + 0.022)

  // What the scanner sees, on a pane above it. Drawn last, straight to the screen
  const pane = a.print ? createReadout(a.scan, true, 1) : createReadout(a.scan, false, 1, scanFrag)
  if (a.scanVeins) {
    pane.u.tVeins = { value: a.scanVeins }
    a.scanVeins.anisotropy = 4
  }
  pane.mesh.material.toneMapped = false
  const overlay = new THREE.Scene().add(pane.mesh)
  const from = tale.pane.from.clone().multiplyScalar(tale.unit).add(guest.position)
  const [to, toTall] = [tale.pane.at, tale.pane.tallAt ?? tale.pane.at].map((v) => v.clone().multiplyScalar(tale.unit).add(guest.position))
  const FLAT = new THREE.Quaternion()

  // --- light
  const strips = []
  scene.traverse((o) => {
    const m = o.material
    if (m?.isMeshBasicMaterial && !m.map && !m.transparent && o.parent?.parent === scene && !strips.some((s) => s.m === m)) strips.push({ m, day: m.color.clone() })
  })
  const shiny = [...dressed.values()].filter((m) => m.envMap === studio)
  const warm = { key: key.intensity, back: back.intensity, color: back.color.clone(), env: scene.environmentIntensity }
  const blue = new THREE.Color().setRGB(0.22, 0.5, 1)

  const shots = tale.shots.map(([t, p, q]) => [t, new THREE.Vector3(...p), new THREE.Vector3(...q)])
  const pos = new THREE.Vector3()
  const aim = new THREE.Vector3()
  let [width, height, portrait] = [1, 1, false]
  let time = 0

  function lights(s) {
    const [lines, flash] = [s.lines, s.flash]
    tint.copy(DARK).lerp(BLUE, lines * (1 + flash * 0.25)).lerp(DAY, s.light)
    uTint.value.copy(tint)
    uStand.value.setX(1).setY((1 - s.light) * 0.1) // a paler stone than on the homepage: the product stands out from it, also in the dark
    for (const { m, day } of strips) m.color.copy(LINES).multiplyScalar(lines * (1 + flash * 0.8)).lerp(day, s.light)
    const some = lerp(0.24 + lines * 0.2, 1, s.light) // what is left for the product and the hand
    for (const m of shiny) m.envMapIntensity = 0.85 * some
    scene.environmentIntensity = warm.env * some
    for (const k of keys) {
      k.intensity = warm.key * lerp(0.045 + lines * 0.11, 1, s.light)
      k.color.setRGB(1, 0.88, 0.74).lerp(blue, (1 - s.light) * (0.35 + 0.6 * lines))
    }
    back.intensity = lerp(1.1 + lines * 1.6, warm.back, s.light)
    back.color.copy(blue).lerp(warm.color, s.light)
    for (const { material, day, night } of dims) material.color.copy(day).multiplyScalar(lerp(night, 1, s.light))
    glow.intensity = (s.lamp?.power ?? 0) * 0.0011
    if (s.lamp) {
      glow.color.copy(light.set(s.lamp.color))
      glow.position.copy(s.lamp.at).y += 0.022
    }
    skin.uIR.value = (s.ir ?? 0) * 0.62
    skin.uSee.value = s.see ?? 0
    skin.uFront.value = s.front ?? -2
  }

  /** Whether there is something new to draw. While the hand is in the picture there is: it is never quite still */
  function move(f) {
    if (!f.calm) time += f.dt
    return !f.calm
  }

  function shoot(p, s, mouse) {
    let i = 0
    while (i < shots.length - 2 && p > shots[i + 1][0]) i++
    const k = smoothstep(p, shots[i][0], shots[i + 1][0])
    pos.lerpVectors(shots[i][1], shots[i + 1][1], k)
    aim.lerpVectors(shots[i][2], shots[i + 1][2], k)
    const over = portrait ? s.waits : 0 // a tall screen is too narrow for hand and product: look over to the hand while the finger opens
    pos.x += over * 3
    aim.x += over * 3
    pos.sub(aim).multiplyScalar(portrait ? 1.62 + over * 0.3 : 1.08)
    pos.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -mouse.x * 0.1)
    pos.y += mouse.y * 0.5
    camera.position.copy(pos).add(aim).multiplyScalar(tale.unit).add(guest.position)
    aim.multiplyScalar(tale.unit).add(guest.position)
    camera.fov = portrait ? 44 : 34
    camera.lookAt(aim)
    // Leave room for the text: beside the product on wide screens, below it on tall ones
    camera.setViewOffset(width, height, portrait ? -0.1 * width : -0.19 * width, portrait ? 0.2 * height : 0, width, height)
    camera.updateMatrixWorld()
  }

  function render({ progress: p, resting, mouse = { x: 0, y: 0 } }) {
    const s = tale.update(p, time)
    lights(s)
    hand.visible = !!s.hand
    if (s.hand) {
      hand.position.copy(s.hand.position)
      hand.rotation.copy(s.hand.rotation)
      open(s.hand.open)
    }
    if (s.light > 0.02) {
      key.shadow.needsUpdate = true
      renderer.shadowMap.needsUpdate = true
    }
    shoot(p, s, mouse)
    skin.uSunDir.value.copy(key.position).sub(guest.position).normalize().transformDirection(camera.matrixWorldInverse)
    skin.uSun.value.copy(key.color).multiplyScalar(key.intensity / 28) // it hangs 5 m away
    if (resting && isKept(bay)) onTop()
    else draw({ resting }, bay, 1, aim)

    const seen = s.alpha * smoothstep(s.lift, 0.04, 0.2)
    pane.mesh.visible = seen > 0.01
    if (pane.mesh.visible) {
      // The pane rises out of the scanner while the picture is read in, line by line
      const up = smoothstep(s.lift, 0, 0.75)
      pane.mesh.position.lerpVectors(from, portrait ? toTall : to, up)
      pane.mesh.position.y += Math.sin(time * 0.9) * 0.03 * up * tale.unit
      pane.mesh.scale.setScalar(tale.unit * lerp(0.35, portrait ? tale.pane.tall : tale.pane.size, up))
      pane.mesh.quaternion.slerpQuaternions(FLAT, camera.quaternion, 0.35 + 0.57 * up)
      pane.u.uAlpha.value = seen
      pane.u.uRead.value = clamp(s.read ?? (s.lift - 0.08) / 0.92, 0, 1)
      pane.u.uPick.value = s.pick
      pane.u.uMatch.value = smoothstep(s.match, 0.5, 1) * (0.6 + s.flash * 0.4)
      pane.u.uTime.value = time
      renderer.autoClear = false
      renderer.render(overlay, camera)
      renderer.autoClear = true
    }
    return 0 // a dark hall: the page's text is white
  }

  function resize(w, h, dpr) {
    ;[width, height, portrait] = [w, h, w / h < 0.9]
    room.resize(w, h, dpr)
  }

  async function prepare() {
    for (const t of [...Object.values(room.parts.textures), ...Object.values(a.skin), a.veins, a.scan, a.scanVeins]) if (t) renderer.initTexture(t)
    await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(overlay, camera)])
    for (const p of [1, 0.75, 0.45, 0]) {
      render({ progress: p, resting: false })
      await new Promise((r) => setTimeout(r))
    }
  }
  /** Milliseconds that a picture on the way takes, at the size of the last resize */
  function cost() {
    const gl = renderer.getContext()
    const pixel = new Uint8Array(4)
    const times = []
    for (let i = 0; i < 6; i++) {
      const t = performance.now()
      render({ progress: 0.12 + i * 0.01, resting: false })
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel) // waits until it is done
      if (i > 1) times.push(performance.now() - t)
    }
    return times.sort((x, y) => x - y)[1]
  }
  return { render, move, cost, resize, prepare, simplify: room.simplify, still: true, follow: 9, parts: { hand, camera } }
}
