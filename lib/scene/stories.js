import * as THREE from 'three'
import { createDevice } from './device'
import * as M from './models'

// One story per product. Progress 0..1 is the scroll; the page text is spaced to match.

const { clamp, lerp, smoothstep } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const line = (p, a, b) => clamp((p - a) / (b - a), 0, 1)
export const bump = (p, at, w = 0.018) => Math.exp(-(((p - at) / w) ** 2))

const OFF = new THREE.Color(0x9aa0b0)
const BLUE_ON = new THREE.Color().setRGB(0.12, 0.16, 1.5)
const GREEN_ON = new THREE.Color().setRGB(0.05, 1.3, 0.3)

/** The hand's way to the scanner. It comes in as a fist, stops, the index finger opens, and only then
 *  does it reach out; on the way back it closes again. Each argument is [from, to] in progress.
 *    come  0 out of the picture, 1 where it opens;  near  1 on the scanner */
export function reach(p, come, open, near, leave) {
  const stay = 1 - smoothstep(p, ...leave)
  const half = (leave[0] + leave[1]) / 2
  const here = smoothstep(p, ...come) * stay
  const there = smoothstep(p, ...near) * stay
  return {
    come: here,
    open: smoothstep(p, ...open) * (1 - smoothstep(p, half, leave[1] + 0.01)),
    near: there,
    waits: p < half ? here * (1 - smoothstep(p, ...near)) : 0,
  }
}

// ---------------------------------------------------------------- finger vein

export const VEIN_SHOTS = [
  [0.0, [-10.5, 7.2, 19.0], [1.6, 3.8, 0]],
  [0.27, [-8.8, 10.4, 14.0], [1.5, 3.8, 0]],
  [0.4, [-6.0, 13.0, 6.2], [0.7, 3.8, 0]],
  [0.53, [-3.2, 13.4, 5.6], [0.9, 3.8, 0]],
  [0.68, [-3.4, 7.2, 21.0], [0.9, 5.3, 0]],
  [0.84, [-4.6, 6.8, 20.5], [0.9, 5.3, 0]],
  [1.0, [-11.5, 6.2, 18.0], [1.0, 3.6, 0]],
]

function veinStory({ dark = false, raise = 0, aside = 0, above = 0, last, gone = 0, setup } = {}) {
  const group = new THREE.Group()
  const device = createDevice(dark)
  device.group.position.y = raise
  group.add(device.group)
  const extra = setup?.(group, device.group)
  const shots = VEIN_SHOTS.map(([t, a, b]) => [t, [a[0], a[1] + raise, a[2] + (t > 0.6 ? raise * 1.8 : 0)], [b[0], b[1] + raise * 0.8, b[2]]])
  if (last) shots[shots.length - 1] = last
  // Products with parts get a moment to assemble first
  const steps = setup
    ? [
        [0.06, 0.16],
        [0.13, 0.235],
        [0.22, 0.3],
      ]
    : [
        [0, 0.07],
        [0.04, 0.17],
        [0.155, 0.27],
      ]
  const tip = V(-1.9, 4.12 + raise, 0)
  const pose = { position: V(0, 0, 0), rotation: new THREE.Euler() }
  const lampAt = V(-0.4, 3.05 + raise, 0)
  return {
    group,
    shots,
    foot: [raise ? 3.3 : 3.1, raise ? 2.0 : 1.2],
    pattern: V(0.1 - aside, 8.15 + raise + above, 0),
    update(p, time) {
      const dim = smoothstep(p, 0.27, 0.36)
      const scan = line(p, 0.37, 0.53)
      const match = smoothstep(p, 0.72, 0.83)
      const light = 1 - dim * (1 - smoothstep(p, 0.87, 0.95))
      // Comes from the right and opens above the device; then the finger settles without touching
      const { come, open, near, waits } = reach(p, ...steps, [0.88, 0.98])
      const away = 1 - near
      const far = p > 0.5 ? 6.6 * (1 + gone * 1.2) : setup ? 12 : 6.6
      pose.open = open
      pose.waits = waits
      pose.position.set(tip.x + away * lerp(far, 5, come), tip.y + away * lerp(3.6, 3.2, come), away * 0.8 + Math.sin(time * 0.9) * 0.02)
      pose.rotation.set(away * 0.12, away * -0.1, away * 0.16)
      const ir = dim * (1 - smoothstep(p, 0.56, 0.7) * 0.72) * (1 - smoothstep(p, 0.84, 0.9))
      device.irMat.color.setRGB(1, 0.1, 0.06).multiplyScalar(ir * 1.8)
      device.led.color.lerpColors(OFF, BLUE_ON, match)
      extra?.(p, time, match)
      const out = 1 - smoothstep(p, 0.85, 0.9)
      return {
        light,
        lines: smoothstep(p, 0.5, 0.68),
        hand: pose,
        ir: ir * 0.62,
        see: smoothstep(p, 0.34, 0.43),
        front: scan > 0 && scan < 1 ? lerp(-0.9, 5.2, scan) : -2,
        lamp: { color: 0xff2a18, power: ir * 1.2, at: lampAt },
        // The picture is read in, the vessels are picked out, then they match
        live: { from: pose.position, scan, lift: line(p, 0.55, 0.68), alpha: out * smoothstep(p, 0.4, 0.46) },
        pick: smoothstep(p, 0.67, 0.73),
        match,
        flash: bump(p, 0.83),
      }
    },
  }
}

