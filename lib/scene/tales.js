import * as THREE from 'three'
import { createBlocks, createFace, createPhone } from './models'
import { enrollScreen, kioskScreen, pcScreen } from './screens'
import { bump, line, reach, VEIN_SHOTS } from './stories'

// What happens on each product's page, with the homepage's products. The moments are those of stories.js; what moves are
// the parts of the real products. Lengths of things are metres, y up, with the middle of the round step as the origin.
//   unit      metres in one step of `shots` ([progress, camera, what it looks at]);  mid  where their origin lies
//   pane      { at, size, tall }  the scan picture: its middle in units (tallAt: on tall screens), its scale on wide screens and on tall ones
//   update(p, time)  the moment p, 0 to 1: moves the parts and returns what the shared things do, see bench.js

const { lerp, smoothstep } = THREE.MathUtils
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const E = (x, y, z) => new THREE.Euler(x, y, z, 'YXZ')
const M = () => new THREE.Matrix4()
/** Millimetres and degrees of tools/showroom/products.py (z up there) as a place here */
const spot = (x, y, z, turn = 0, tip = 0) =>
  M()
    .makeTranslation(x / 1000, z / 1000, -y / 1000)
    .multiply(M().makeRotationX(THREE.MathUtils.degToRad(tip)))
    .multiply(M().makeRotationY(THREE.MathUtils.degToRad(turn)))
const at = (m, x, y, z) => V(x / 1000, z / 1000, -y / 1000).applyMatrix4(m)
const OFF = new THREE.Color().setRGB(0.3, 0.34, 0.42)
const BLUE = new THREE.Color().setRGB(0.1, 0.5, 3.2)
const GREEN = new THREE.Color().setRGB(0.06, 1.7, 0.4)
const CM = 0.01
/** Takes a part away from its place on the homepage, to the origin of `parent` */
const home = (part, parent) => {
  part.position.set(0, 0, 0)
  part.quaternion.identity()
  parent?.add(part)
  return part
}

// ---------------------------------------------------------------- finger vein

/** slot: the lamps in its walls [height, places along it];  tip: where the hand is while the finger is in, cm;  pitch: how steep
 *  way: from there to where it opens, and to where it comes from, cm;  raise: units the product stands higher */
function vein(kit, { slot, tip, pitch = 0, way = [9.2, 5.6, 12.5, 6.8], raise = 0, aside = 0, above = 0, steps, last, act }) {
  const shots = VEIN_SHOTS.map(([t, a, b]) => [t, [a[0], a[1] + raise, a[2]], [b[0], b[1] + raise * 0.8, b[2]]])
  if (last) shots[shots.length - 1] = last
  const infrared = kit.lamps(...slot)
  const moments = steps ?? [[0, 0.07], [0.04, 0.17], [0.155, 0.27]]
  const pose = { position: V(), rotation: E(0, 0, 0), open: 0 }
  return {
    unit: 0.019,
    shots,
    pane: { at: V(0.1 - aside, 7.75 + raise + above, -0.6), from: V(0, 5.9 + raise, -0.6), size: 1.06, tall: 0.92 },
    update(p, time) {
      const dim = smoothstep(p, 0.27, 0.36)
      const s = reach(p, ...moments, [0.88, 0.98])
      const away = 1 - s.near
      const aside = smoothstep(away, 0.35, 1) // straight down into the slot, never through its walls
      const sway = p > 0.5 && p < 0.88 ? 0.012 : 0.03
      pose.open = s.open
      pose.position.set(tip[0] + away * lerp(way[2], way[0], s.come), tip[1] + away * lerp(way[3], way[1], s.come) + Math.sin(time * 1.3) * sway, aside * 1.5 + Math.sin(time * 0.9) * sway * 0.6).multiplyScalar(CM)
      pose.rotation.set(aside * 0.12, aside * -0.1, pitch + away * (0.12 - pitch * 0.35))
      const scan = line(p, 0.37, 0.53)
      const match = smoothstep(p, 0.72, 0.83)
      const ir = dim * (1 - smoothstep(p, 0.6, 0.7) * 0.72) * (1 - smoothstep(p, 0.84, 0.9))
      infrared(ir)
      const light = 1 - dim * (1 - smoothstep(p, 0.87, 0.95))
      kit.status(OFF, BLUE, match, light)
      act?.(p, time, match)
      return {
        light,
        lines: smoothstep(p, 0.5, 0.68) * (1 - smoothstep(p, 0.88, 0.95)),
        hand: pose,
        waits: s.waits,
        ir,
        see: smoothstep(p, 0.34, 0.43),
        front: scan > 0 && scan < 1 ? lerp(-0.9, 5.2, scan) : -2,
        lift: line(p, 0.55, 0.68),
        alpha: (1 - smoothstep(p, 0.85, 0.9)) * smoothstep(p, 0.4, 0.46),
        pick: smoothstep(p, 0.67, 0.73),
        match,
        flash: bump(p, 0.83),
      }
    },
  }
}
const LATER = [[0.06, 0.16], [0.13, 0.235], [0.22, 0.3]] // products with parts get a moment to assemble first

