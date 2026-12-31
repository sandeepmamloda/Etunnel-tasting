import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ICONS, PLAIN, SURFACES as STONES, take } from './files'
import { gradeLookup, gradeTable } from './grade'
import { createTurner } from './turn'
import { createWalk, GAP, N } from './walk'

// The homepage's hall: eight alike bays, each with a product on a pedestal.
// Made in Blender (tools/showroom). The light of the hall is worked out there and lies in light_*.webp; the page adds
// the stone and wood, the mirror of the floor and the products. Lengths are metres, y is up.

const { clamp } = THREE.MathUtils
const LIGHT = 12 // light_*.webp and garden.webp hold sqrt(light / LIGHT), env.webp sqrt(light / ENV); see tools/showroom/web_pack.py
const ENV = 40
const EXPOSURE = 1.366
const SHARP = 0.42 // the picture in the floor, compared with the one on the page
const SWIFT = 0.28 // the same while the camera is on its way
const WINDOW = 6.3 // the middle of the garden's picture in a bay
const linear = (hex, power = 1) => new THREE.Color(hex).multiplyScalar(power)

/** Baked surfaces: picture, metres it covers (across, up), and how they shine. dim: polish takes part of the light;
 *  flat: an even light, where the baked one is that of the side no one sees */
const SURFACES = {
  'Floor tiles': { map: 'tiles', size: [4.8, 4.8], mirror: 1, dim: 0.72 },
  'Floor inlay': { color: '#4c4e52', mirror: 1 },
  'Fine concrete': { map: 'concrete', size: [2, 2] },
  'Wall plaster': { map: 'plaster', size: [3, 3] },
  'Fluted wall': { map: 'walnut', size: [1, 4], shine: 0.35, lod: 5 },
  Oak: { map: 'oak', size: [1, 4], shine: 0.35, lod: 5 },
  'Pedestal stone': { map: 'pedestal', size: [1, 1], shine: 0.7, lod: 4, drum: 1 },
  'Polished slate': { map: 'slate', size: [0.4, 0.4], shine: 0.3, lod: 3, dim: 0.45, stand: 1 },
  'Frame black': { color: '#17181b', shine: 0.8, lod: 4 },
  'Ceiling paint': { color: '#949290', indoor: 1 },
  'Night blue': { color: '#4a4846', flat: 0.4 },
  'Slat back': { color: '#3a2c20' },
  Soil: { color: '#2c1f16' },
}
const GLOWS = { 'Warm strip': linear('#ffc78a', 7), 'Ring strip': linear('#ffd2a0', 6), 'Floor line': linear('#ffe9d2', 3.2), 'Logo blue': linear('#4a5bff', 0.95) }

const STEP = 0.17 // radius of the round step under a product

