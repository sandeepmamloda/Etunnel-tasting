import * as THREE from 'three'

// How the products move. Each turns to the front while the camera comes close; once that stands, it sways slowly to show its sides, and
// anyone can take it by hand: a drag turns and tips it, a click spins it round once.

const { clamp, lerp } = THREE.MathUtils
const TURN = Math.PI * 2
const COME = 1.2 // radians it is turned away while the camera is far
const SWAY = 0.5 // radians to either side
const PACE = 0.85 // radians of the sway's sine in a second
const WAIT = 1.4 // seconds after a drag before the product goes back
const FOLLOW = 15 // how fast the product comes after the hand: most of the way in a tenth of a second
const settle = (x, k) => (Math.abs(x) < 1e-4 ? 0 : x * k)

/** Puts `things`, that stand in `bay`, on a point of their own to turn round. shadow: the soft one under them */
export function createTurner(bay, box, things, shadow) {
  const middle = box.getCenter(new THREE.Vector3())
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5)
  const pivot = new THREE.Group()
  pivot.position.copy(middle)
  for (const o of things) {
    o.position.sub(middle)
    pivot.add(o)
  }
  bay.add(pivot)
  const under = new THREE.Group() // the shadow turns with it
  under.position.set(middle.x, 0, middle.z)
  shadow.position.x -= middle.x
  shadow.position.z -= middle.z
  shadow.material = shadow.material.clone()
  const dark = shadow.material.opacity
  under.add(shadow)
  bay.add(under)
  for (const g of [pivot, under]) g.traverse((o) => o.layers.enable(1)) // what is drawn again and again at rest

  const flat = half.y / half.x < 0.3 // a card shows nothing of itself lying down: it is tipped towards the camera
  if (flat) pivot.rotation.order = 'YXZ' // tipped first, so that turning shows its edges
  const light = half.x < 0.08 // small enough to pick up; what is larger, or a set, only turns on its stand
  // The hand moves yaw and tip; what is seen (atYaw, atTip) glides after them, as the page does after the wheel
  const hand = { yaw: 0, tip: 0, atYaw: 0, atTip: 0, from: 0, sway: 0, speed: 0, spin: 0, held: false, free: 9, calm: 0, awake: 0, phase: 0 }
  let before = ''

  return {
    pivot,
    under,
    middle,
    half,
    hold() {
      // It is taken as it stands: its own movement becomes the hand's, so that nothing else turns it meanwhile
      const own = hand.sway + hand.spin
      hand.yaw += own
      hand.atYaw += own
      hand.from = hand.yaw
      hand.sway = hand.spin = hand.speed = 0
      hand.calm = 1
      hand.held = true
    },
    drag(x, y) {
      hand.yaw += x
      if (light) hand.tip = clamp(hand.tip + y, -0.5, flat ? 0.45 : 0.9)
    },
    release(click) {
      hand.held = false
      hand.free = 0
      hand.speed = click ? 0 : clamp(hand.speed, -9, 9)
      if (click) hand.spin -= TURN
    },
    /** close: 0 far away, 1 the camera stands before it. side: -1 on the way to it, 1 past it. Returns whether it moved */
    move(dt, close, side, still, resting) {
      if (hand.held) {
        // Measured from picture to picture, for the mouse reports unevenly. Held still, then let go: no throw
        if (dt > 0) hand.speed = lerp(hand.speed, (hand.yaw - hand.from) / dt, 1 - Math.exp(-dt * 18))
        hand.from = hand.yaw
      } else {
        hand.free += dt
        hand.yaw += hand.speed * dt
        hand.speed = settle(hand.speed, Math.exp(-dt * 2.4))
        if (hand.free > WAIT || close < 0.5) {
          const round = TURN * Math.round(hand.yaw / TURN) // the short way back
          hand.yaw -= round
          hand.atYaw -= round
          hand.yaw = settle(hand.yaw, Math.exp(-dt * 2.2))
          hand.tip = settle(hand.tip, Math.exp(-dt * 2.2))
        }
      }
      const near = Math.exp(-dt * FOLLOW)
      hand.atYaw = hand.yaw + settle(hand.atYaw - hand.yaw, near)
      hand.atTip = hand.tip + settle(hand.atTip - hand.tip, near)
      hand.spin = settle(hand.spin, Math.exp(-dt * 3))
      const calm = hand.held || hand.free < WAIT ? 1 : 0
      hand.calm = lerp(hand.calm, calm, 1 - Math.exp(-dt * 3))
      // It begins from standing still, and only when the camera does
      hand.awake = resting && close > 0.99 ? hand.awake + (1 - hand.awake) * (1 - Math.exp(-dt * 1.2)) : settle(hand.awake, Math.exp(-dt * 5))
      hand.phase = hand.awake ? hand.phase + dt * PACE : 0
      hand.sway = still ? 0 : SWAY * Math.sin(hand.phase) * hand.awake * (1 - hand.calm)
      const arrive = still ? 0 : COME * (1 - close) * side
      const yaw = arrive + hand.sway + hand.atYaw + hand.spin
      const tip = (flat ? 0.55 * close : 0) + hand.atTip
      const now = `${yaw.toFixed(4)} ${tip.toFixed(4)}`
      if (now === before) return false
      before = now
      pivot.rotation.set(tip, yaw, 0)
      pivot.updateMatrix()
      const e = pivot.matrix.elements
      const lift = Math.abs(e[1]) * half.x + Math.abs(e[5]) * half.y + Math.abs(e[9]) * half.z - half.y // its lowest corner stays on the stone
      pivot.position.y = middle.y + Math.max(0, lift)
      under.rotation.y = yaw
      shadow.material.opacity = dark / (1 + Math.max(0, lift) * 14)
      return true
    },
  }
}