const st100v = () => veinStory()

const pl101v = () =>
  veinStory({
    dark: true,
    aside: 1.15, // keeps the computer's screen in view
    above: 0.75,
    raise: 1.3,
    last: [1.0, [-10.5, 8.2, 21.5], [2.2, 5.0, 0]],
    setup(group, device) {
      group.add(M.createCradle())
      const pc = M.createPc()
      pc.group.scale.setScalar(0.92)
      pc.group.position.set(8.0, -2.2, -20.5)
      pc.group.rotation.y = -0.3
      group.add(pc.group)
      return (p) => {
        device.position.y = 1.3 + (1 - smoothstep(p, 0.02, 0.13)) * 3.2
        pc.screen.show(p > 0.825 ? 'open' : 'locked')
      }
    },
  })

const sw100v = () =>
  veinStory({
    raise: 1.3,
    gone: 1.1,
    last: [1.0, [-10.5, 7.6, 20.5], [2.4, 4.8, 0]],
    setup(group, device) {
      const pack = M.createPack()
      group.add(pack)
      const phone = M.createPhone()
      phone.group.scale.setScalar(0.6)
      group.add(phone.group)
      return (p, time) => {
        // The pack rides on top as a cover, swings round the front, and becomes the base
        const k = smoothstep(p, 0.02, 0.17)
        const a = k * Math.PI
        const lift = Math.sin(a)
        pack.position.set(-lift * 1.2, lerp(6.55, 0, (1 - Math.cos(a)) / 2) + lift * 0.6, lift * 7)
        pack.rotation.x = Math.PI * (1 - k)
        device.position.y = 1.3 * smoothstep(p, 0.08, 0.17)
        const show = smoothstep(p, 0.86, 0.97)
        phone.group.visible = show > 0.001
        phone.group.position.set(lerp(9, 6.9, show), lerp(-7, 5.2, show) + Math.sin(time) * 0.08, -1.4)
        phone.group.rotation.set(-0.06, lerp(0.9, -0.42, show), 0.03)
        phone.screen.show(p > 0.94 ? 'open' : 'locked')
      }
    },
  })

const cw100v = () =>
  veinStory({
    raise: 1.3,
    gone: 1.2,
    last: [1.0, [-10.0, 6.8, 22.0], [2.4, 5.4, 0]],
    setup(group) {
      group.add(M.createPack())
      const chain = M.createBlocks(7)
      group.add(chain.group)
      return (p, time) => {
        chain.cubes.forEach(({ cube, shell, mark }, i) => {
          const show = smoothstep(p, 0.835 + i * 0.012, 0.9 + i * 0.012)
          const a = lerp(2.25, 0.05, i / 6)
          cube.visible = show > 0.001
          cube.position.set(0.8 + Math.cos(a) * 7.2 * show, lerp(2, 3.4 + Math.sin(a) * 6.2, show) + Math.sin(time * 0.8 + i) * 0.1, lerp(-1, -2.4, show))
          cube.scale.setScalar(Math.max(0.001, show))
          cube.rotation.set(0.25 + (1 - show) * 2, -0.35 + Math.sin(time * 0.4 + i) * 0.12, 0)
          const on = smoothstep(p, 0.9 + i * 0.011, 0.915 + i * 0.011)
          shell.emissiveIntensity = on * 0.85
          mark.color.lerpColors(OFF, WHITE, on)
        })
      }
    },
  })
