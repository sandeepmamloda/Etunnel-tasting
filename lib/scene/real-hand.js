import * as THREE from 'three'

// The visitor's hand in the showroom. Shape: Blender Studio's Human Base Meshes (CC0), given bones, posed, painted and
// baked by tools/hand_real.py and tools/hand_real_web.py. In its own space (cm) the index finger points along -x: tip near
// x = -1, back of the hand up. real.bin holds whole shapes from the fist to the straight finger, so that no joint collapses.

const V = '?v=3' // raise it whenever a file changes: browsers keep them for a day
export const HAND = { shape: '/hand/real.bin' + V, color: '/hand/real_skin.webp' + V, normal: '/hand/real_normal.webp' + V, rough: '/hand/real_rough.webp' + V }

function decode(data) {
  const v = new DataView(data)
  const [n, corners, shapes, moving] = [0, 4, 8, 12].map((i) => v.getUint32(i, true))
  const box = Array.from({ length: 6 }, (_, i) => v.getFloat32(16 + i * 4, true))
  let at = 40
  const next = (Type, count) => {
    const a = new Type(data, at, count)
    at += a.byteLength
    return a
  }
  const place = (q) => Float32Array.from(q, (x, i) => box[i % 3] + (x / 65535) * box[3 + (i % 3)])
  const straight = place(next(Uint16Array, n * 3))
  const normal = next(Int16Array, n * 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('uv', new THREE.BufferAttribute(next(Uint16Array, n * 2), 2, true))
  g.setAttribute('aOpen', new THREE.BufferAttribute(next(Uint8Array, n * 2), 2, true)) // how much light gets there: in the fist, and with the finger straight
  g.setIndex(new THREE.BufferAttribute(next(Uint16Array, corners), 1))
  g.setAttribute('position', new THREE.BufferAttribute(straight.slice(), 3).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(normal, (x) => x / 32767), 3).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute('aRest', new THREE.BufferAttribute(straight, 3)) // the veins belong to the finger, however it is bent
  g.setAttribute('aRestN', new THREE.BufferAttribute(normal, 3, true))
  const poses = Array.from({ length: shapes }, () => [place(next(Uint16Array, moving * 3)), Float32Array.from(next(Int16Array, moving * 3), (x) => x / 32767)])
  return { g, poses, moving }
}

const pars = /* glsl */ `
varying vec3 vObj;
varying vec3 vObjN;
varying vec2 vOpen;
uniform sampler2D tVeins;
uniform float uFinger; // 0 a fist, 1 the finger straight
uniform float uIR;    // infrared lamps on
uniform float uFront; // scan position along the finger, cm
uniform float uSee;   // how visible the veins are
uniform vec3 uSunDir; // towards the lamp, view space
uniform vec3 uSun;`

// Infrared light shining through the finger: the flesh glows evenly, the vessels are dark and sharp, the skin's own lines vanish
const through = /* glsl */ `
  if (uIR > 0.001) {
    vec2 c = vObj.yz - vec2(-0.17, 0.07);
    float finger = smoothstep(6.6, 4.2, vObj.x) * smoothstep(1.9, 1.3, length(c));
    vec2 at = vec2(vObj.x / 8.0 + 0.08, atan(c.x, c.y) / 6.2831853 + 0.25);
    // not from the change of "at", which jumps where the angle starts again
    float lod = max(0.0, log2(length(fwidth(vObj)) * 128.0 + 1e-5) - 0.5);
    float fine = textureLod(tVeins, at, lod).r;
    float wide = textureLod(tVeins, at, max(lod, 3.5)).r; // high only at the large vessels
    float veins = clamp(fine * mix(0.25, 1.0, smoothstep(0.12, 0.42, wide)) + wide * 0.35, 0.0, 1.0);
    veins *= smoothstep(-0.2, 1.4, vObj.x);
    vec3 N = normalize(vObjN);
    float rimward = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
    float joint = exp(-pow((vObj.x - 1.9) * 1.6, 2.0)) + 0.8 * exp(-pow((vObj.x - 4.3) * 1.4, 2.0));
    float t = 0.44 + 0.16 * clamp(0.5 - 0.5 * N.z, 0.0, 1.0) + 0.26 * rimward * rimward + 0.12 * joint + 0.16 * smoothstep(1.2, -0.9, vObj.x);
    float band = uFront > -1.5 ? exp(-pow((vObj.x - uFront) * 1.5, 2.0)) : 0.0;
    t *= 0.85 + 0.6 * band;
    float lit = clamp(uIR * 1.6, 0.0, 1.0);
    vec3 glow = mix(vec3(0.55, 0.02, 0.006), vec3(1.0, 0.25, 0.09), clamp(t, 0.0, 1.0)) * t;
    glow *= mix(vec3(1.0), vec3(0.16, 0.05, 0.06), veins * uSee);
    totalEmissiveRadiance += glow * 1.7 * uIR * finger;
    diffuseColor.rgb *= 1.0 - 0.85 * lit * finger;
    normal = normalize(mix(normal, normalize(vNormal), lit * finger * 0.8));
    // what leaves the slot falls on the knuckles
    float spill = smoothstep(4.0, 6.0, vObj.x) * exp(-max(0.0, vObj.x - 6.0) * 0.75) * clamp(0.35 - 0.75 * N.x, 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.07, 0.03) * spill * uIR * 0.8;
  }`

// Light that enters skin comes out a little further on, reddened: soft, warm edges of shadows, and warm light in the folds
const scatter = /* glsl */ `
  {
    float open = mix(vOpen.x, vOpen.y, uFinger);
    float ndl = dot(normal, uSunDir);
    float soft = clamp((ndl + 0.45) / 1.45, 0.0, 1.0);
    vec3 bleed = vec3(0.36, 0.12, 0.07) * max(0.0, soft * soft - max(0.0, ndl) * 0.8);
    reflectedLight.directDiffuse *= mix(1.0, open, 0.3);
    reflectedLight.directDiffuse += diffuseColor.rgb * uSun * bleed * open * RECIPROCAL_PI;
    reflectedLight.indirectDiffuse *= pow(vec3(open), vec3(0.85, 1.25, 1.4));
    reflectedLight.indirectSpecular *= open * open;
  }`

/** open(k): 0 a closed fist, 1 the index finger straight. Returns whether that changed the shape */
export function createRealHand(data, maps, veins, sharp) {
  const { g, poses, moving } = decode(data)
  maps.color.colorSpace = THREE.SRGBColorSpace
  for (const t of Object.values(maps)) {
    t.anisotropy = sharp
    t.needsUpdate = true
  }
  const u = {
    tVeins: { value: veins },
    uFinger: { value: 1 },
    uIR: { value: 0 },
    uFront: { value: -2 },
    uSee: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSun: { value: new THREE.Color() },
  }
  const material = new THREE.MeshPhysicalMaterial({ map: maps.color, normalMap: maps.normal, roughnessMap: maps.rough, roughness: 1, specularIntensity: 0.75 })
  material.normalScale.setScalar(1.25)
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRest;\nattribute vec3 aRestN;\nattribute vec2 aOpen;\nvarying vec3 vObj;\nvarying vec3 vObjN;\nvarying vec2 vOpen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = aRest;\nvObjN = aRestN;\nvOpen = aOpen;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + pars)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + through)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + scatter)
  }
  const mesh = new THREE.Mesh(g, material)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  const { position, normal } = g.attributes
  for (const a of [position, normal]) a.addUpdateRange(0, moving * 3)
  let shown = 1
  function open(k) {
    if (k === shown) return false
    shown = k
    u.uFinger.value = k
    const at = Math.min(Math.max(k, 0), 1) * (poses.length - 1)
    const i = Math.min(Math.floor(at), poses.length - 2)
    const t = at - i
    const [[p0, n0], [p1, n1]] = [poses[i], poses[i + 1]]
    for (let j = 0; j < moving * 3; j++) {
      position.array[j] = p0[j] + (p1[j] - p0[j]) * t
      normal.array[j] = n0[j] + (n1[j] - n0[j]) * t
    }
    position.needsUpdate = normal.needsUpdate = true
    return true
  }
  /** From a point that the straight finger's tip touches to the hand's origin. rotation: how the hand is turned; normal: the way out of the surface */
  function contact(rotation, normal) {
    const rest = g.attributes.aRest
    const v = new THREE.Vector3()
    const best = new THREE.Vector3()
    let low = Infinity
    for (let i = 0; i < rest.count; i++) {
      if (rest.getX(i) > 1.6) continue
      const d = v.fromBufferAttribute(rest, i).applyEuler(rotation).dot(normal)
      if (d < low) {
        low = d
        best.copy(v)
      }
    }
    return best.negate().addScaledVector(normal, -0.04) // flesh gives way a little
  }
  return { mesh, u, open, contact, material }
}
