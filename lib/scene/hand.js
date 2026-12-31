import * as THREE from 'three'

// The visitor's hand. Shape and skin: MakeHuman (CC0), posed and baked by tools/hand.py and tools/skin.py.
// In its own space the index finger points along -x: tip near x = -1, back of the hand up.
// finger.bin (tools/rig.py) says how much each point follows the joints of the index finger.

function decode(data, rig) {
  const v = new DataView(data)
  const n = v.getUint32(0, true)
  const m = v.getUint32(4, true)
  const f = (i) => v.getFloat32(8 + i * 4, true)
  const q = new Uint16Array(data, 32, n * 3)
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < pos.length; i++) pos[i] = f(i % 3) + (q[i] / 65535) * f(3 + (i % 3))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(data, 32 + n * 6, n * 2), 2, true))
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, 32 + n * 10, m), 1))
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(data, 32 + n * 10 + m * 2, n * 3), 3, true))
  g.setAttribute('aFinger', new THREE.BufferAttribute(new Uint8Array(rig, 36, n * 4), 4, true))
  return g
}

const bones = /* glsl */ `
attribute vec4 aFinger;
uniform mat4 uBones[3];
mat4 bent() {
  return mat4(1.0 - aFinger.x - aFinger.y - aFinger.z) + uBones[0] * aFinger.x + uBones[1] * aFinger.y + uBones[2] * aFinger.z;
}`

const { clamp, degToRad, smoothstep } = THREE.MathUtils

// In the fist the finger also leans against its neighbour
const AXES = [new THREE.Vector3(0, -0.17, 1).normalize(), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)]

/** Returns open(k): 0 a closed fist, 1 the index finger straight */
function rigger(joints, bones) {
  const back = new THREE.Matrix4()
  return (k) => {
    // The knuckle leads and the fingertip unrolls last
    const curl = (from, to) => 1 - smoothstep(clamp(k, 0, 1), from, to)
    const angles = [68 * curl(0, 0.8), 84 * curl(0.08, 0.92), 42 * curl(0.2, 1)]
    joints.forEach((at, i) => {
      bones[i].makeRotationAxis(AXES[i], degToRad(angles[i]))
      bones[i].premultiply(back.makeTranslation(at)).multiply(back.makeTranslation(-at.x, -at.y, -at.z))
      if (i) bones[i].premultiply(bones[i - 1])
    })
  }
}

const pars = /* glsl */ `
varying vec3 vObj;
varying vec3 vObjN;
uniform sampler2D tVeins;
uniform float uIR;    // infrared lamps on
uniform float uFront; // scan position along the finger, cm
uniform float uSee;   // how visible the veins are
uniform vec3 uSunDir; // towards the sun, view space
uniform vec3 uSun;`

// Light that enters skin comes out a little further on, reddened: soft, warm shadow edges
const scatter = /* glsl */ `
  {
    float ndl = dot(normal, uSunDir);
    float soft = clamp((ndl + 0.4) / 1.4, 0.0, 1.0);
    vec3 bleed = vec3(0.40, 0.15, 0.09) * max(0.0, soft * soft - max(0.0, ndl) * 0.8);
    float open = texture2D(roughnessMap, vRoughnessMapUv).r;
    reflectedLight.directDiffuse *= mix(1.0, open, 0.45);
    reflectedLight.directDiffuse += diffuseColor.rgb * uSun * bleed * open * RECIPROCAL_PI;
  }`

// Infrared shining through the finger: brightest where there is little to cross, blood stays dark
export const through = /* glsl */ `
  if (uIR > 0.001) {
    vec2 c = vObj.yz - vec2(-0.17, 0.07);
    float finger = smoothstep(6.4, 3.0, vObj.x) * smoothstep(1.7, 1.2, length(c));
    float ang = atan(c.x, c.y);
    vec2 at = vec2(vObj.x / 8.0 + 0.08, ang / 6.2831853 + 0.25);
    float veins = textureLod(tVeins, at, 1.5).r * 0.75 + textureLod(tVeins, at, 3.0).r * 0.35;
    veins *= smoothstep(0.2, 1.6, vObj.x);
    vec3 N = normalize(vObjN);
    float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
    float rimward = 1.0 - nv;
    // The lamps sit in the far wall; bone shades the middle, the joints let more through
    float lampside = clamp(0.5 - 0.5 * N.z, 0.0, 1.0);
    float joint = exp(-pow((vObj.x - 1.9) * 1.6, 2.0)) + 0.8 * exp(-pow((vObj.x - 4.3) * 1.4, 2.0));
    float tip = smoothstep(1.2, -0.9, vObj.x);
    float t = 0.20 + 0.34 * lampside + 0.30 * rimward * rimward + 0.16 * joint + 0.22 * tip;
    float band = uFront > -1.5 ? exp(-pow((vObj.x - uFront) * 1.5, 2.0)) : 0.0;
    t *= 0.8 + 0.75 * band;
    t *= 1.0 - 0.90 * clamp(veins * 1.15, 0.0, 1.0) * uSee;
    float skin = dot(diffuseColor.rgb, vec3(0.5, 0.4, 0.1)) / 0.42;
    vec3 glow = mix(vec3(0.42, 0.012, 0.004), vec3(1.0, 0.17, 0.06), clamp(t, 0.0, 1.0));
    totalEmissiveRadiance += glow * t * 1.7 * mix(1.0, skin, 0.7) * uIR * finger;
  }`

export function createHand(data, rig, maps, veins) {
  maps.color.colorSpace = THREE.SRGBColorSpace
  for (const t of Object.values(maps)) {
    t.anisotropy = 4
    t.needsUpdate = true
  }
  const u = {
    tVeins: { value: veins },
    uIR: { value: 0 },
    uFront: { value: -2 },
    uSee: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSun: { value: new THREE.Color() },
    uBones: { value: Array.from({ length: 3 }, () => new THREE.Matrix4()) },
  }
  const mat = new THREE.MeshStandardMaterial({ map: maps.color, normalMap: maps.normal, roughnessMap: maps.rough, aoMap: maps.rough, roughness: 1 })
  mat.normalScale.setScalar(0.65)
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;' + bones)
      .replace('#include <beginnormal_vertex>', 'mat4 bend = bent();\nvec3 objectNormal = mat3(bend) * normal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = (bend * vec4(position, 1.0)).xyz;\nvObj = position;\nvObjN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + pars)
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n  diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.74) * 1.12;',
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + through)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + scatter)
  }
  const mesh = new THREE.Mesh(decode(data, rig), mat)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  // The shadow bends too
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial()
  mesh.customDepthMaterial.onBeforeCompile = (s) => {
    s.uniforms.uBones = u.uBones
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>' + bones)
      .replace('#include <begin_vertex>', 'vec3 transformed = (bent() * vec4(position, 1.0)).xyz;')
  }
  const at = new Float32Array(rig, 0, 9)
  const joints = Array.from({ length: 3 }, (_, i) => new THREE.Vector3().fromArray(at, i * 3))
  return { mesh, u, open: rigger(joints, u.uBones.value) }
}