const st100v = (kit) => {
  kit.sort(() => 'all').all.add()
  kit.shade(-0.0625, -0.014, 0.0625, 0.014)
  return { ...vein(kit, { slot: [0.0735, [-40, -24, -8, 8, 24, 40]], tip: [0.8, 6.35] }), place: [0.03, 0.05] }
}

const pl101v = (kit) => {
  const led = new THREE.MeshBasicMaterial()
  // The reader stands in its dock. The dock's parts are those that lie low and are wide or at its ends
  const { reader, dock } = kit.sort((c, size) => (c.y + size.y / 2 < 0.027 ? 'dock' : 'reader'), { 'Light window': led })
  dock.add()
  const body = reader.add()
  kit.shade(-0.052, -0.038, 0.052, 0.038)
  const pc = pcScreen()
  kit.laptop(pc.texture, V(0.11, 0, -0.075))
  return {
    ...vein(kit, {
      slot: [0.078, [-28, -14, 0, 14, 28]],
      tip: [-0.35, 7.55],
      raise: 0.62,
      aside: 0.5,
      above: 0.25,
      steps: LATER,
      last: [1.0, [-9.5, 8.6, 22.5], [1.8, 4.9, -2]],
      act(p, time, match) {
        led.color.lerpColors(OFF, BLUE, match)
        body.position.y = (1 - smoothstep(p, 0.02, 0.13)) * 0.062
        pc.show(p > 0.825 ? 'open' : 'locked')
      },
    }),
    place: [0.045, 0.075],
  }
}

const sw100v = (kit) => {
  // The three bodies of the set: the scanner, its closed sister, and the flat wireless pack
  const homes = { scanner: [34, 52, -14], closed: [-54, -26, 12], pack: [56, -34, -58] }
  const near = (c) => Object.keys(homes).reduce((a, b) => (Math.hypot(c.x * 1000 - homes[a][0], c.z * 1000 + homes[a][1]) < Math.hypot(c.x * 1000 - homes[b][0], c.z * 1000 + homes[b][1]) ? a : b))
  const set = kit.sort(near)
  const own = (name) => set[name].add(spot(homes[name][0], homes[name][1], 0, homes[name][2]))
  const [scanner, closed, pack] = [home(own('scanner')), own('closed'), own('pack')]
  closed.position.set(-0.1, 0, -0.098)
  closed.rotation.y = 0.3
  kit.shade(-0.056, -0.034, 0.056, 0.034)
  kit.shade(-0.152, -0.116, -0.048, -0.08)
  const phone = createPhone()
  phone.group.scale.setScalar(0.6 * 0.019)
  kit.group.add(phone.group)
  return {
    ...vein(kit, {
      slot: [0.0735, [-40, -24, -8, 8, 24, 40], () => scanner],
      tip: [0.8, 8.0],
      raise: 0.87,
      steps: LATER,
      last: [1.0, [-10.5, 7.6, 20.5], [2.4, 4.4, 0]],
      act(p, time) {
        // The pack comes from the front, turns, and slides under the scanner, which sits down on it
        const k = smoothstep(p, 0.02, 0.13)
        pack.position.set(lerp(0.045, 0, k), 0, lerp(0.088, 0, k))
        pack.rotation.y = lerp(-0.75, Math.PI / 2, k)
        scanner.position.y = 0.0165 * smoothstep(p, 0.13, 0.17) + (smoothstep(p, 0.015, 0.07) - smoothstep(p, 0.13, 0.17)) * 0.034
        const show = smoothstep(p, 0.86, 0.97)
        phone.group.visible = show > 0.001
        phone.group.position.set(lerp(9, 6.9, show), lerp(-7, 5.0, show) + Math.sin(time) * 0.08, -1.4).multiplyScalar(0.019)
        phone.group.rotation.set(-0.06, lerp(0.9, -0.42, show), 0.03)
        phone.screen.show(p > 0.94 ? 'open' : 'locked')
      },
    }),
    place: [0.02, 0.03],
  }
}

