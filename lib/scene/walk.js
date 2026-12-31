import * as THREE from 'three'

// The homepage's camera: from the opening view past the eight products. The scroll moves it, and showroom.js lets it lean a little after the cursor. Between two products
// it stands back and shows the hall, at a product it goes in close.

export const N = 8 // products
export const GAP = 16 // metres from one to the next

const { clamp, lerp, smoothstep } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
/** 0 before a, 1 after b, and no jerk at either end */
const ease = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * t * (t * (6 * t - 15) + 10)
}

const OPENING = { position: V(0.9, 1.62, 7.6), aim: V(0.6, 1.42, 0.2), lens: 25 }
const WIDE = { position: V(-0.1, 1.55, 4.3), aim: V(-0.02, 1.22, 0), lens: 28 }
const CLOSE = 40 // mm, on a sensor 36 mm wide
/** Where the close camera stands, seen from the product: what lies flat is seen from higher up */
const from = (size) => V(-0.24, lerp(0.95, 0.34, smoothstep(size.y / size.x, 0.12, 0.6)), 1).normalize()
const ROOM = { across: 0.44, up: 0.72 } // the share of the picture that the product may fill

/** boxes: what to show at each product, in the place of its own bay */
export function createWalk(boxes) {
  const size = V()
  const stops = boxes.map((box, i) => {
    box.getSize(size)
    const aim = box.getCenter(V())
    const away = Math.max(size.x / (36 / CLOSE) / ROOM.across, (size.y + size.z * 0.4) / (20.25 / CLOSE) / ROOM.up) + size.z / 2
    aim.x += i * GAP
    return { aim, position: aim.clone().addScaledVector(from(size), away) }
  })
  const view = { position: V(), aim: V(), lens: 0 }

  /** p: the scroll. 0 is the opening, then comes one product every eighth */
  return function walk(p) {
    const q = p * N
    const at = clamp(q - 1, 0, N - 1)
    const i = Math.min(Math.floor(at), N - 2)
    const place = i + ease(at - i, 0.14, 0.86)
    const nearest = Math.round(place)
    const near = ease(q, 0.08, 0.92)
    const between = Math.abs(at - Math.round(at)) // in scroll, so that it goes on moving with the wheel
    const close = near * (1 - ease(between, 0.05, 0.36))

    view.position.copy(WIDE.position)
    view.position.x += place * GAP
    view.position.z += 0.9 * Math.sin(Math.PI * (place - Math.floor(place)))
    view.aim.copy(WIDE.aim)
    view.aim.x += place * GAP
    const s = stops[nearest]
    view.position.lerp(s.position, close)
    view.aim.lerp(s.aim, close)
    view.lens = lerp(WIDE.lens, CLOSE, close)
    if (near < 1) {
      view.position.lerp(OPENING.position, 1 - near)
      view.aim.lerp(OPENING.aim, 1 - near)
      view.lens = lerp(OPENING.lens, view.lens, near)
    }
    return { view, nearest, close, side: Math.sign(q - 1 - nearest) }
  }
}