const bakedVert = /* glsl */ `
varying vec2 vLight;
varying vec3 vPos;
varying vec3 vN;
void main() {
  vLight = uv;
  vec4 p = modelMatrix * vec4(position, 1.0);
  vPos = p.xyz;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * p;
}`
const bakedFrag = /* glsl */ `
${gradeLookup}
#define CEILING ${(LIGHT * 1.7).toFixed(1)}
uniform sampler2D uLight;
uniform sampler2D uEnv;
uniform float uDim;
uniform vec3 uTint; // how much of the light is on, and its colour: white on the homepage
#ifdef MAP
uniform sampler2D uMap;
uniform vec2 uSize;
#else
uniform vec3 uColor;
#endif
#ifdef SHINE
uniform vec2 uShine;
#endif
#ifdef STAND
uniform vec2 uStand; // x: how far the stone under the product is a lighter one, 0 on the homepage;  y: light that stays on it in the dark
uniform float uStep; // radius of the round step
#endif
#if defined(MIRROR) || defined(INDOOR)
uniform sampler2D uPlan; // the light on the whole bay, from straight above: far sharper than the pieces in uLight
#endif
#ifdef MIRROR
uniform sampler2D uMirror;
uniform float uMirrorLod;
uniform mat4 uMirrorView;
uniform float uMirrorOn;
#endif
varying vec2 vLight;
varying vec3 vPos;
varying vec3 vN;
vec3 around(vec3 d, float lod) {
  vec2 q = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) * 0.31830989);
  return textureLod(uEnv, q, lod).rgb * uTint;
}
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float grain = 0.5;
#ifdef MAP
  // Laid on from the side the surface faces: one look at the picture instead of three
  #ifdef MIRROR
  vec4 t = texture2D(uMap, vPos.xz / uSize);
  grain = t.a;
  #else
  vec3 w = abs(n);
  mat3 p = mat3(vPos, dFdx(vPos), dFdy(vPos));
  vec2 q0, q1, q2;
  #ifdef DRUM
  if (w.y < 0.7) {
    vec2 c = vec2(mod(vPos.x + 8.0, 16.0) - 8.0, vPos.z);
    float k = 1.0 / length(c);
    vec2 e = vec2(-c.y, c.x) * k;
    q0 = vec2(atan(c.x, c.y) / k, -vPos.y);
    q1 = vec2(dot(e, p[1].xz), -p[1].y);
    q2 = vec2(dot(e, p[2].xz), -p[2].y);
  } else
  #endif
  if (w.y > max(w.x, w.z)) { q0 = p[0].xz; q1 = p[1].xz; q2 = p[2].xz; }
  else if (w.x > w.z) { q0 = vec2(p[0].z, -p[0].y); q1 = vec2(p[1].z, -p[1].y); q2 = vec2(p[2].z, -p[2].y); }
  else { q0 = vec2(p[0].x, -p[0].y); q1 = vec2(p[1].x, -p[1].y); q2 = vec2(p[2].x, -p[2].y); }
  vec4 t = textureGrad(uMap, q0 / uSize, q1 / uSize, q2 / uSize);
  #endif
  vec3 albedo = t.rgb;
#else
  vec3 albedo = uColor;
#endif
#ifdef MIRROR
  vec3 light = texture2D(uPlan, vec2(vPos.x + 8.0, vPos.z + 11.0) / vec2(16.0, 24.0)).rgb;
  light = mix(vec3(dot(light, vec3(0.35, 0.5, 0.15))), light, 0.55);
#else
  vec3 light = texture2D(uLight, vLight).rgb;
#endif
  light *= light * ${LIGHT.toFixed(1)} * uDim;
#ifdef FLAT
  light = vec3(uDim);
#endif
#ifdef INDOOR
  light *= mix(1.0, 0.25, smoothstep(0.95, 1.25, light.b / max(light.r, 0.01))); // the sky shines on its hidden side
  light.b = min(light.b, light.r);
  float satin = 0.0;
  // The ring under the ceiling is too narrow for the picture of the light: it gets an even one
  float ring = length(vec2(mod(vPos.x + 8.0, 16.0) - 8.0, vPos.z));
  float lift = vPos.y - 3.0;
  if (ring < 2.045 && lift > -0.05) light = vec3(0.62, 0.53, 0.45) * mix(1.5, 0.5, smoothstep(0.0, 1.0, lift));
  else if (n.y < -0.5 && ring > 2.4) {
    light = texture2D(uPlan, vec2(vPos.x + 8.0, vPos.z + 11.0) / vec2(16.0, 24.0)).rgb;
    light *= light * CEILING;
    satin = 1.0;
  }
  else if (ring < 2.44) light = mix(vec3(0.85, 0.7, 0.56), light, smoothstep(0.06, 0.3, lift));
#endif
#ifdef STAND
  // The edge of the round step is too narrow for the picture of the light: it gets an even one, brighter towards the strip at its foot
  float rim = max(smoothstep(uStep - 0.008, uStep - 0.004, length(vec2(mod(vPos.x + 8.0, 16.0) - 8.0, vPos.z))) * step(1.0315, vPos.y), 1.0 - smoothstep(0.8, 0.95, n.y));
  light = mix(light, uDim * (vec3(0.95, 0.85, 0.72) + vec3(1.0, 0.72, 0.45) * 2.2 * exp(-max(vPos.y - 1.031, 0.0) / 0.004)), rim);
  if (uStand.x > 0.0) {
    // Between the black and the white products in tone, lit evenly from above, softer towards the outside
    float off = length(vec2(mod(vPos.x + 8.0, 16.0) - 8.0, vPos.z));
    float speck = clamp(dot(albedo, vec3(0.33)) * 16.0, 0.0, 2.4);
    float top = 1.0 - rim;
    albedo = mix(albedo, vec3(0.285, 0.272, 0.255) * (0.62 + 0.5 * speck), uStand.x * top);
    light = mix(light, vec3(0.98, 0.93, 0.87) * mix(0.95, 0.42, smoothstep(0.3, 2.1, off / uStep)), uStand.x * top * 0.85);
    light += vec3(0.5, 0.75, 1.3) * uStand.y * top * (1.0 - smoothstep(0.2, 1.8, off / uStep)) / max(uTint, vec3(0.02));
  }
#endif
#ifdef DRUM
  // Round the drums the light is the same everywhere: from the strips under the top and at the foot, and from the hall
  float below = max(1.006 - vPos.y, 0.0);
  light = vec3(0.62, 0.57, 0.51) * (0.8 + 0.3 * n.z - 0.12 * n.x)
    + vec3(1.0, 0.72, 0.45) * (2.6 * exp(-below / 0.022) + 0.75 * exp(-below / 0.11) + 1.1 * exp(-max(vPos.y - 0.075, 0.0) / 0.05));
#endif
  light *= uTint;
  vec3 v = normalize(cameraPosition - vPos);
  float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
#ifdef MIRROR
  vec3 col = albedo * light;
  vec4 m = uMirrorView * vec4(vPos, 1.0);
  float far = clamp(length(cameraPosition - vPos) / 14.0, 0.0, 1.0);
  // Polished stone: what it mirrors is sharp close by and runs out upwards and downwards further off
  vec2 at = m.xy / m.w;
  float lod = 0.4 + 1.6 * far + uMirrorLod;
  vec3 seen;
  if (uMirrorOn > 0.5) {
    float run = 0.004 + 0.012 * far + 0.006 * grain;
    seen = textureLod(uMirror, at, lod).rgb * 0.4 + textureLod(uMirror, at + vec2(0.0, run), lod + 0.8).rgb * 0.3 + textureLod(uMirror, at - vec2(0.0, run), lod + 0.8).rgb * 0.3;
  } else seen = around(reflect(-v, n), 3.0);
  col += min(seen, vec3(9.0)) * (0.085 + 0.8 * edge) * (1.1 - 0.35 * grain);
#else
  vec3 col = albedo * light;
#ifdef INDOOR
  col += satin * min(around(reflect(-v, n), 4.5), vec3(2.0)) * (0.03 + 0.3 * edge); // satin paint
#endif
#ifdef SHINE
  col += min(around(reflect(-v, n), uShine.y), vec3(4.0)) * (0.045 + 0.7 * edge) * uShine.x * clamp(dot(light, vec3(0.6)), 0.15, 1.0);
#endif
#endif
#ifdef TONE_MAPPING
  gl_FragColor = vec4(graded(col), 1.0);
#else
  gl_FragColor = vec4(col, 1.0); // for the mirror: light
#endif
}`