const cw100v = (kit) => {
  const front = spot(26, -22, 0, -16)
  const set = kit.sort((c) => (Math.hypot(c.x - 0.026, c.z - 0.022) < Math.hypot(c.x + 0.038, c.z + 0.034) ? 'wallet' : 'other'))
  home(set.wallet.add(front))
  const other = set.other.add(spot(-38, 34, 0, 152))
  other.position.set(-0.074, 0, -0.058)
  other.rotation.y = THREE.MathUtils.degToRad(160)
  kit.shade(-0.022, -0.016, 0.022, 0.016)
  kit.shade(-0.096, -0.074, -0.052, -0.042)
  const U = 0.019
  const chain = createBlocks(7)
  kit.group.add(chain.group)
  const white = new THREE.Color(0xffffff)
  const grey = new THREE.Color(0x8f95cf)
  return {
    ...vein(kit, {
      slot: [0.063, [-15, -5, 5, 15]],
      tip: [-0.2, 7.05],
      pitch: 0.75,
      way: [8.2, 7.6, 14, 9],
      raise: 0.1,
      above: 0.5,
      steps: LATER,
      last: [1.0, [-10.0, 6.8, 22.0], [2.0, 5.0, 0]],
      act(p, time) {
        chain.cubes.forEach(({ cube, shell, mark }, i) => {
          const show = smoothstep(p, 0.835 + i * 0.012, 0.9 + i * 0.012)
          const a = lerp(2.25, 0.05, i / 6)
          cube.visible = show > 0.001
          cube.position.set(0.6 + Math.cos(a) * 6.4 * show, lerp(2, 2.6 + Math.sin(a) * 5.8, show) + Math.sin(time * 0.8 + i) * 0.1, lerp(-1, -3.2, show)).multiplyScalar(U)
          cube.scale.setScalar(Math.max(0.001, show) * U)
          cube.rotation.set(0.25 + (1 - show) * 2, -0.35 + Math.sin(time * 0.4 + i) * 0.12, 0)
          const on = smoothstep(p, 0.9 + i * 0.011, 0.915 + i * 0.011)
          shell.emissiveIntensity = on * 0.85
          mark.color.lerpColors(grey, white, on)
        })
      },
    }),
    place: [0.03, 0.05],
  }
}

// ---------------------------------------------------------------- fingerprint

const PITCH = 0.62 // so steep that the closed fingers stay above the table
/** Brings the finger's pad to rest on a sensor that looks up; `rest`: from the sensor to the hand */
function press(pose, sensor, rest, { come, open, near, waits }) {
  const away = 1 - near
  pose.open = open
  pose.waits = waits
  pose.rotation.set(away * 0.1, 0.12 - away * 0.2, PITCH - away * 0.36)
  pose.position.copy(sensor).add(rest)
  pose.position.x += (away * lerp(9, 2.2, come) - 0.25) * CM // the pad, not the very tip, over the sensor's middle
  pose.position.y += away * lerp(5.5, 4.4, come) * CM
  pose.position.z += (away * 0.8 + 0.12) * CM
}
const lying = E(0, 0.12, PITCH)
const UPWARD = V(0, 1, 0)