const WHITE = new THREE.Color(0xffffff)

// ---------------------------------------------------------------- fingerprint

/** Brings the finger's pad to rest on a sensor; the rest comes from reach() */
function press(pose, sensor, { come, open, near, waits }, scale = 1) {
  const away = 1 - near
  pose.open = open
  pose.waits = waits
  pose.rotation.set(away * 0.1, away * -0.12, 0.32 - away * 0.14)
  pose.scale = scale
  pose.position.set(
    sensor.x + (away * lerp(9, 1.6, come) - 0.3) * scale,
    sensor.y + (away * lerp(5, 4.2, come) + 0.76) * scale,
    sensor.z + 0.12 * scale + away * 0.8,
  )
}

const CARD_SHOTS = [
  [0.0, [-9.0, 6.6, 18.0], [1.4, 2.9, 0]],
  [0.22, [-8.2, 8.6, 18.0], [2.6, 3.3, 0]],
  [0.32, [-7.4, 8.8, 17.0], [2.8, 3.2, 0]],
  [0.44, [-3.6, 9.2, 9.0], [2.0, 0.9, 0.6]],
  [0.54, [-2.4, 8.8, 9.4], [2.2, 1.2, 0.6]],
  [0.68, [-3.8, 8.4, 19.5], [1.0, 4.2, 0]],
  [0.84, [-5.0, 8.0, 19.0], [1.0, 4.2, 0]],
  [1.0, [-9.5, 6.8, 17.0], [1.3, 2.4, 0]],
]

const sc100p = () => {
  const group = new THREE.Group()
  const reader = M.createReader()
  const card = M.createCard()
  group.add(reader.group, card.group)
  const pose = { position: V(0, 0, 0), rotation: new THREE.Euler() }
  const sensor = V(M.SENSOR.x, 0.82, M.SENSOR.z)
  const lampAt = V(2.3, 1.4, -0.9)
  return {
    group,
    shots: CARD_SHOTS,
    reading: 'print',
    pattern: V(0.6, 6.15, 0),
    update(p, time) {
      const down = smoothstep(p, 0.03, 0.22)
      card.group.position.set(0, lerp(4.4, 0.72, down) + Math.sin(time) * 0.1 * (1 - down), 0)
      card.group.rotation.set(lerp(0.85, 0, down), lerp(0.25, 0, down), 0)
      const power = smoothstep(p, 0.22, 0.32) * (1 - smoothstep(p, 0.86, 0.94))
      reader.rings.forEach((r, i) => {
        const k = (time * 0.22 + i / 4) % 1
        r.scale.setScalar(3 + k * 6)
        r.position.y = 0.76 + k * 1.4
        r.material.opacity = Math.sin(k * Math.PI) * power * 0.7
      })
      press(pose, sensor, reach(p, [0.16, 0.25], [0.21, 0.34], [0.32, 0.44], [0.87, 0.97]))
      const match = smoothstep(p, 0.72, 0.83)
      card.led.color.lerpColors(OFF, GREEN_ON, smoothstep(p, 0.8, 0.83))
      card.ring.color.lerpColors(OFF, BLUE_ON, power)
      const out = 1 - smoothstep(p, 0.85, 0.9)
      return {
        light: 1 - smoothstep(p, 0.29, 0.41) * (1 - smoothstep(p, 0.87, 0.95)),
        lines: smoothstep(p, 0.5, 0.68),
        hand: pose,
        lamp: { color: 0x35ff80, power: smoothstep(p, 0.8, 0.83) * 5 * out, at: lampAt },
        live: { from: sensor, scan: line(p, 0.44, 0.53), lift: line(p, 0.55, 0.68), alpha: out * smoothstep(p, 0.44, 0.48) },
        pick: smoothstep(p, 0.67, 0.73),
        match,
        flash: bump(p, 0.83),
      }
    },
  }
}

