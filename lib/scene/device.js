import * as THREE from 'three'
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { LOGO, LOGO_H, LOGO_W } from './logo'

// Stand-in for the ETUNNEL-ST-100V, shaped from product photos and the published
// size (33 x 65 x 52 mm). 1 unit = 1 cm. Replace with the real CAD export when available.
const L = 6.5
const H = 5.2
const TOP = 1.65 // half width at the top
const BOTTOM = 1.2 // half width at the base
const FLOOR = 2.75 // height of the channel floor

const halfWidth = (y) => BOTTOM + ((TOP - BOTTOM) * y) / H

function arc(cz, cy, r, a0, a1, n) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n
    return [cz + Math.cos(a) * r, cy + Math.sin(a) * r]
  })
}

/** U-shaped channel wall, from the top of the right side round to the top of the left side */
function channel(half, floor, top) {
  const r = half * 0.86
  const wall = Array.from({ length: 6 }, (_, i) => [half, top + ((floor + r - top) * i) / 6])
  return [
    ...wall,
    ...arc(half - r, floor + r, r, 0, -Math.PI / 2, 12),
    ...arc(-half + r, floor + r, r, -Math.PI / 2, -Math.PI, 12),
    ...wall.reverse().map(([z, y]) => [-z, y]),
  ]
}

/** Sweeps a closed profile along x with softened end edges, then rounds the corners seen from the side */
function loft(profile, length, edge, corner, pivot, top) {
  const pts = profile.map(([z, y]) => new THREE.Vector2(z, y)).filter((p, i, a) => p.distanceTo(a[(i + a.length - 1) % a.length]) > 1e-4)
  if (THREE.ShapeUtils.area(pts) < 0) pts.reverse()
  const n = pts.length
  const normals = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n]
    const b = pts[(i + 1) % n]
    const d1 = p.clone().sub(a).normalize()
    const d2 = b.clone().sub(p).normalize()
    const m = d1.add(d2).normalize()
    return new THREE.Vector2(m.y, -m.x)
  })
  const stations = []
  const half = length / 2
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2)
    stations.push([-half + edge * (1 - Math.cos(a)), edge * (1 - Math.sin(a))])
  }
  for (let i = 1; i < 12; i++) stations.push([-half + edge + corner * (1 - Math.cos((i / 12) * (Math.PI / 2))), 0])
  stations.push([0, 0])
  const all = [
    ...stations,
    ...stations
      .slice(0, -1)
      .reverse()
      .map(([x, e]) => [-x, e]),
  ]

  const pos = []
  const drop = (x) => {
    const d = Math.abs(x) - (half - corner)
    return d > 0 ? corner - Math.sqrt(Math.max(0, corner * corner - d * d)) : 0
  }
  for (const [x, inset] of all)
    for (let i = 0; i < n; i++) {
      const z = pts[i].x - normals[i].x * inset
      let y = pts[i].y - normals[i].y * inset
      if (y > pivot) y = pivot + ((y - pivot) * (top - drop(x) - pivot)) / (top - pivot)
      pos.push(x, y, z)
    }
  const index = []
  for (let s = 0; s < all.length - 1; s++)
    for (let i = 0; i < n; i++) {
      const a = s * n + i
      const b = s * n + ((i + 1) % n)
      index.push(a, a + n, b, b, a + n, b + n)
    }
  const last = (all.length - 1) * n
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
    index.push(a, b, c, last + a, last + c, last + b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  return toCreasedNormals(mergeVertices(g, 1e-4), 0.62)
}

function roundedRect(w, h, rTop, rBottom) {
  const s = new THREE.Shape()
  const x = w / 2
  const y = h / 2
  s.moveTo(-x + rBottom, -y).lineTo(x - rBottom, -y)
  s.absarc(x - rBottom, -y + rBottom, rBottom, -Math.PI / 2, 0, false)
  s.absarc(x - rTop, y - rTop, rTop, 0, Math.PI / 2, false)
  s.absarc(-x + rTop, y - rTop, rTop, Math.PI / 2, Math.PI, false)
  s.absarc(-x + rBottom, -y + rBottom, rBottom, Math.PI, Math.PI * 1.5, false)
  return s
}

