import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { LOGO, LOGO_W } from './logo'
import { enrollScreen, idFace, kioskScreen, pcScreen, walletScreen } from './screens'

// Stand-ins shaped from Etunnel's product photos and published sizes. 1 unit = 1 cm.
// Replace with the real CAD exports when available.

const mat = (color, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const glow = (color) => new THREE.MeshBasicMaterial({ color })

function add(parent, g, m, x = 0, y = 0, z = 0, shadow = true) {
  const mesh = new THREE.Mesh(g, m)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = shadow
  parent.add(mesh)
  return mesh
}
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01))

function plate(w, d, r, holes = []) {
  const path = (p, cx, cy, a, b, c) => {
    const x = a / 2
    const y = b / 2
    p.moveTo(cx - x + c, cy - y).lineTo(cx + x - c, cy - y)
    p.absarc(cx + x - c, cy - y + c, c, -Math.PI / 2, 0, false)
    p.absarc(cx + x - c, cy + y - c, c, 0, Math.PI / 2, false)
    p.absarc(cx - x + c, cy + y - c, c, Math.PI / 2, Math.PI, false)
    p.absarc(cx - x + c, cy - y + c, c, Math.PI, Math.PI * 1.5, false)
    return p
  }
  const s = path(new THREE.Shape(), 0, 0, w, d, r)
  for (const [x, z, a, b, c] of holes) s.holes.push(path(new THREE.Path(), x, -z, a, b, c))
  return s
}
/** A flat sheet lying in xz, from y = 0 up to `h` */
function sheet(shape, h, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, h - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  })
  g.translate(0, 0, bevel)
  g.rotateX(-Math.PI / 2)
  return g
}
/** The wordmark lying flat, readable from +z */
function word(parent, width, m, x, y, z, flat = true) {
  const w = add(parent, new THREE.ShapeGeometry(LOGO()), m, x, y, z, false)
  w.scale.setScalar(width / LOGO_W)
  if (flat) w.rotation.x = -Math.PI / 2
  return w
}
const face = (w, h, map) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: 0xd4d4dc }))

/** PL-101V desk cradle: 1.3 to the seat, two USB-C ports */
export function createCradle() {
  const g = new THREE.Group()
  const body = mat(0x24262c, 0.58, 0.25)
  const port = mat(0x050507, 0.3)
  const metal = mat(0xb8bcc8, 0.25, 0.9)
  add(g, rbox(8.4, 1.3, 5.2, 0.4), body, 0, 0.65, 0)
  for (const s of [-1, 1]) {
    add(g, rbox(8.0, 0.9, 0.95, 0.22), body, 0, 1.45, s * 2.0)
    for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(7.4, 0.03, 0.05), port, 0, 1.905, s * (1.76 + i * 0.16), false)
  }
  for (const y of [0.42, 0.9]) {
    add(g, rbox(0.12, 0.34, 1.05, 0.05), metal, -4.17, y, 0, false)
    add(g, rbox(0.12, 0.24, 0.92, 0.05), port, -4.2, y, 0, false)
  }
  return g
}

/** Wireless pack: 6.7 x 4 cm, 1.3 high. Contacts face up. */
export function createPack() {
  const g = new THREE.Group()
  const shell = mat(0xc4a488, 0.5, 0.25)
  add(g, rbox(6.7, 1.3, 4.0, 0.45), shell, 0, 0.65, 0)
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(g, rbox(0.1, 0.1, 3.0, 0.045), shell, s * 3.35, 0.32 + i * 0.17, 0, false)
  for (const s of [-1, 1]) add(g, rbox(5.6, 0.8, 0.06, 0.03), mat(0xe4e6ec, 0.34), 0, 0.65, s * 2.0, false)
  add(g, rbox(0.1, 0.28, 0.95, 0.045), mat(0x08080a, 0.3), -3.39, 0.66, 0, false)
  add(g, sheet(plate(5.7, 2.7, 0.3), 0.02), mat(0xe4e6ec, 0.4), 0, 1.3, 0, false)
  for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16), mat(0xd9b56a, 0.25, 0.9), -0.6 + i * 0.4, 1.33, 0, false)
  return g
}