const sc100p = (kit) => {
  const F = spot(0, 0, 12.6, 0, 9)
  const rim = new THREE.MeshBasicMaterial()
  const set = kit.sort((c, size, name) => (name === 'Black satin' ? 'pad' : 'card'), { Steel: rim })
  set.pad.add()
  const card = set.card.add(F)
  kit.shade(-0.052, -0.036, 0.052, 0.036)
  const sensor = at(F, 31, -15, 0.2)
  const rest = kit.contact(lying, UPWARD)
  const pose = { position: V(), rotation: E(0, 0, 0) }
  const rings = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))
    m.material.color.setRGB(0.12, 0.45, 1.8)
    m.rotation.x = -Math.PI / 2
    kit.group.add(m)
    return m
  })
  const tilt = THREE.MathUtils.degToRad(9)
  return {
    unit: CM,
    place: [0.0, 0.04],
    shots: [
      [0.0, [-9.0, 7.6, 20.0], [1.4, 3.2, 0]],
      [0.22, [-8.2, 8.6, 18.0], [2.6, 3.3, 0]],
      [0.32, [-7.4, 8.8, 17.0], [2.8, 3.2, 0]],
      [0.44, [-5.2, 7.6, 11.5], [2.4, 1.8, 0.6]],
      [0.54, [-4.6, 7.4, 11.8], [2.6, 2.0, 0.6]],
      [0.68, [-3.8, 8.4, 20.5], [1.4, 4.6, 0]],
      [0.84, [-5.0, 8.0, 20.0], [1.4, 4.6, 0]],
      [1.0, [-9.5, 7.8, 18.0], [1.3, 2.6, 0]],
    ],
    reading: 'print',
    pane: { at: V(-1.2, 7.4, -1.2), from: sensor.clone().divideScalar(CM), size: 1, tall: 0.92 },
    update(p, time) {
      const down = smoothstep(p, 0.03, 0.22)
      card.position.set(0, lerp(0.05, 0.0126, down) + Math.sin(time) * 0.001 * (1 - down), 0)
      card.rotation.set(lerp(0.85, tilt, down), lerp(0.25, 0, down), 0)
      const power = smoothstep(p, 0.22, 0.32) * (1 - smoothstep(p, 0.86, 0.94))
      rings.forEach((r, i) => {
        const k = (time * 0.22 + i / 4) % 1
        r.scale.setScalar((4 + k * 6) * CM)
        r.position.y = 0.012 + k * 0.014
        r.material.opacity = Math.sin(k * Math.PI) * power * 0.5
        r.visible = r.material.opacity > 0.002
      })
      const s = reach(p, [0.16, 0.25], [0.21, 0.34], [0.32, 0.44], [0.87, 0.97])
      press(pose, sensor, rest, s)
      const ok = smoothstep(p, 0.8, 0.83)
      const light = 1 - smoothstep(p, 0.29, 0.41) * (1 - smoothstep(p, 0.87, 0.95))
      kit.status(OFF, GREEN, ok, light)
      rim.color.lerpColors(OFF, BLUE, power).multiplyScalar(lerp(0.6, 1, light))
      const out = 1 - smoothstep(p, 0.85, 0.9)
      return {
        light,
        lines: smoothstep(p, 0.5, 0.68),
        hand: pose,
        waits: s.waits,
        lamp: { color: ok > 0 ? 0x35ff80 : 0x4a7aff, power: (power * 0.7 + ok * 1.5) * out, at: sensor },
        lift: line(p, 0.55, 0.68),
        alpha: out * smoothstep(p, 0.44, 0.48),
        pick: smoothstep(p, 0.67, 0.73),
        match: smoothstep(p, 0.72, 0.83),
        flash: bump(p, 0.83),
      }
    },
  }
}

