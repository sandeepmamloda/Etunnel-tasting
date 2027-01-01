import * as THREE from 'three'

// Where the camera of /biometric/ goes: it stands before the finished building, comes in through the doors, and then the
// scroll takes it down the aisle, from one desk to the next on the other side.

export const N = 8 // products
const FLOOR = 0.45
const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
/** 0 before a, 1 after b, and no jerk at either end */
export const ease = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * t * (t * (6 * t - 15) + 10)
}

// The approved picture of the building: its camera looks 32 degrees to the right, 42.6 mm on a sensor 36 mm wide. The
// horizon lies low in it (rise: how far from the middle, as a part of the picture's height, which is half its width)
export const OUTSIDE = { position: V(-38, 1.4, 46.2), turn: degToRad(32), lens: 42.6, rise: 0.208 }
export const OPENING = { position: V(0, FLOOR + 1.62, -0.5), aim: V(0, FLOOR + 1.5, -12), lens: 21 }
/** While the next section of the page comes up: back in the aisle, before the reception with the company's name */
const EXIT = { position: V(0, FLOOR + 1.7, -16), aim: V(0, FLOOR + 2.15, -28), lens: 27 }
const WALK = new THREE.CatmullRomCurve3([OUTSIDE.position, V(-21, 1.55, 31), V(-7, 1.75, 17.5), V(-0.5, 2.05, 7), V(0, FLOOR + 1.62, 1.6), OPENING.position], false, 'centripetal')
const FIRST = OUTSIDE.position.clone().add(V(Math.sin(OUTSIDE.turn) * 45, 0, -Math.cos(OUTSIDE.turn) * 45))

/** The way in. k: 0 before the building, 1 in the hall */
export function comeIn(k, view) {
  const s = ease(k, 0, 1)
  WALK.getPointAt(s, view.position)
  view.aim.lerpVectors(FIRST, OPENING.aim, ease(k, 0.02, 0.8))
  view.lens = lerp(OUTSIDE.lens, OPENING.lens, ease(k, 0.12, 0.95))
  view.rise = OUTSIDE.rise * (1 - ease(k, 0, 0.7))
  view.aside = ease(k, 0.45, 1) // room for the text on the left
  return view
}

const CLOSE = 36 // mm
const ROOM = { across: 0.36, up: 0.6 } // the share of the picture that the product may fill

/** bays: for each desk { place: Object3D on the floor below the product, box: the product in it, side: -1 left of the aisle, 1 right } */
export function createPath(bays) {
  const size = V()
  const stops = bays.map(({ place, box, side }) => {
    box.getSize(size)
    const aim = box.getCenter(V())
    const from = V(-side * 0.2, lerp(0.62, 0.19, smoothstep(size.y / size.x, 0.12, 0.42)), 1).normalize()
    const away = Math.max(size.x / (36 / CLOSE) / ROOM.across, (size.y + size.z * 0.4) / (20.25 / CLOSE) / ROOM.up) + size.z / 2
    const position = aim.clone().addScaledVector(from, Math.max(away, 0.5))
    place.updateWorldMatrix(true, false)
    return { aim: aim.applyMatrix4(place.matrixWorld), position: position.applyMatrix4(place.matrixWorld), foot: V().setFromMatrixPosition(place.matrixWorld) }
  })
  const view = { position: V(), aim: V(), lens: 0, rise: 0, aside: 1, lift: 0 }
  const [wide, look] = [V(), V()]
  /** Between two desks: back in the aisle, with both of them in sight */
  function back(place) {
    const i = Math.min(Math.floor(place), N - 2)
    const k = place - i
    const [a, b] = [stops[i].foot, stops[i + 1].foot]
    wide.set(lerp(-a.x, -b.x, k) * 0.16, FLOOR + 1.66, lerp(a.z, b.z, k) + 3.5)
    look.set(lerp(a.x, b.x, ease(k, 0.1, 0.9)) * 0.72, FLOOR + 1.12, lerp(a.z, b.z, k) - 0.6)
  }

  /** p: the scroll. 0 is the opening, then comes one product every eighth. Another eighth leads back from the last one */
  return function path(p) {
    const q = p * N
    const at = clamp(q - 1, 0, N - 1)
    const i = Math.min(Math.floor(at), N - 2)
    const place = i + ease(at - i, 0.14, 0.86)
    const nearest = Math.round(place)
    const near = ease(q, 0.08, 0.92)
    const between = Math.abs(at - Math.round(at)) // in scroll, so that it goes on moving with the wheel
    const gone = ease(q - N, 0, 0.9)
    const close = near * (1 - ease(between, 0.05, 0.4)) * (1 - gone)
    back(place)
    const s = stops[nearest]
    view.position.lerpVectors(gone ? EXIT.position : wide, s.position, close)
    view.aim.lerpVectors(gone ? EXIT.aim : look, s.aim, close)
    view.lens = lerp(gone ? EXIT.lens : 25, CLOSE, close)
    view.aside = 1 - gone
    view.lift = 0.46 * clamp(q - N, 0, 1) // what is looked at stays in the middle of the part that is still to be seen
    if (near < 1) {
      view.position.lerp(OPENING.position, 1 - near)
      view.aim.lerp(OPENING.aim, 1 - near)
      view.lens = lerp(OPENING.lens, view.lens, near)
    }
    return { view, nearest, close, side: Math.sign(q - 1 - nearest) }
  }
}