/** An open laptop. The screen is 21 x 13. */
export function createLaptop(screen) {
  const g = new THREE.Group()
  const alu = mat(0x9fa5b6, 0.62, 0.35)
  add(g, rbox(22.4, 0.6, 14.6, 0.28), alu, 0, 0.3, 7.4)
  const keys = add(g, sheet(plate(19, 6.6, 0.3), 0.02), mat(0x23252e, 0.6), 0, 0.61, 5.2, false)
  keys.name = 'keys'
  add(g, sheet(plate(7, 4, 0.3), 0.02), mat(0x8d93a5, 0.65, 0.2), 0, 0.61, 11.6, false)
  const lid = new THREE.Group()
  lid.position.set(0, 0.5, 0.2)
  lid.rotation.x = -0.24
  g.add(lid)
  add(lid, rbox(22.4, 14.4, 0.4, 0.18), alu, 0, 7.2, -0.2)
  add(lid, new THREE.PlaneGeometry(21.8, 13.8), mat(0x08090f, 0.25), 0, 7.2, 0.01, false)
  const f = face(20.9, 13.06, screen.texture)
  f.position.set(0, 7.3, 0.03)
  lid.add(f)
  return { group: g, screen }
}
export const createPc = () => createLaptop(pcScreen())
export const createEnrollPc = (print) => createLaptop(enrollScreen(print))

export function createPhone() {
  const group = new THREE.Group()
  const screen = walletScreen()
  add(group, rbox(7.4, 15.2, 0.8, 0.38), mat(0x2a2c38, 0.3, 0.7))
  const s = plate(6.9, 14.7, 0.8)
  const g = new THREE.ShapeGeometry(s, 10)
  const p = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6.9 + 0.5, p.getY(i) / 14.7 + 0.5)
  add(group, g, new THREE.MeshBasicMaterial({ map: screen.texture }), 0, 0, 0.41, false)
  return { group, screen }
}

/** Blocks standing for the assets a hardware wallet protects */
export function createBlocks(n) {
  const group = new THREE.Group()
  const cubes = Array.from({ length: n }, () => {
    const cube = new THREE.Group()
    const shell = new THREE.MeshStandardMaterial({ color: 0x3a3e63, roughness: 0.22, metalness: 0.6, emissive: 0x3038ff, emissiveIntensity: 0 })
    add(cube, rbox(1.5, 1.5, 1.5, 0.2), shell)
    const mark = new THREE.MeshBasicMaterial({ color: 0x8f95cf })
    word(cube, 1.05, mark, 0, 0, 0.76, false)
    group.add(cube)
    return { cube, shell, mark }
  })
  return { group, cubes }
}

/** Fingerprint smart card, 85.6 x 54 mm, lying face up. The sensor sits near the right end. */
export const SENSOR = new THREE.Vector3(3.15, 0.09, 1.55)
export function createCard(style = 'slate') {
  const group = new THREE.Group()
  const look = { slate: mat(0x4d5f6d, 0.5, 0.4), white: mat(0xd9dce6, 0.75), id: mat(0x2a9fdc, 0.42) }[style]
  add(group, sheet(plate(8.56, 5.4, 0.32), 0.08, 0.012), look)
  const top = 0.083
  const gold = mat(0xd8b566, 0.28, 0.85)
  if (style !== 'id') {
    add(group, sheet(plate(1.25, 1.1, 0.16), 0.008), gold, -2.95, top, 0.1, false)
    const cut = mat(0x7d6530, 0.5, 0.5)
    for (const z of [-0.18, 0.18]) add(group, new THREE.BoxGeometry(1.2, 0.004, 0.025), cut, -2.95, top + 0.01, 0.1 + z, false)
    add(group, new THREE.BoxGeometry(0.025, 0.004, 1.05), cut, -2.95, top + 0.01, 0.1, false)
  }
  word(group, 2.7, new THREE.MeshBasicMaterial({ color: style === 'white' ? 0x4b53e6 : 0xeef0fa }), -2.25, top + 0.004, -1.85)
  const ring = glow(0x8a93a5)
  add(group, sheet(plate(1.14, 1.14, 0.12), 0.012), ring, SENSOR.x, top, SENSOR.z, false)
  add(group, sheet(plate(1.02, 1.02, 0.08), 0.012), mat(0x0b0c12, 0.18), SENSOR.x, top + 0.006, SENSOR.z, false)
  const led = glow(0x8a93a5)
  const dot = add(group, new THREE.CylinderGeometry(0.11, 0.11, 0.02, 24), led, 2.3, top + 0.005, -0.9, false)
  dot.name = 'led'
  return { group, led, ring }
}