const cc100 = (kit) => {
  // Three holders on the homepage: one on its stand (not used here), one hanging, and one on its face with the sensor up.
  // The one that hangs shows the front, the one that lies the back: together, each a little thinner, they are this story's
  const F = spot(8, -22, 20.6, 90, 9).multiply(M().makeRotationX(-Math.PI / 2)) // the back's face: x across, y along, z out
  const inF = F.clone().invert()
  const HANG = V(0.146, 0.069, -0.091)
  const rim = new THREE.MeshBasicMaterial()
  const c1 = V()
  const set = kit.sort(
    (c, size, name) => {
      if (c.x > 0.085) return ['Holder blue', 'ID card', 'Clear cover'].includes(name) ? (name === 'ID card' ? 'id' : 'front') : 'post'
      if (c.x < -0.062) return 'stand'
      if (name === 'Black satin') return 'pad'
      c1.copy(c).applyMatrix4(inF)
      return name === 'Holder blue' && c1.y > 0.015 && Math.max(size.x, size.z) < 0.07 && c1.z > -0.002 ? 'cover' : 'back'
    },
    { Steel: rim },
    (key) => key === 'back',
  )
  set.pad.add()
  const post = set.post.add()
  const HERE = V(0.012, 0.069, -0.066)
  post.position.copy(HERE).sub(HANG)
  const THIN = 0.7
  const hero = new THREE.Group()
  kit.group.add(hero)
  const front = M().makeTranslation(HANG.x, HANG.y, HANG.z)
  const turned = M().makeTranslation(0, 0, -0.0165 * THIN).multiply(M().makeRotationY(Math.PI)) // the back, behind the front
  home(set.front.add(front), hero).scale.z = THIN
  const id = home(set.id.add(front), hero)
  id.scale.z = THIN
  const back = new THREE.Group()
  back.applyMatrix4(turned)
  back.scale.z = THIN
  hero.add(back)
  home(set.back.add(F), back)
  const cover = home(set.cover.add(F), back)
  const coin = new THREE.Group()
  for (const [r, h, color, rough] of [[0.01, 0.0015, 0xc9ccd6, 0.25], [0.0082, 0.0017, 0xb4b8c4, 0.36]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.95 }))
    m.castShadow = true
    coin.add(m)
  }
  back.add(coin)
  kit.shade(-0.05, -0.017, 0.066, 0.061)
  kit.shade(HERE.x - 0.037, HERE.z - 0.052, HERE.x + 0.037, HERE.z + 0.008)

  const lies = F.clone().multiply(turned.clone().invert())
  const [pa, qa, pb, qb, one] = [V(), new THREE.Quaternion(), HERE.clone(), new THREE.Quaternion(), V()]
  lies.decompose(pa, qa, one)
  const sensor = V(-0.015, -0.033, -0.0007).applyMatrix4(F)
  const rest = kit.contact(lying, UPWARD)
  const pose = { position: V(), rotation: E(0, 0, 0) }
  return {
    unit: CM,
    place: [0.0, 0.03],
    shots: [
      [0.0, [-8.5, 9.6, 26.0], [2.6, 7.6, -5]],
      [0.2, [-7.5, 9.0, 21.0], [2.4, 7.2, -5]],
      [0.32, [-7.4, 12.5, 21.0], [2.6, 4.4, 0]],
      [0.41, [-6.8, 13.5, 17.5], [2.0, 2.4, 2]],
      [0.52, [-5.4, 9.4, 14.5], [sensor.x * 100 - 0.4, 2.6, sensor.z * 100]],
      [0.6, [-4.8, 9.2, 15.0], [sensor.x * 100 - 0.2, 3.0, sensor.z * 100]],
      [0.72, [-4.4, 9.6, 24.0], [2.4, 6.0, 1]],
      [0.84, [-5.6, 9.2, 23.6], [2.4, 6.0, 1]],
      [1.0, [-8.5, 9.0, 24.5], [2.4, 7.4, -5]],
    ],
    reading: 'print',
    pane: { at: V(-0.4, 8.9, 0.6), from: sensor.clone().divideScalar(CM), size: 1, tall: 0.92 },
    update(p, time) {
      // It hangs, takes the card, turns onto its face for the battery and the finger, and goes back to hang ready to wear
      const down = smoothstep(p, 0.21, 0.33) * (1 - smoothstep(p, 0.88, 0.98))
      hero.position.lerpVectors(pb, pa, down)
      hero.position.y += Math.sin(down * Math.PI) * 0.045
      hero.position.z += Math.sin(down * Math.PI) * 0.03
      hero.quaternion.slerpQuaternions(qb, qa, down)
      const slide = smoothstep(p, 0.04, 0.17)
      id.position.set(0, (1 - slide) * 0.095, (1 - smoothstep(slide, 0.8, 1)) * 0.0032)
      id.visible = slide > 0.001
      const off = smoothstep(p, 0.31, 0.35) * (1 - smoothstep(p, 0.4, 0.44))
      cover.position.set(0, off * 0.034, Math.sin(Math.min(1, off * 1.6) * Math.PI * 0.5) * 0.012)
      const drop = smoothstep(p, 0.33, 0.395)
      coin.position.set(0, 0.024, 0.0012 + (1 - drop) * 0.075)
      coin.rotation.x = (1 - drop) * 1.6
      coin.visible = p > 0.325 && p < 0.45
      const s = reach(p, [0.28, 0.37], [0.36, 0.45], [0.43, 0.51], [0.86, 0.93])
      press(pose, sensor, rest, s)
      pose.position.x += smoothstep(p, 0.86, 0.94) * 0.09
      const power = smoothstep(p, 0.43, 0.46)
      const ok = smoothstep(p, 0.8, 0.83)
      const light = 1 - smoothstep(p, 0.4, 0.49) * (1 - smoothstep(p, 0.87, 0.95))
      rim.color.lerpColors(OFF, BLUE, power).lerp(GREEN, ok)
      const out = 1 - smoothstep(p, 0.85, 0.89)
      return {
        light,
        lines: smoothstep(p, 0.52, 0.7),
        hand: pose,
        waits: s.waits,
        lamp: { color: ok > 0 ? 0x35ff80 : 0x4a7aff, power: (power * 0.7 + ok * 1.3) * out, at: sensor },
        lift: line(p, 0.61, 0.725),
        alpha: out * smoothstep(p, 0.51, 0.55),
        pick: smoothstep(p, 0.7, 0.74),
        match: smoothstep(p, 0.74, 0.83),
        flash: bump(p, 0.83),
      }
    },
  }
}