const cc100 = () => {
  const group = new THREE.Group()
  const h = M.createHolder()
  group.add(h.group)
  const pose = { position: V(0, 0, 0), rotation: new THREE.Euler() }
  // Back up on the plinth: the turned card's sensor ends up at the right, towards the visitor
  const sensor = V(M.SENSOR.x, 0.98 - 0.34, M.SENSOR.z)
  const lampAt = V(2.3, 1.6, -0.9)
  return {
    group,
    shots: [
      [0.0, [-7.5, 6.6, 23.5], [1.8, 6.6, 0]],
      [0.2, [-7.0, 6.4, 20.5], [1.7, 5.4, 0]],
      [0.32, [-6.8, 8.8, 18.5], [2.6, 3.6, 0]],
      [0.41, [-6.2, 9.0, 17.0], [2.6, 3.2, 0]],
      [0.52, [-2.6, 9.0, 9.4], [2.0, 1.0, 0.6]],
      [0.6, [-2.4, 8.8, 9.8], [2.2, 1.4, 0.6]],
      [0.72, [-3.8, 8.4, 19.5], [1.0, 4.2, 0]],
      [0.84, [-5.0, 8.0, 19.0], [1.0, 4.2, 0]],
      [1.0, [-7.5, 5.8, 20.5], [1.6, 5.2, 0]],
    ],
    reading: 'print',
    pattern: V(0.6, 6.15, 0),
    update(p, time) {
      const flip = smoothstep(p, 0.23, 0.35)
      const hang = smoothstep(p, 0.88, 0.98)
      // Shown to the camera, turned onto its face, and at the end lifted up on the lanyard
      const up = Math.max(1 - flip, hang)
      h.group.rotation.set(lerp(Math.PI, 1.86 + Math.sin(time * 0.7) * 0.04, up), 0, (-Math.PI / 2) * up, 'ZXY')
      h.group.position.set(2.0 * up, lerp(1.0, 5.6, up) + Math.sin(up * Math.PI) * 2.6 + Math.sin(time) * 0.08 * up, lerp(0, 0.5, hang))
      const slide = smoothstep(p, 0.04, 0.19)
      h.card.position.set(-0.2 - (1 - slide) * 9.5, 0.44, 0)
      const drop = smoothstep(p, 0.33, 0.44)
      h.coin.position.set(-2.6, -0.06 - (1 - drop) * 7, 0)
      h.coin.rotation.x = (1 - drop) * 2.4
      h.coin.visible = p > 0.3
      h.strap.visible = hang > 0.01
      press(pose, sensor, reach(p, [0.28, 0.37], [0.33, 0.44], [0.42, 0.51], [0.86, 0.94]))
      pose.position.x += smoothstep(p, 0.86, 0.96) * 9
      const power = smoothstep(p, 0.43, 0.46)
      const ok = smoothstep(p, 0.8, 0.83)
      h.ring.color.lerpColors(OFF, BLUE_ON, power)
      h.led.color.lerpColors(OFF, GREEN_ON, ok)
      const out = 1 - smoothstep(p, 0.85, 0.89)
      return {
        light: 1 - smoothstep(p, 0.38, 0.47) * (1 - smoothstep(p, 0.87, 0.95)),
        lines: smoothstep(p, 0.52, 0.7),
        hand: pose,
        lamp: { color: ok > 0 ? 0x35ff80 : 0x5a66ff, power: (power * 1.5 + ok * 3.5) * out, at: lampAt },
        live: { from: sensor, scan: line(p, 0.51, 0.58), lift: line(p, 0.61, 0.725), alpha: out * smoothstep(p, 0.51, 0.55) },
        pick: smoothstep(p, 0.7, 0.74),
        match: smoothstep(p, 0.74, 0.83),
        flash: bump(p, 0.83),
      }
    },
  }
}