/** Desk reader: its field powers the card */
export function createReader() {
  const group = new THREE.Group()
  add(group, rbox(10.2, 0.7, 7.0, 0.3), mat(0x23252d, 0.62, 0.15), 0, 0.35, 0)
  const rings = Array.from({ length: 4 }, () => {
    const m = new THREE.MeshBasicMaterial({ color: 0x5a66ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    const r = add(group, new THREE.RingGeometry(0.975, 1, 96), m, 0, 0.8, 0, false)
    r.rotation.x = -Math.PI / 2
    return r
  })
  return { group, rings }
}

/** CC-100 holder, 105 x 63 x 10 mm. Front faces up; the back leaves the card's sensor open. */
export function createHolder() {
  const group = new THREE.Group()
  const blue = mat(0x1f56cf, 0.45)
  const deep = mat(0x1a48b2, 0.5)
  // Front frame, middle rim, back plate
  add(group, sheet(plate(10.5, 6.3, 0.45, [[-0.45, 0, 7.7, 4.6, 0.25]]), 0.32, 0.05), blue, 0, 0.68, 0)
  add(group, sheet(plate(10.5, 6.3, 0.45, [[-0.2, 0, 8.7, 5.5, 0.2]]), 0.4), deep, 0, 0.3, 0)
  add(group, sheet(plate(10.5, 6.3, 0.45, [[2.35, 0, 4.0, 5.0, 0.25]]), 0.32, 0.05), blue, 0, 0, 0)
  word(group, 1.7, glow(0xffffff), 4.32, 1.006, 0).rotation.z = Math.PI / 2
  // Card inside: the ID on the front, the sensor on the back
  const card = new THREE.Group()
  const { group: back, led, ring } = createCard('id')
  back.rotation.x = Math.PI
  card.add(back)
  const id = face(8.3, 5.2, idFace())
  id.rotation.x = -Math.PI / 2
  id.position.y = 0.012
  card.add(id)
  group.add(card)
  // Battery bay on the back
  add(group, new THREE.CylinderGeometry(1.22, 1.22, 0.06, 48), deep, -2.6, -0.02, 0, false)
  const bay = add(group, new THREE.TorusGeometry(1.2, 0.05, 8, 64), blue, -2.6, -0.04, 0, false)
  bay.rotation.x = Math.PI / 2
  const coin = new THREE.Group()
  add(coin, new THREE.CylinderGeometry(1, 1, 0.16, 48), mat(0xc9ccd6, 0.25, 0.95))
  add(coin, new THREE.CylinderGeometry(0.82, 0.82, 0.18, 48), mat(0xb4b8c4, 0.35, 0.9))
  group.add(coin)
  // Lanyard, from the left end
  const strap = new THREE.Group()
  const cloth = mat(0x2a3aa8, 0.8)
  cloth.side = THREE.DoubleSide
  add(strap, new THREE.TorusGeometry(0.35, 0.07, 8, 32), mat(0xc9ccd6, 0.25, 0.9), -5.55, 0.5, 0)
  for (const s of [-1, 1]) {
    const band = add(strap, new THREE.BoxGeometry(18, 0.06, 0.95), cloth, -14.4, 0.5, s * 2.3)
    band.rotation.y = s * 0.26
  }
  group.add(strap)
  return { group, card, coin, strap, led, ring }
}

/** CR-100 terminal: the card goes in from the right */
export function createTerminal() {
  const group = new THREE.Group()
  const white = mat(0xe6e8ef, 0.35)
  add(group, rbox(7.6, 0.85, 7.4, 0.35), white, 0, 0.43, 0)
  add(group, rbox(7.6, 0.95, 7.4, 0.4), white, 0, 1.4, 0)
  add(group, rbox(7.3, 0.16, 7.1, 0.05), mat(0x3a3d4a, 0.5), 0, 0.89, 0)
  word(group, 2.6, glow(0x9aa0b5), -1.2, 1.881, 2.4)
  const led = glow(0x9aa0b5)
  add(group, sheet(plate(0.9, 0.16, 0.08), 0.01), led, 2.6, 1.878, 2.4, false)
  return { group, led }
}

/** IV-100M, 204 x 376 x 214 mm, drawn in real cm and scaled down by the story */
export function createKiosk() {
  const group = new THREE.Group()
  const body = mat(0x43464e, 0.42, 0.4)
  const s = new THREE.Shape()
  s.moveTo(10.4, 0).lineTo(3.4, 37.3).lineTo(-0.6, 37.3).lineTo(-3.6, 12.5).lineTo(-10.4, 11).lineTo(-10.4, 0).closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 19.6, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 4 })
  g.translate(0, 0, -9.8)
  g.rotateY(-Math.PI / 2)
  add(group, g, body)
  const front = new THREE.Group()
  front.position.set(0, 0, 10.82)
  front.rotation.x = -Math.atan2(7, 37.3)
  group.add(front)
  add(front, rbox(18.6, 29, 0.3, 0.14), mat(0x07080c, 0.12), 0, 23, 0)
  const screen = kioskScreen()
  const f = face(13.6, 21.76, screen.texture)
  f.position.set(0, 21.6, 0.17)
  front.add(f)
  const cam = add(front, new THREE.CylinderGeometry(0.95, 0.95, 0.3, 32), mat(0x1c1f2c, 0.1, 0.6), 0, 35.2, 0.1, false)
  cam.rotation.x = Math.PI / 2
  const eye = glow(0x2a2f55)
  add(front, new THREE.CircleGeometry(0.42, 32), eye, 0, 35.2, 0.27, false)
  // Card slot, fingerprint reader
  add(front, rbox(6.6, 1.2, 0.3, 0.14), mat(0x2a2c33, 0.5), -4.4, 6, 0)
  add(front, rbox(5.7, 0.28, 0.32, 0.1), mat(0x020203, 0.4), -4.4, 6, 0.02, false)
  add(front, rbox(4.4, 5, 0.3, 0.14), mat(0x15161b, 0.4), 5, 5.4, 0)
  const pad = glow(0x0d3a24)
  add(front, new THREE.PlaneGeometry(2.8, 3.2), pad, 5, 5.5, 0.17, false)
  word(front, 3.6, glow(0xb5bacb), 5, 1.6, 0.2, false)
  return { group, front, screen, pad, eye }
}