const cr100 = (kit) => {
  const pc = enrollScreen(kit.print)
  const rim = new THREE.MeshBasicMaterial()
  kit.sort(() => 'all', { 'Screen laptop': kit.screen(pc.texture) }).all.add()
  const card = kit.sort(() => 'all', { Steel: rim }, null, 'moves').all.add()
  kit.shade(-0.196, -0.163, 0.124, 0.059)
  kit.shade(0.033, 0.08, 0.127, 0.144)
  const F = spot(118, -112, 7.35, 90)
  const sensor = at(F, -17, -32, 0.9)
  const rest = kit.contact(lying, UPWARD)
  const pose = { position: V(), rotation: E(0, 0, 0) }
  const [x, z] = [sensor.x * 100, sensor.z * 100]
  return {
    unit: CM,
    place: [0, 0],
    shots: [
      [0.0, [-16, 25, 62], [6.5, 9.0, -2]],
      [0.2, [x - 17, 13.5, z + 26], [x - 1, 4.4, z - 4]],
      [0.31, [x - 14.5, 12.0, z + 22], [x - 0.6, 3.6, z - 2]],
      [0.43, [x - 9, 8.0, z + 13], [x - 0.8, 1.8, z]],
      [0.54, [x - 9, 8.4, z + 14.5], [x - 0.6, 2.4, z]],
      [0.68, [x - 13, 15.0, z + 33], [x - 5.5, 8.4, z - 6]],
      [0.84, [x - 14, 14.6, z + 32], [x - 5.5, 7.8, z - 6]],
      [1.0, [-16, 23, 58], [6.5, 8.6, -2]],
    ],
    reading: 'print',
    pane: { at: V(x + 0.6, 8.6, z - 1.4), from: sensor.clone().divideScalar(CM), size: 1, tall: 0.92 },
    update(p) {
      const slide = smoothstep(p, 0.04, 0.21)
      card.position.set((1 - slide) * 0.085, (1 - slide) * 0.02 * (1 - line(p, 0.04, 0.13)), 0)
      const s = reach(p, [0.15, 0.24], [0.2, 0.32], [0.3, 0.42], [0.87, 0.97])
      press(pose, sensor, rest, s)
      const stored = p > 0.835
      pc.show(stored ? 11 : p > 0.575 ? 'out' : Math.round(line(p, 0.42, 0.53) * 10))
      const light = 1 - smoothstep(p, 0.29, 0.41) * (1 - smoothstep(p, 0.88, 0.96))
      kit.status(OFF, stored ? GREEN : BLUE, smoothstep(p, 0.2, 0.24), light)
      rim.color.lerpColors(OFF, stored ? GREEN : BLUE, s.near)
      return {
        light,
        lines: smoothstep(p, 0.5, 0.68),
        hand: pose,
        waits: s.waits,
        lamp: { color: stored ? 0x35ff80 : 0x4a7aff, power: smoothstep(p, 0.3, 0.4) * (stored ? 0.9 : 0.35) * (1 - smoothstep(p, 0.88, 0.95)), at: sensor },
        // Read from the finger, shown in the air, then written into the card
        lift: line(p, 0.55, 0.66) * (1 - line(p, 0.73, 0.83)),
        read: line(p, 0.57, 0.66),
        alpha: smoothstep(p, 0.42, 0.46) * (1 - smoothstep(p, 0.835, 0.86)),
        pick: 0,
        match: 0,
        flash: bump(p, 0.84),
      }
    },
  }
}