const cr100 = (print) => {
  const group = new THREE.Group()
  const terminal = M.createTerminal()
  terminal.group.position.set(-2.4, 0, 0)
  const card = M.createCard('white')
  const pc = M.createEnrollPc(print)
  pc.group.scale.setScalar(0.92)
  pc.group.position.set(7.5, -2.2, -20.5)
  pc.group.rotation.y = -0.3
  group.add(terminal.group, card.group, pc.group)
  const pose = { position: V(0, 0, 0), rotation: new THREE.Euler() }
  const sensor = V(M.SENSOR.x + 0.2, 0.97, M.SENSOR.z)
  const lampAt = V(0.4, 2.6, 2.4)
  return {
    group,
    shots: [
      [0.0, [-9.5, 8.4, 19.5], [2.0, 3.0, 0]],
      [0.22, [-8.4, 8.6, 18.5], [2.9, 3.6, 0]],
      [0.31, [-7.6, 8.6, 17.5], [2.9, 3.4, 0]],
      [0.43, [-3.8, 8.4, 11.5], [2.2, 1.6, 0]],
      [0.54, [-3.0, 8.0, 12.5], [2.4, 2.0, 0]],
      [0.68, [-4.6, 7.6, 20.5], [1.8, 4.2, 0]],
      [0.84, [-5.4, 7.2, 20.0], [1.8, 3.9, 0]],
      [1.0, [-9.5, 8.0, 19.5], [2.0, 3.0, 0]],
    ],
    reading: 'print',
    pattern: V(1.4, 6.5, 0),
    update(p, time) {
      const slide = smoothstep(p, 0.04, 0.21)
      card.group.position.set(0.2 + (1 - slide) * 7.5, 0.86 + (1 - slide) * 1.6 * (1 - line(p, 0.04, 0.13)), 0)
      const step = reach(p, [0.15, 0.24], [0.2, 0.32], [0.3, 0.42], [0.87, 0.97])
      press(pose, sensor, step)
      const scan = line(p, 0.42, 0.53)
      const stored = p > 0.835
      pc.screen.show(stored ? 11 : p > 0.575 ? 'out' : Math.round(scan * 10))
      terminal.led.color.lerpColors(OFF, stored ? GREEN_ON : BLUE_ON, smoothstep(p, 0.2, 0.24))
      card.led.color.lerpColors(OFF, GREEN_ON, stored ? 1 : 0)
      card.ring.color.lerpColors(OFF, BLUE_ON, step.near)
      return {
        light: 1 - smoothstep(p, 0.29, 0.41) * (1 - smoothstep(p, 0.88, 0.96)),
        lines: smoothstep(p, 0.5, 0.68),
        hand: pose,
        lamp: { color: stored ? 0x35ff80 : 0x5a66ff, power: smoothstep(p, 0.3, 0.4) * 2.4 * (1 - smoothstep(p, 0.88, 0.95)), at: lampAt },
        // Read from the finger, shown in the air, then written into the card
        live: {
          from: sensor,
          scan,
          lift: line(p, 0.55, 0.66) * (1 - line(p, 0.73, 0.83)),
          alpha: smoothstep(p, 0.42, 0.46) * (1 - smoothstep(p, 0.835, 0.86)),
        },
        flash: bump(p, 0.84),
      }
    },
  }
}

// ---------------------------------------------------------------- ID + face + fingerprint