/** dark: the black PL-101V finish */
export function createDevice(dark = false) {
  const group = new THREE.Group()
  const add = (g, m, parent = group) => {
    const mesh = new THREE.Mesh(g, m)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  const shell = new THREE.MeshStandardMaterial(
    dark ? { color: 0x34363d, roughness: 0.42, metalness: 0.5 } : { color: 0xc4a488, roughness: 0.5, metalness: 0.25 },
  )
  // Fine metallic speckle, as in the product photos
  shell.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;')
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vObj;\nfloat spk(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }',
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat sp = spk(floor(vObj * 55.0));\ndiffuseColor.rgb *= 0.90 + 0.20 * sp;')
  }
  const liner = new THREE.MeshStandardMaterial({ color: 0x0c0b10, roughness: 0.28, metalness: 0.2 })
  const panelMat = new THREE.MeshStandardMaterial({ color: dark ? 0x3a3c44 : 0xe4e6ec, roughness: 0.34 })
  const line = new THREE.MeshStandardMaterial({ color: dark ? 0x4b4e58 : 0xd9dbe2, roughness: 0.4 })
  const ink = new THREE.MeshStandardMaterial({ color: dark ? 0xc4c8d4 : 0x5a4436, roughness: 0.6 })
  const glass = new THREE.MeshStandardMaterial({ color: 0x050308, roughness: 0.08 })
  const irMat = new THREE.MeshBasicMaterial({ color: 0x000000 })
  const led = new THREE.MeshBasicMaterial({ color: 0xc8cad2 })

  // Body
  const inner = 1.32
  const r = 0.3
  const outerProfile = [
    ...arc(BOTTOM - r, r, r, -Math.PI / 2, 0, 5),
    [halfWidth(FLOOR), FLOOR],
    ...arc(TOP - 0.13, H - 0.13, 0.13, 0, Math.PI / 2, 4),
    ...channel(inner, FLOOR - 0.27, H),
    ...arc(-TOP + 0.13, H - 0.13, 0.13, Math.PI / 2, Math.PI, 4),
    [-halfWidth(FLOOR), FLOOR],
    ...arc(-BOTTOM + r, r, r, Math.PI, Math.PI * 1.5, 5),
  ]
  add(loft(outerProfile, L, 0.12, 0.95, FLOOR - 0.3, H), shell)

  // Black channel lining, standing slightly proud of the shell
  const lip = 0.07
  const linerProfile = [...channel(inner + 0.01, FLOOR - 0.28, H + lip), ...channel(1.1, FLOOR, H + lip).reverse()]
  add(loft(linerProfile, L + 0.1, 0.08, 0.95, FLOOR - 0.3, H + lip), liner)

  // Infrared windows on both inner walls, sensor window on the floor
  const irLights = []
  for (const s of [-1, 1]) {
    const win = add(new THREE.ExtrudeGeometry(roundedRect(4.7, 0.62, 0.12, 0.12), { depth: 0.02, bevelEnabled: false }), glass)
    win.position.set(0, 4.45, s * 1.1 - (s > 0 ? 0.02 : 0))
    for (let i = 0; i < 5; i++) {
      const d = add(new THREE.CircleGeometry(0.085, 20), irMat)
      d.position.set(-1.7 + i * 0.85, 4.45, s * 1.07)
      d.rotation.y = s > 0 ? Math.PI : 0
      d.castShadow = false
      irLights.push(d)
    }
  }
  const sensor = add(new THREE.BoxGeometry(1.7, 0.03, 0.8), glass)
  sensor.position.set(-0.6, FLOOR + 0.012, 0)

  // Side panels, tilted to follow the taper
  const tilt = Math.atan((TOP - BOTTOM) / H)
  for (const s of [-1, 1]) {
    const side = new THREE.Group()
    side.position.set(0, 2.18, s * halfWidth(2.18))
    side.rotation.set(s * tilt, s > 0 ? 0 : Math.PI, 0, 'YXZ')
    if (s < 0) side.rotation.set(tilt, Math.PI, 0, 'YXZ')
    group.add(side)
    const panel = add(
      new THREE.ExtrudeGeometry(roundedRect(6.1, 4.0, 0.5, 0.22), { depth: 0.03, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10 }),
      panelMat,
      side,
    )
    panel.position.z = -0.01
    const ring = add(new THREE.TorusGeometry(0.56, 0.014, 8, 64), line, side)
    ring.position.set(0.1, 0.1, 0.055)
    const pill = add(new THREE.ShapeGeometry(roundedRect(0.17, 0.66, 0.085, 0.085), 8), led, side)
    pill.position.set(-1.85, 0.35, 0.056)
    pill.castShadow = false
    const word = add(new THREE.ShapeGeometry(LOGO()), ink, side)
    word.scale.setScalar(1.5 / LOGO_W)
    word.position.set(1.45, 2.52 - LOGO_H / LOGO_W, 0.03)
    word.castShadow = false
  }
  return { group, led, irMat, channelFloor: FLOOR }
}