// ---------------------------------------------------------------- ID card, face, fingerprint

const iv100m = (kit) => {
  const U = 0.035
  const screen = kioskScreen()
  const green = new THREE.MeshBasicMaterial()
  const iris = new THREE.MeshBasicMaterial()
  const kiosk = new THREE.Group()
  kiosk.rotation.y = -0.3
  kit.group.add(kiosk)
  kiosk.add(kit.sort(() => 'all', { 'Screen IV': kit.screen(screen.texture), 'Sensor green': green, Iris: iris }).all.add())
  const card = kit.sort(() => 'all', {}, null, 'moves').all.add()
  kiosk.add(card)
  const shade = kit.shade(-0.09, -0.0875, 0.09, 0.0875)
  shade.rotation.y = -0.3
  const lean = Math.atan2(80, 310)
  const F = M().makeRotationY(-0.3).multiply(M().makeTranslation(0, 0, 0.0875)).multiply(M().makeRotationX(-lean)) // the front: x across, y up, z out
  const out = V(0, Math.sin(lean), Math.cos(lean)) // for the card, in the kiosk
  // The reader is a deep opening with its glass at the bottom: the finger goes in from the front and lies down on it
  const inwards = V(0, 11.1, -30).normalize()
  const floor = V(1, 0, 0).cross(inwards)
  const sensor = V(0.0395, 0.03745, -0.017).addScaledVector(floor, 0.0008).applyMatrix4(F)
  const normal = floor.clone().transformDirection(F)
  const [SIDE, STEEP] = [0.4, 0.38] // radians: the hand stands a little to the right, and higher than the finger's tip
  const along = inwards.clone().multiplyScalar(-Math.cos(SIDE)).add(V(Math.sin(SIDE))).multiplyScalar(Math.cos(STEEP)).addScaledVector(floor, Math.sin(STEEP)).transformDirection(F) // from the tip to the hand
  const top = normal.clone().addScaledVector(along, -normal.dot(along)).normalize() // the side of the nail
  const face = E(0, 0, 0).setFromRotationMatrix(M().makeBasis(along, top, along.clone().cross(top)), 'YXZ')
  const rest = kit.contact(face, normal)
  const pose = { position: V(), rotation: face }
  const mask = createFace()
  mask.points.scale.setScalar(1.6 * U)
  mask.points.position.set(-3.3 * U, 6.6 * U, 4.0 * U)
  kit.group.add(mask.points)
  return {
    unit: U,
    place: [0, 0],
    shots: [
      [0.0, [-8.0, 7.0, 19.5], [0.9, 4.4, 0]],
      [0.2, [-5.5, 5.4, 12.0], [0.3, 3.0, 0.5]],
      [0.3, [-5.5, 5.6, 12.5], [0.3, 3.6, 0.5]],
      [0.4, [-4.4, 6.6, 18.0], [-1.0, 5.2, 1]],
      [0.53, [-2.6, 6.6, 18.0], [-1.0, 5.2, 1]],
      [0.64, [-6.2, 4.3, 8.6], [1.2, 2.0, 2.2]],
      [0.74, [-10.0, 5.4, 11.0], [-0.4, 3.6, 1.8]],
      [0.86, [-9.4, 5.8, 13.6], [-0.4, 4.2, 1]],
      [1.0, [-8.0, 6.4, 18.0], [0.9, 4.4, 0]],
    ],
    reading: 'print',
    pane: { at: V(-5.0, 5.0, 1.2), tallAt: V(-4.0, 5.0, 2.2), from: sensor.clone().divideScalar(U), size: 0.55, tall: 0.5 },
    update(p, time) {
      const slide = smoothstep(p, 0.05, 0.26)
      card.position.copy(out).multiplyScalar(lerp(0.13, -0.02, slide))
      card.position.y += (1 - smoothstep(p, 0.05, 0.17)) * 0.03
      const faceIn = smoothstep(p, 0.3, 0.38) * (1 - smoothstep(p, 0.54, 0.59))
      mask.points.visible = faceIn > 0.01
      mask.uniforms.uAlpha.value = faceIn * 1.7
      mask.uniforms.uScan.value = lerp(1.5, -1.5, line(p, 0.4, 0.51))
      mask.points.rotation.y = 0.25 + Math.sin(time * 0.5) * 0.08
      iris.color.setRGB(0.1, 0.3, 2.2).multiplyScalar(0.12 + faceIn)
      // The finger comes from the front, goes into the opening and lies down on the glass at its bottom
      const s = reach(p, [0.49, 0.555], [0.535, 0.615], [0.6, 0.65], [0.84, 0.94])
      const away = (1 - s.near) * lerp(1, 0.3, s.come)
      pose.open = s.open
      pose.position.copy(sensor).add(rest).addScaledVector(along, away * 0.27 - 0.003).addScaledVector(normal, smoothstep(away, 0, 0.04) * 0.0015 + smoothstep(away, 0.25, 1) * 0.06)
      pose.position.x += smoothstep(away, 0.12, 0.5) * 0.17 + smoothstep(away, 0.5, 1) * 0.15 // from the right: straight in only for the last bit
      const read = smoothstep(p, 0.62, 0.65) * (1 - smoothstep(p, 0.86, 0.9))
      green.color.setRGB(0.01, 0.1 + read * 1.5, 0.03 + read * 0.4)
      screen.show(p < 0.28 ? 0 : p < 0.53 ? 1 : p < 0.83 ? 2 : 3)
      return {
        light: 1 - smoothstep(p, 0.28, 0.38) * (1 - smoothstep(p, 0.86, 0.95)),
        lines: smoothstep(p, 0.34, 0.5),
        hand: s.come > 0.001 ? pose : null,
        waits: s.waits * 0.5,
        lamp: { color: 0x35ff80, power: read * 0.9, at: sensor },
        lift: line(p, 0.68, 0.76),
        alpha: (1 - smoothstep(p, 0.84, 0.88)) * smoothstep(p, 0.63, 0.66),
        pick: smoothstep(p, 0.75, 0.78),
        match: smoothstep(p, 0.77, 0.83),
        flash: bump(p, 0.83),
      }
    },
  }
}

export const TALES = { 'st-100v': st100v, 'pl-101v': pl101v, 'sw-100v': sw100v, 'cw-100v': cw100v, 'sc-100p': sc100p, 'cc-100': cc100, 'cr-100': cr100, 'iv-100m': iv100m }