const iv100m = () => {
  const K = 0.235
  const group = new THREE.Group()
  const kiosk = M.createKiosk()
  kiosk.group.scale.setScalar(K)
  kiosk.group.rotation.y = -0.3
  const id = M.createCard('id')
  id.group.rotation.set(0, Math.PI / 2, 0)
  const feed = new THREE.Group() // moves the card along its long side into the slot
  feed.add(id.group)
  feed.position.set(-4.4, 6, 0)
  feed.rotation.x = 0
  kiosk.front.add(feed)
  group.add(kiosk.group)
  const mask = M.createFace()
  mask.points.scale.setScalar(1.6)
  mask.points.position.set(-3.3, 6.6, 4.0)
  mask.points.rotation.set(0, 0.25, 0)
  group.add(mask.points)
  group.updateMatrixWorld(true)
  const sensor = kiosk.front.localToWorld(V(5, 5.5, 0.4))
  const pose = { position: V(0, 0, 0), rotation: new THREE.Euler(0, 0, 0, 'YXZ'), scale: K * 1.15 }
  const tip = V(0, 0, 0)
  const lampAt = sensor.clone().add(V(0, 0.3, 0.8))
  return {
    group,
    shots: [
      [0.0, [-8.0, 7.0, 19.5], [0.9, 4.4, 0]],
      [0.2, [-5.5, 5.4, 12.0], [0.3, 3.4, 0.5]],
      [0.3, [-5.5, 5.6, 12.5], [0.3, 3.8, 0.5]],
      [0.4, [-4.4, 6.6, 18.0], [-1.0, 5.2, 1]],
      [0.53, [-2.6, 6.6, 18.0], [-1.0, 5.2, 1]],
      [0.64, [-3.6, 4.6, 10.5], [1.0, 2.7, 1.5]],
      [0.74, [-4.2, 5.0, 15.0], [-0.8, 4.0, 1.5]],
      [0.86, [-5.6, 5.6, 16.5], [-0.6, 4.4, 1]],
      [1.0, [-8.0, 6.4, 18.0], [0.9, 4.4, 0]],
    ],
    reading: 'print',
    pattern: V(-3.7, 5.4, 2.6),
    size: 0.55,
    update(p, time) {
      const slide = smoothstep(p, 0.05, 0.26)
      feed.position.z = lerp(17, -3.2, slide)
      feed.position.y = 6 + (1 - slide) * 5
      feed.rotation.x = (1 - smoothstep(p, 0.05, 0.17)) * 1.1
      const faceIn = smoothstep(p, 0.3, 0.38) * (1 - smoothstep(p, 0.54, 0.59))
      mask.points.visible = faceIn > 0.01
      mask.uniforms.uAlpha.value = faceIn
      mask.uniforms.uScan.value = lerp(1.5, -1.5, line(p, 0.4, 0.51))
      mask.points.rotation.y = 0.25 + Math.sin(time * 0.5) * 0.08
      kiosk.eye.color.setRGB(0.1, 0.12, 1.2).multiplyScalar(0.15 + faceIn)
      // The finger comes from the visitor's side and rests on the reader
      const { come, open, near, waits } = reach(p, [0.49, 0.555], [0.535, 0.615], [0.6, 0.65], [0.84, 0.94])
      const away = (1 - near) * lerp(1, 0.3, come)
      pose.open = open
      pose.waits = waits * 0.5
      const s = pose.scale
      pose.rotation.set(0, -1.1, 0.34)
      tip.set(-1.0, 0.72, 0).multiplyScalar(s)
      const c = Math.cos(1.1)
      const n = Math.sin(1.1)
      pose.position.set(sensor.x + tip.x * c + away * 7 * c, sensor.y + tip.y + away * 2.4, sensor.z + tip.x * n + away * 9 * n)
      const read = smoothstep(p, 0.62, 0.65) * (1 - smoothstep(p, 0.86, 0.9))
      kiosk.pad.color.setRGB(0.03, 0.2 + read * 0.9, 0.1 + read * 0.25)
      kiosk.screen.show(p < 0.28 ? 0 : p < 0.53 ? 1 : p < 0.83 ? 2 : 3)
      const out = 1 - smoothstep(p, 0.84, 0.88)
      return {
        light: 1 - smoothstep(p, 0.28, 0.38) * (1 - smoothstep(p, 0.86, 0.95)),
        lines: smoothstep(p, 0.34, 0.5),
        hand: come > 0.001 ? pose : undefined,
        lamp: { color: 0x35ff80, power: read * 0.7, at: lampAt },
        live: { from: sensor, scan: line(p, 0.63, 0.68), lift: line(p, 0.68, 0.76), alpha: out * smoothstep(p, 0.63, 0.66) },
        pick: smoothstep(p, 0.75, 0.78),
        match: smoothstep(p, 0.77, 0.83),
        flash: bump(p, 0.83),
      }
    },
  }
}

/** Products that read a fingerprint; their stories are given its picture */
export const PRINTS = ['sc-100p', 'cc-100', 'cr-100', 'iv-100m']

export const STORIES = {
  'st-100v': st100v,
  'pl-101v': pl101v,
  'sw-100v': sw100v,
  'cw-100v': cw100v,
  'sc-100p': sc100p,
  'cc-100': cc100,
  'cr-100': cr100,
  'iv-100m': iv100m,
}