const leafVert = /* glsl */ `
attribute vec3 color;
varying vec3 vC;
void main() {
  vC = color * color * ${LIGHT.toFixed(1)};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const leafFrag = /* glsl */ `
${gradeLookup}
varying vec3 vC;
uniform vec3 uTint;
void main() {
#ifdef TONE_MAPPING
  gl_FragColor = vec4(graded(vC * uTint), 1.0);
#else
  gl_FragColor = vec4(vC * uTint, 1.0);
#endif
}`
const gardenVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const gardenFrag = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uMap, vUv).rgb;
  gl_FragColor = vec4(c * c * ${LIGHT.toFixed(1)} * 0.5 * uTint, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Blender's AgX with its look "Punchy", and a little grain against bands. Every material does it by itself: the picture
// then goes straight to the screen, which is far quicker than passes over it, and keeps bright edges smooth
const grade = /* glsl */ `
const mat3 TO2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
const mat3 TO709 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 INSET = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
const mat3 OUTSET = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
vec3 curve(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 CustomToneMapping(vec3 color) {
  vec3 c = INSET * (TO2020 * (color * ${EXPOSURE}));
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  c = pow(max(curve(c), 0.0), vec3(1.35));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.2);
  c += (hash(gl_FragCoord.xy) - 0.5) * 0.006;
  return clamp(TO709 * pow(max(OUTSET * c, 0.0), vec3(2.2)), 0.0, 1.0);
}`
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', grade)

/** Everything of the homepage's scene, loaded at once */
export async function loadShowroom(signal) {
  const draco = new DRACOLoader().setDecoderPath('/draco/')
  const gltf = new GLTFLoader().setDRACOLoader(draco)
  const model = async (name) => gltf.parseAsync(await (await take(name, signal)).arrayBuffer(), '')
  // Unpacked beside the page, not in its way. Such a picture is turned over while it is unpacked, not later.
  // Safari before 17 cannot do that
  const old = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) && Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1]) < 17
  const picture = async (name, srgb, over) => {
    const blob = await take(name + '.webp', signal)
    let t
    if (old) {
      const url = URL.createObjectURL(blob)
      t = await new THREE.TextureLoader().loadAsync(url)
      URL.revokeObjectURL(url)
    } else t = new THREE.Texture(await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: over ? 'flipY' : 'none' }))
    t.flipY = old && over
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.needsUpdate = true
    return t
  }
  const [bay, goods, info, ...pictures] = await Promise.all([
    model('bay.glb'),
    model('goods.glb'),
    take('goods.json', signal).then(async (b) => JSON.parse(await b.text())),
    ...STONES.map((n) => picture(n, true, true)),
    ...ICONS.map((n) => picture(n, true, false)),
    ...PLAIN.map((n) => picture(n, false, n === 'garden')),
  ])
  draco.dispose()
  const names = [...STONES, ...ICONS, ...PLAIN]
  return { bay: bay.scene, goods: goods.scene, info, pictures: Object.fromEntries(names.map((n, i) => [n, pictures[i]])) }
}

/** The surroundings as light: half floats, with smaller and smaller copies for dull surfaces */
function surroundings({ image }) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.drawImage(image, 0, 0)
  const from = c.getImageData(0, 0, image.width, image.height).data
  const to = new Uint16Array(from.length)
  for (let i = 0; i < from.length; i++) to[i] = THREE.DataUtils.toHalfFloat(i % 4 === 3 ? 1 : (from[i] / 255) ** 2 * ENV)
  const t = new THREE.DataTexture(to, image.width, image.height, THREE.RGBAFormat, THREE.HalfFloatType)
  t.wrapS = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

export function createShowroom(renderer, a) {
  renderer.toneMapping = THREE.CustomToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFShadowMap
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const P = a.pictures
  const scene = new THREE.Scene()
  renderer.setClearColor(0x0b0a09, 1)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 90)

  // ---------------------------------------------------------------- the hall
  const env = surroundings(P.env)
  for (const t of [P.plan_floor, P.plan_ceiling]) {
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = sharp
  }
  const [mirror, swift] = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }))
  const seen = { value: mirror.texture }
  const seenLod = { value: 0 }
  const mirrorView = new THREE.Matrix4()
  const mirrorOn = { value: 1 }
  const uGrade = { value: gradeTable(EXPOSURE) }
  const uTint = { value: new THREE.Color(1, 1, 1) }
  const uStand = { value: new THREE.Vector2(0, 0) }
  const baked = {}
  const surface = (atlas, name) =>
    (baked[atlas + name] ??= (() => {
      const s = SURFACES[name]
      const uniforms = { uGrade, uTint, uLight: { value: P['light_' + atlas] }, uEnv: { value: env }, uDim: { value: s.flat ?? s.dim ?? 1 } }
      const defines = s.flat ? { FLAT: 1 } : {}
      if (s.indoor) {
        defines.INDOOR = 1
        uniforms.uPlan = { value: P.plan_ceiling }
      }
      if (s.drum) defines.DRUM = 1
      if (s.stand) {
        defines.STAND = 1
        uniforms.uStand = uStand
        uniforms.uStep = { value: STEP }
      }
      if (s.map) {
        const t = P[s.map]
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.anisotropy = s.mirror || s.stand ? sharp : 4
        defines.MAP = 1
        uniforms.uMap = { value: t }
        uniforms.uSize = { value: new THREE.Vector2(...s.size) }
      } else uniforms.uColor = { value: linear(s.color) }
      if (s.shine) {
        defines.SHINE = 1
        uniforms.uShine = { value: new THREE.Vector2(s.shine, s.lod) }
      }
      if (s.mirror) {
        defines.MIRROR = 1
        Object.assign(uniforms, { uMirror: seen, uMirrorLod: seenLod, uMirrorView: { value: mirrorView }, uMirrorOn: mirrorOn, uPlan: { value: P.plan_floor } })
      }
      return new THREE.ShaderMaterial({ vertexShader: bakedVert, fragmentShader: bakedFrag, uniforms, defines, side: THREE.DoubleSide })
    })())
  const leaf = new THREE.ShaderMaterial({ vertexShader: leafVert, fragmentShader: leafFrag, uniforms: { uGrade, uTint }, side: THREE.DoubleSide })
  const parts = []
  a.bay.updateMatrixWorld(true)
  a.bay.traverse((o) => {
    if (!o.isMesh) return
    let named = o
    while (!(named.userData.name ?? named.name).includes('|')) named = named.parent
    const [group, name] = (named.userData.name ?? named.name).split('|')
    const material = group === 'plants' ? leaf : group === 'glow' ? new THREE.MeshBasicMaterial({ color: GLOWS[name], side: THREE.DoubleSide }) : surface(group, name)
    // Drawn from the front to the back, so that what is hidden costs nothing: products (0), their stands, the walls, floor and ceiling, the garden
    const order = ['Pedestal stone', 'Polished slate'].includes(name) ? 1 : group === 'glow' ? 2 : group === 'plants' ? 4 : /^(Floor|Ceiling|Night)/.test(name) ? 5 : 3
    parts.push({ geometry: o.geometry, material, order, matrix: o.matrixWorld.clone(), floor: !!SURFACES[name]?.mirror || name === 'Floor line' }) // what lies in the floor is not mirrored in it
  })
  P.garden.anisotropy = sharp
  const garden = { geometry: new THREE.PlaneGeometry(16, 7.6).translate(WINDOW, 1.6, -11.5), material: new THREE.ShaderMaterial({ vertexShader: gardenVert, fragmentShader: gardenFrag, uniforms: { uTint, uMap: { value: P.garden } } }) }
  const floors = []
  const bays = []
  for (let i = -1; i <= N; i++) {
    const g = new THREE.Group() // one more at both ends, so that the hall goes on
    g.position.x = i * GAP
    for (const p of parts) {
      const m = new THREE.Mesh(p.geometry, p.material)
      m.applyMatrix4(p.matrix)
      m.renderOrder = p.order
      if (p.floor) floors.push(m)
      g.add(m)
    }
    const outside = new THREE.Mesh(garden.geometry, garden.material)
    outside.renderOrder = 6
    g.add(outside)
    scene.add(g)
    bays.push(g)
  }

  /** Makes the round step of one bay wider, and the drum below it with it, so that everything a page shows stands on it */
  function widen(bay, radius) {
    const more = Math.max(radius - STEP, 0)
    const v = new THREE.Vector3()
    for (const m of bays[bay + 1].children) {
      if (!m.isMesh) continue
      const from = (m.userData.first ??= m.geometry.attributes.position) // as it was, for the page of a product measures anew
      m.updateMatrix()
      const back = m.matrix.clone().invert()
      const to = new Float32Array(from.count * 3)
      let any = false
      for (let i = 0; i < from.count; i++) {
        v.fromBufferAttribute(from, i).applyMatrix4(m.matrix)
        const r = Math.hypot(v.x, v.z)
        if (r > 0.1 && r < 0.4 && v.y > 0.02 && v.y < 1.06) {
          any = true
          const k = (r + (r < 0.2 ? more : Math.max(0, more - 0.02))) / r
          v.x *= k
          v.z *= k
        }
        v.applyMatrix4(back).toArray(to, i * 3)
      }
      if (!any) continue
      m.geometry = m.geometry.clone().setAttribute('position', new THREE.BufferAttribute(to, 3))
      m.geometry.computeBoundingSphere()
      const u = m.material.uniforms
      if (u?.uStep) m.material = new THREE.ShaderMaterial({ vertexShader: bakedVert, fragmentShader: bakedFrag, uniforms: { ...u, uStep: { value: STEP + more } }, defines: m.material.defines, side: THREE.DoubleSide })
    }
  }

  // ---------------------------------------------------------------- light on the products
  const pmrem = new THREE.PMREMGenerator(renderer)
  env.mapping = THREE.EquirectangularReflectionMapping
  env.flipY = false
  const flipped = env.clone() // PMREM reads a picture from below upwards
  {
    const { width: w, height: h, data } = env.image
    const up = new Uint16Array(data.length)
    for (let y = 0; y < h; y++) up.set(data.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
    flipped.source = new THREE.TextureSource({ data: up, width: w, height: h })
    flipped.needsUpdate = true
  }
  scene.environment = pmrem.fromEquirectangular(flipped).texture
  scene.environmentIntensity = 1.2
  flipped.dispose()
  // One lamp for each of the two products nearest to the camera
  const keys = [0, 1].map(() => {
    const key = new THREE.SpotLight(linear('#fff1e0'), 100, 0, 0.11, 0.7, 2)
    key.castShadow = true
    key.shadow.autoUpdate = false // only when it goes to another product, or its product turns
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.radius = 4
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.012
    Object.assign(key.shadow.camera, { near: 1.5, far: 9 })
    key.layers.enable(1)
    scene.add(key, key.target)
    return key
  })
  const back = new THREE.DirectionalLight(linear('#dcecff'), 0.55)
  back.layers.enable(1)
  scene.add(back, back.target)

  // ---------------------------------------------------------------- the products and their signs
  const soft = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d')
    c.filter = 'blur(7px)'
    c.fillRect(15, 15, 34, 34)
    return new THREE.CanvasTexture(c.canvas)
  })()
  const shadeMat = new THREE.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const shade = (x0, z0, x1, z1, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * 1.9, (z1 - z0) * 1.9).rotateX(-Math.PI / 2), shadeMat)
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
    return m
  }
  const studio = (() => {
    const room = new THREE.Scene()
    const box = new THREE.BoxGeometry()
    const glow = (x, y, z, w, h, d, color, power) => {
      const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: linear(color, power) }))
      m.position.set(x, y, z)
      m.scale.set(w, h, d)
      room.add(m)
    }
    room.background = linear('#4a4540', 0.55)
    glow(0, -3, 0, 12, 0.1, 12, '#c9a98a', 1.1)
    glow(-1.4, 4, 1.2, 3.4, 0.1, 1.6, '#fff4e6', 7) // a large soft lamp above
    glow(5, 1.4, -1.5, 0.1, 3.4, 4, '#cfe4ff', 2.6) // the windows
    glow(-5, 1.6, 1.5, 0.1, 3.2, 0.7, '#ffd9ae', 6) // a tall strip on the other side
    glow(-0.5, 1.5, 6, 6, 2.2, 0.1, '#ffeedd', 1.7) // and one from the front, for the metals
    const t = pmrem.fromScene(room, 0.02).texture
    pmrem.dispose()
    return t
  })()
  const lampOff = linear('#5cc0ff', 1.5)
  const plainName = (m) => m.name.replace(/\.\d+$/, '')
  const dressed = new Map()
  const dress = (m) => {
    if (dressed.has(m)) return dressed.get(m)
    const n = plainName(m)
    let to = m
    if (n.startsWith('Icon')) to = new THREE.MeshBasicMaterial({ map: P[n.slice(5).replace('.png', '')], color: linear('#ffffff', 1.4), transparent: true, side: THREE.DoubleSide })
    else if (n === 'Sign white') to = new THREE.MeshBasicMaterial({ color: linear('#ffffff', 1.7), side: THREE.DoubleSide })
    else if (n === 'Sign blue') to = new THREE.MeshBasicMaterial({ color: linear('#35b0f0', 1.3), side: THREE.DoubleSide })
    else if (/glass|cover/i.test(n)) to = new THREE.MeshStandardMaterial({ color: n === 'Sensor glass' ? 0x1c6b33 : 0xffffff, roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false })
    else {
      m.side = THREE.DoubleSide
      m.envMap = studio
      m.envMapIntensity = 0.85
      m.anisotropy = 0 // brushed metal needs a uv set, which these parts lack: it would turn black
      for (const t of [m.map, m.emissiveMap]) if (t) t.anisotropy = sharp
    }
    dressed.set(m, to)
    return to
  }
  const groups = {}
  a.goods.updateMatrixWorld(true)
  a.goods.traverse((o) => {
    if (!o.isMesh) return
    let named = o
    while (!(named.userData.name ?? named.name).includes('|')) named = named.parent
    ;(groups[(named.userData.name ?? named.name).split('|')[0]] ??= []).push({ geometry: o.geometry, matrix: o.matrixWorld, material: o.material })
  })
  const put = (parent, list, matrix, swap) => {
    const g = new THREE.Group()
    if (matrix) g.applyMatrix4(matrix)
    for (const p of list) {
      const m = new THREE.Mesh(p.geometry, swap?.(p.material) ?? dress(p.material))
      m.applyMatrix4(p.matrix)
      m.castShadow = m.receiveShadow = !m.material.isMeshBasicMaterial && !m.material.transparent
      g.add(m)
    }
    parent.add(g)
    return g
  }
  for (const n of ['print_sign', 'icon_face', 'icon_card']) P[n].anisotropy = sharp
  const lamp = new THREE.MeshBasicMaterial({ color: lampOff })
  const small = [] // signs and side products: not worth drawing in the floor
  const turners = []
  const boxes = a.info.bays.map((b, i) => {
    const g = bays[i + 1]
    g.updateWorldMatrix(true, true)
    const things = []
    const box = new THREE.Box3() // what the camera shows from close by, in the place of the bay
    b.places.forEach((p, k) => {
      const product = put(g, groups['goods ' + i], new THREE.Matrix4().fromArray(p), (m) => (plainName(m) === 'Status lamp' ? lamp : null))
      product.updateMatrixWorld(true)
      if (k > 0) return
      box.setFromObject(product).translate(new THREE.Vector3(-g.position.x, 0, 0))
      things.push(product)
    })
    if (groups['signs ' + i]) small.push(put(g, groups['signs ' + i]))
    const top = b.places[0][13]
    const moves = groups['moves ' + i] && put(g, groups['moves ' + i], new THREE.Matrix4().fromArray(b.places[0])) // the card in the device
    if (moves) things.push(moves)
    // It must stand on the round step whole, also while it turns: if it does not, it goes to the middle, and the step gets wider where that is not enough
    const middle = box.getCenter(new THREE.Vector3()).setY(0)
    const [round, v] = [new THREE.Vector3(), new THREE.Vector3()]
    let far = 0
    for (const o of things) {
      o.updateMatrixWorld(true)
      o.traverse((m) => {
        const at = m.geometry?.attributes.position
        for (let k = 0; at && k < at.count; k += 3) {
          v.fromBufferAttribute(at, k).applyMatrix4(m.matrixWorld)
          v.x -= g.position.x
          if (v.y < top + 0.06) far = Math.max(far, Math.hypot(v.x - middle.x, v.z - middle.z))
        }
      })
    }
    if (middle.length() + far > STEP - 0.004) {
      round.copy(middle).negate()
      for (const o of things) o.position.add(round)
      box.translate(round)
      widen(i, far + 0.02)
    }
    turners.push(createTurner(g, box, things, shade(b.foot[0] + round.x, round.z - b.foot[3], b.foot[2] + round.x, round.z - b.foot[1], top + 0.0012)))
    return box
  })
  const walk = createWalk(boxes)

  // ---------------------------------------------------------------- picture
  const under = new THREE.PerspectiveCamera()
  under.matrixAutoUpdate = false
  const flip = new THREE.Matrix4().makeScale(1, -1, 1)
  const mirrorX = new THREE.Matrix4().makeScale(-1, 1, 1)
  const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  /** The scene from below the floor. Seen left-right reversed, so that faces keep their front */
  function reflect(resting) {
    const target = resting ? mirror : swift
    seen.value = target.texture
    seenLod.value = resting ? 0 : Math.log2(SWIFT / SHARP)
    under.matrixWorld.copy(camera.matrixWorld).premultiply(flip).multiply(mirrorX)
    under.matrixWorldInverse.copy(under.matrixWorld).invert()
    under.projectionMatrix.copy(camera.projectionMatrix).multiply(mirrorX).premultiply(mirrorX)
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert()
    under.matrixWorldAutoUpdate = false
    mirrorView.multiplyMatrices(HALF, under.projectionMatrix).multiply(under.matrixWorldInverse)
    for (const m of floors) m.visible = false
    for (const g of small) g.visible = false
    const shown = guests.map((g) => g.visible)
    for (const g of guests) g.visible = false
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, under)
    renderer.setRenderTarget(null)
    for (const m of floors) m.visible = true
    for (const g of small) g.visible = true
    guests.forEach((g, i) => (g.visible = shown[i]))
  }

  let portrait = false
  let part = { x: 0, y: 0, w: 1, h: 1 } // the part of the window that the canvas covers: less than all when the visitor pinches to zoom
  let width = 1
  let height = 1
  const pos = new THREE.Vector3()
  const aim = new THREE.Vector3()
  const side = new THREE.Vector3()

  // At rest only the product moves. The hall without it is then drawn once and kept as a picture; every frame is that
  // picture with the product on top
  let kept = null
  const guests = [] // what bench.js adds: it moves, so it is never part of that picture
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { uMap: { value: null } },
      vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(uMap, v).rgb, 1.0); }',
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  sheet.frustumCulled = false
  const page = new THREE.Scene().add(sheet)
  let keptFor = -1
  function keep(turner, i) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2())
    if (!kept || kept.image.width !== size.x || kept.image.height !== size.y) {
      kept?.dispose()
      kept = new THREE.FramebufferTexture(size.x, size.y)
      kept.format = THREE.RGBFormat // the canvas has no alpha to copy
      kept.internalFormat = 'RGB8'
      sheet.material.uniforms.uMap.value = kept
    }
    const shown = guests.map((g) => g.visible)
    for (const g of guests) g.visible = false
    turner.pivot.visible = turner.under.visible = false
    renderer.render(scene, camera)
    renderer.copyFramebufferToTexture(kept)
    turner.pivot.visible = turner.under.visible = true
    guests.forEach((g, i) => (g.visible = shown[i]))
    keptFor = i
  }
  function onTop() {
    renderer.autoClear = false
    renderer.clear()
    renderer.render(page, camera)
    camera.layers.set(1)
    renderer.render(scene, camera)
    camera.layers.set(0)
    renderer.autoClear = true
  }

  let now = 0 // the product that the camera is at
  let there = 0 // how close it is
  let turned = false
  let went = { nearest: 0, close: 0, side: -1 }
  /** Moves the products on by dt seconds; says whether the picture has to be drawn again */
  function move(f) {
    went = walk(f.progress)
    now = went.nearest
    there = went.close
    turned = false
    turners.forEach((t, i) => {
      const moved = i === now ? t.move(f.dt, there, went.side, f.calm, f.resting) : t.move(f.dt, 0, i < now ? 1 : -1, f.calm)
      if (moved && i === now) turned = true
    })
    return turned
  }
  const corner = new THREE.Vector3()
  /** Whether a point of the window (0 to 1, from the top left) is on the product that the camera stands before */
  function hit(x, y) {
    if (there < 0.9) return false
    const { middle, half } = turners[now]
    const r = Math.hypot(half.x, half.z)
    let [x0, x1, y0, y1] = [9, -9, 9, -9]
    for (let k = 0; k < 8; k++) {
      corner.set(now * GAP + middle.x + (k & 1 ? r : -r), middle.y + (k & 2 ? half.y : -half.y) * 1.15, middle.z + (k & 4 ? half.z : -half.z)).project(camera)
      x0 = Math.min(x0, corner.x)
      x1 = Math.max(x1, corner.x)
      y0 = Math.min(y0, corner.y)
      y1 = Math.max(y1, corner.y)
    }
    const [px, py] = [((x - part.x) / part.w) * 2 - 1, 1 - ((y - part.y) / part.h) * 2]
    return px > x0 && px < x1 && py > y0 && py < y1
  }

  function render(f) {
    if (turned) {
      keys[now % 2].shadow.needsUpdate = true
      renderer.shadowMap.needsUpdate = true
      turned = false
    }
    if (f.resting && keptFor === now) {
      onTop()
      return 0
    }
    const { view, nearest } = walk(f.progress)
    aim.copy(view.aim)
    pos.copy(view.position).sub(aim)
    if (portrait) pos.multiplyScalar(1.45)
    else camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(18 / view.lens / Math.min(camera.aspect, 16 / 9)))
    camera.position.copy(pos).add(aim)
    if (f.mouse) {
      // The visitor's head goes with the cursor, round what is looked at: near things pass before far ones
      const far = pos.length()
      side.set(pos.z, 0, -pos.x).normalize()
      camera.position.addScaledVector(side, f.mouse.x * far * 0.13)
      camera.position.y += f.mouse.y * far * 0.06
      camera.position.sub(aim).setLength(far).add(aim)
    }
    camera.position.z = Math.min(camera.position.z, 12.4)
    camera.lookAt(aim)
    // Leave room for the text: beside the product on wide screens, below it on tall ones
    camera.setViewOffset(width, height, (portrait ? 0 : -0.17 * width) + part.x * width, (portrait ? 0.2 * height : 0) + part.y * height, part.w * width, part.h * height)
    camera.updateMatrixWorld()
    draw(f, nearest, there)
    return 0 // a dark hall: the page's text is white
  }

  /** The hall as the camera stands. close: more than 0 where a product is looked at */
  function draw(f, nearest, close, to = aim) {
    const here = (camera.position.x + to.x) / 2 / GAP
    bays.forEach((g, i) => (g.visible = Math.abs(i - 1 - here) < 1.45))
    for (const [k, key] of keys.entries()) {
      // the lamp of the even products and that of the odd ones: each goes on to the next only when no one looks
      const i = nearest % 2 === k ? nearest : clamp(here > nearest ? nearest + 1 : nearest - 1, k, k + N - 2)
      if (key.userData.at === i) continue
      key.userData.at = i
      key.position.set(i * GAP - 1.3, 3.5, 4.4)
      key.target.position.set(i * GAP, 1, 0.1)
      key.shadow.needsUpdate = true
      renderer.shadowMap.needsUpdate = true
    }
    back.position.set(nearest * GAP + 2.5, 3.2, -4)
    back.target.position.set(nearest * GAP, 1.1, 0)
    if (mirrorOn.value) reflect(f.resting)
    keptFor = -1
    if (f.resting && close > 0) {
      keep(turners[nearest], nearest)
      onTop()
    } else renderer.render(scene, camera)
  }

  /** Draws only a part of the window, with all the pixels there are. x, y, w, h: 0 to 1 */
  function zoom(to) {
    part = to
    keptFor = -1
  }

  function resize(w, h, dpr) {
    width = w
    height = h
    keptFor = -1
    portrait = w / h < 0.9
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = portrait ? 44 : 34
    camera.updateProjectionMatrix()
    for (const [t, share] of [[mirror, SHARP], [swift, SWIFT]]) {
      const [mw, mh] = [w, h].map((x) => Math.max(2, Math.round(x * share)))
      if (t.width !== mw || t.height !== mh) t.setSize(mw, mh)
    }
  }
  /** For slow machines: the floor reflects only the hall's light. Returns false when nothing is left to drop */
  function simplify() {
    if (!mirrorOn.value) return false
    mirrorOn.value = 0
    return true
  }
  /** Draws every product once before the page shows anything, so that nothing has to be loaded onto the graphics card on the way */
  async function prepare() {
    for (const t of Object.values(P)) renderer.initTexture(t)
    // Both at once: as seen on the page, and as seen in the floor
    const page = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(swift)
    const floor = renderer.compileAsync(scene, under)
    renderer.setRenderTarget(null)
    await Promise.all([page, floor])
    for (let i = N; i >= 0; i--) {
      move({ progress: i / N, dt: 0 })
      render({ progress: i / N, resting: i === 1 })
      await new Promise((r) => setTimeout(r))
    }
  }
  const hands = { hit, hold: () => turners[now].hold(), drag: (x, y) => turners[now].drag(x, y), release: (click) => turners[now].release(click), at: () => (there > 0.9 ? now : -1) }
  /** Milliseconds that the graphics card needs for a picture on the way, at the size of the last resize */
  function cost() {
    const gl = renderer.getContext()
    const pixel = new Uint8Array(4)
    const times = []
    for (let i = 0; i < 7; i++) {
      const t = performance.now()
      move({ progress: (1.3 + i * 0.03) / N, dt: 0.016 })
      render({ progress: (1.3 + i * 0.03) / N })
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel) // waits until it is done
      if (i > 2) times.push(performance.now() - t)
    }
    return times.sort((a, b) => a - b)[1]
  }
  return { render, move, cost, hands, resize, zoom, prepare, simplify, still: true, follow: 16, parts: { scene, renderer, camera, mirrorOn, bays, turners, lamp, keys, back, uTint, uStand, widen, dressed, studio, guests, draw, onTop, groups, put, shade, isKept: (i) => keptFor === i, textures: P } }
}