/** A neutral mask made of points: stands for anyone's face */
export function createFace() {
  const W = 84
  const H = 112
  const pos = []
  const g2 = (x, y, a, b) => Math.exp(-((x / a) ** 2) - (y / b) ** 2)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const u = (i / (W - 1)) * 2 - 1
      const y = 1.36 - (j / (H - 1)) * 2.72
      const wide = 0.98 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y) / 1.38, 2.6)), 0.5) * (y < 0 ? 1 - 0.24 * (y / 1.36) ** 2 : 1)
      const x = u * wide
      if (wide < 0.12) continue
      let z = 0.82 * Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - (y / 1.5) ** 2))
      const t = THREE.MathUtils.clamp((0.34 - y) / 0.5, 0, 1)
      if (y > -0.2) z += 0.27 * t * Math.exp(-((x / (0.09 + 0.09 * t)) ** 2))
      z -= 0.15 * (g2(Math.abs(x) - 0.36, y - 0.27, 0.19, 0.1) - 0.45 * g2(Math.abs(x) - 0.36, y - 0.26, 0.1, 0.05))
      z += 0.06 * g2(Math.abs(x) - 0.36, y - 0.46, 0.24, 0.07)
      z += 0.085 * (g2(x, y + 0.5, 0.26, 0.05) + g2(x, y + 0.64, 0.22, 0.055)) - 0.03 * g2(x, y + 0.57, 0.28, 0.018)
      z += 0.09 * g2(x, y + 0.98, 0.24, 0.16)
      pos.push(x, y, z)
    }
  // Relief: each point is lit by the slope of the mask around it
  const shade = []
  const cols = W
  const light = new THREE.Vector3(-0.5, 0.55, 0.67)
  for (let i = 0; i < pos.length / 3; i++) {
    const at = (k) => new THREE.Vector3().fromArray(pos, 3 * THREE.MathUtils.clamp(k, 0, pos.length / 3 - 1))
    const n = at(i + 1)
      .sub(at(i - 1))
      .cross(at(i - cols).sub(at(i + cols)))
      .normalize()
    shade.push(Math.pow(Math.max(0, n.dot(light)), 1.8))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1))
  g.computeBoundingSphere()
  const uniforms = { uScan: { value: 2 }, uAlpha: { value: 0 }, uPx: { value: 1 } }
  const points = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uScan;
        uniform float uHalf;
        attribute float shade;
        varying float vA; varying float vLine;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float s = length(modelMatrix[0].xyz);
          gl_PointSize = max(1.6, s * 0.0125 * projectionMatrix[1][1] * uHalf / -mv.z);
          vLine = exp(-pow((position.y - uScan) * 11.0, 2.0));
          float side = smoothstep(0.0, 0.5, position.z);
          vA = mix(0.35, 1.0, step(uScan, position.y)) * (0.05 + 1.1 * shade) * (0.3 + 0.7 * side) + vLine * 0.6;
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uAlpha;
        varying float vA; varying float vLine;
        void main() {
          float a = smoothstep(1.0, 0.6, length(gl_PointCoord - 0.5) * 2.0) * vA * uAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(vec3(0.16, 0.20, 1.0), vec3(0.9, 0.92, 1.2), vLine), a);
        }`,
    }),
  )
  uniforms.uHalf = { value: 540 } // half the picture's height in pixels
  points.onBeforeRender = (renderer) => {
    const target = renderer.getRenderTarget()
    uniforms.uHalf.value = (target ? target.height : renderer.domElement.height) / 2
  }
  return { points, uniforms }
}
