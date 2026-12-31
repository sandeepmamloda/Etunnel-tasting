import * as THREE from 'three'

// Blender's AgX with its look "Punchy", worked out once for a cube of colours. The hall fills the whole picture, and
// looking a colour up is far quicker than working it out for every pixel. showroom.js has the same as a formula, for the products.

const SIZE = 48
const TOP = 24 // the brightest light the table knows
const BEND = 300 // the larger, the more of the table goes to the dark colours
const rows = (m, v) => [0, 1, 2].map((r) => m[r] * v[0] + m[r + 3] * v[1] + m[r + 6] * v[2]) // m column by column
const TO2020 = [0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.088, 0.0433, 0.0113, 0.8956]
const TO709 = [1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187]
const INSET = [0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859]
const OUTSET = [1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405]
const clamp = (x) => Math.min(1, Math.max(0, x))
const curve = (x) => 15.5 * x ** 6 - 40.14 * x ** 5 + 31.96 * x ** 4 - 6.868 * x ** 3 + 0.4298 * x * x + 0.1191 * x - 0.00232
const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)

/** The colours of the screen for all of the hall's light */
export function gradeTable(exposure) {
  const data = new Uint16Array(SIZE ** 3 * 4)
  const light = Array.from({ length: SIZE }, (_, i) => (((BEND * TOP + 1) ** (i / (SIZE - 1)) - 1) / BEND) * exposure)
  let k = 0
  for (const b of light)
    for (const g of light)
      for (const r of light) {
        let c = rows(INSET, rows(TO2020, [r, g, b])).map((x) => Math.max(0, curve(clamp((Math.log2(Math.max(x, 1e-10)) + 12.47393) / 16.5))) ** 1.35)
        const grey = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722
        c = rows(TO709, rows(OUTSET, c.map((x) => grey + (x - grey) * 1.2)).map((x) => Math.max(0, x) ** 2.2))
        for (const x of c) data[k++] = THREE.DataUtils.toHalfFloat(srgb(clamp(x)))
        data[k++] = 15360 // 1
      }
  const t = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE)
  t.type = THREE.HalfFloatType
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** For shaders: graded(light) is what goes to the screen, with a little grain against bands */
export const gradeLookup = /* glsl */ `
uniform highp sampler3D uGrade;
vec3 graded(vec3 light) {
  vec3 at = log2(clamp(light, 0.0, ${TOP}.0) * ${BEND}.0 + 1.0) * ${(1 / Math.log2(BEND * TOP + 1)).toFixed(8)};
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  return texture(uGrade, at * ${((SIZE - 1) / SIZE).toFixed(8)} + ${(0.5 / SIZE).toFixed(8)}).rgb + (grain - 0.5) * 0.005;
}`
