import * as THREE from 'three'
import { gradeLookup } from './grade'

// The building of /biometric/: one model, from its bare structure to the finished showroom at dusk. Made in Blender
// (tools/building). Every part knows when it arrives and from where, so the graphics card builds the house by itself
// from one number, the seconds of the film. The light is worked out in Blender too: one picture holds four lights (red the
// sky, green the warm lamps, blue the cool lines, alpha the sky from before: on the bare structure, and on the rest without
// the garden), which come on one after another.
// Lengths are metres, y is up, the entrance looks to +z.

const RANGE = 'vec4(1.6, 14.0, 6.0, 1.6)' // pictures and corners hold sqrt(light / RANGE), see tools/building/web.py
const WIDE = 6 // points of the table of parts that belong to one part
export const MAPS = ['limestone', 'concrete', 'marble', 'walnut', 'pedestal', 'cloth', 'carpet', 'polished']
const WARM = '#ffd3a1'
const LAMP = '#fff0df' // the lamps in the hall are nearly white
const COOL = '#8edcff'
const linear = (c) => new THREE.Color(c)
/** A colour that only tints: as bright as white */
const tint = (c) => {
  const v = linear(c)
  return v.multiplyScalar(1 / (0.2126 * v.r + 0.7152 * v.g + 0.0722 * v.b))
}

const common = /* glsl */ `
const vec3 LAMP = vec3(${tint(LAMP).toArray().map((v) => v.toFixed(4))});
uniform float uFinish; // how far the finished materials have come over the building, 0 to 1
uniform float uBuilt; // 0: the bare structure stands in the open;  1: the roof is on
uniform float uGrown; // the same for the ground: 1 once the lawns are there
uniform vec4 uFront;
uniform float uSoft;
uniform vec3 uSky[5]; // the colour of the sky's light on what looks up, to the front, left, right, back
uniform vec3 uOpen[5]; // how much of it there is where nothing stands in its way
uniform float uEmpty; // 1 at the beginning, when nearly nothing stands on the site
uniform vec4 uWarm; // the warm lamps: colour, and how far they are on
uniform vec4 uCool;
/** 0 where the finished material has not arrived yet, 1 behind its front */
float finished(vec3 p) {
#ifdef DONE
  return 1.0;
#endif
  float d = clamp(dot(p, uFront.xyz) + uFront.w, 0.0, 1.0);
  return smoothstep(0.0, uSoft, uFinish * (1.0 + 2.0 * uSoft) - d);
}
vec3 on(vec3 n, vec3 c[5]) {
  vec3 w = n * n;
  vec3 side = (n.x < 0.0 ? c[2] : c[3]) * w.x + (n.z > 0.0 ? c[1] : c[4]) * w.z;
  return side + w.y * (n.y > 0.0 ? c[0] : (c[1] + c[2] + c[3]) / 3.0);
}
/** early: 1 for what stands before the roof and the walls come */
vec3 lit(vec4 light, vec3 p, vec3 n, float early) {
  light *= light * ${RANGE};
#ifdef DONE
  float sky = light.r;
  float warm = 1.0;
#else
#ifdef GROUND
  float sky = mix(light.a, light.r, uGrown);
#else
  float sky = mix(light.a, light.r, uGrown); // the shadows of the planters and the trees come with them
  float open = on(n, uOpen).r;
  if (early > 0.5) {
    float foot = smoothstep(2.6, 0.7, p.y) * smoothstep(-0.6, 0.4, p.z);
    sky = mix(mix(light.a, open, uEmpty), light.r, uBuilt * mix(1.0, uGrown, foot));
  }
  sky = max(sky, 0.4 * open * (1.0 - uBuilt)); // what lies hidden later is seen while the parts arrive: never black
#endif
  // The lamps come on from the left to the right
  float warm = smoothstep(0.0, 1.0, uWarm.a * 1.8 - 0.8 * clamp((p.x + 30.0) / 55.0, 0.0, 1.0));
#endif
  float inside = smoothstep(0.6, -1.4, p.z) * (1.0 - 0.6 * smoothstep(1.2, 4.0, light.g)); // close to the lines of light it is warm there too
  return on(n, uSky) * sky + mix(uWarm.rgb, LAMP, inside) * (light.g * warm) + uCool.rgb * (light.b * uCool.a);
}`
const around = /* glsl */ `
uniform sampler2D uEnv;
uniform float uEvening;
vec3 around(vec3 d, float lod) {
  vec2 q = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) * 0.31830989);
  return textureLod(uEnv, q, lod).rgb * mix(0.5, 1.0, uEvening);
}`
export const ending = /* glsl */ `
uniform float uPlain; // 1 for the picture in the floor: light instead of colours of the screen
vec4 shown(vec3 light) { return vec4(uPlain > 0.5 ? min(light, vec3(24.0)) : graded(light), 1.0); }`

const head = /* glsl */ `
precision highp float;
precision highp int;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
`
const partVert = /* glsl */ `
${head}
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform highp sampler2D uParts;
uniform float uTime;
vec4 part(int i, int k) { return texelFetch(uParts, ivec2(k, i), 0); }
#ifdef FILM
uniform float uDoor; // how far the two doors stand open, in metres
out vec2 vFar; // how far along its part, and how far that is drawn
vec3 arrived(int i, float along, vec3 p, out float there) {
  vec4 a = part(i, 0);
  there = a.x <= 0.0 && a.x + a.y <= 0.0 ? 1.0 : clamp((uTime - a.x) / a.y, 0.0, 1.0);
  float e = 1.0 - (1.0 - there) * (1.0 - there) * (1.0 - there);
  vFar = vec2(along * 0.001, a.z > 0.5 ? mix(0.0, 1.01, 1.0 - (1.0 - there) * (1.0 - there)) : 2.0);
  p.x += a.w * uDoor;
  if (a.z > 0.5) return p;
  vec3 pivot = part(i, 3).xyz;
  return pivot + part(i, 1).xyz * (1.0 - e) + (p - pivot) * mix(part(i, 2).xyz, vec3(1.0), e);
}
#endif`

const surfaceVert = /* glsl */ `
${partVert}
#ifdef PICTURE
in vec2 uv1;
out vec2 vLight;
#else
in vec4 color;
out vec4 vLight;
#endif
out vec3 vPos;
out vec3 vN;
flat out vec4 vLook; // colour and roughness
flat out vec4 vMap; // which picture, the metres it covers, how much of a metal
#ifdef FILM
flat out float vEarly;
#endif
void main() {
#ifdef PICTURE
  vLight = uv1;
#else
  vLight = color;
#endif
  int i = int(uv.x + 0.5);
  vLook = part(i, 4);
  vMap = part(i, 5);
  vPos = position;
  vN = normal;
  vec3 p = position;
#ifdef FILM
  vEarly = dot(part(i, 0).xy, vec2(1.0)) < 2.3005 ? 1.0 : 0.0; // BARE in web.py
  float there;
  p = arrived(i, 1.0 - uv.y, p, there); // Blender writes 1 - v
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
#ifdef FILM
  if (there <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // not there yet
#endif
}`
const DAY = 'const vec3 DAY = vec3(0.42, 0.5, 0.5);' // green things are made for the evening: in the white light before it they would glare
const surfaceFrag = /* glsl */ `
${head}
precision highp sampler2DArray;
${gradeLookup}
${common}
${around}
${ending}
#ifdef PICTURE
uniform sampler2D uLight;
in vec2 vLight;
#else
in vec4 vLight;
#endif
#ifdef FILM
in vec2 vFar;
flat in float vEarly;
#else
const float vEarly = 0.0;
#endif
uniform sampler2DArray uMaps;
uniform vec2 uFine; // how small the pictures are that add up to the page, and by how many steps the stone has to be finer for it
uniform vec3 uClay;
#ifdef MIRROR
uniform sampler2D uMirror;
uniform mat4 uMirrorView;
uniform float uMirrorOn;
#ifdef GROUND
const float AWAY = 12.0; // about how far from the stone the things stand that it mirrors
const float ELSE = 0.4; // without its mirror it shows the sky alone, as if the building were not there
#else
const float AWAY = 7.0;
const float ELSE = 1.0;
#endif
#endif
#if defined(FLOOR) || defined(GROUND)
uniform sampler2D uStone;
const float FLAT = 1.0; // it is seen from the side, which would make its picture soft
#endif
#ifdef GROUND
const float OPEN = 0.85; // sqrt(light / RANGE) under the free sky
uniform sampler2D uLawn;
${DAY}
#endif
in vec3 vPos;
in vec3 vN;
flat in vec4 vLook;
flat in vec4 vMap;
out vec4 outColor;
void main() {
#ifdef FILM
  if (vFar.x > vFar.y) discard;
#endif
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vPos);
#ifdef PICTURE
  vec4 found = texture(uLight, vLight);
#ifdef GROUND
  vec2 rim = min(vLight, 1.0 - vLight);
  found = mix(vec4(OPEN, 0.0, 0.0, OPEN), found, smoothstep(0.0, 0.03, min(rim.x, rim.y))); // the open country around its picture
#endif
  vec3 light = lit(found, vPos, n, vEarly);
#else
  vec3 light = lit(vLight, vPos, n, vEarly);
#endif
  float done = finished(vPos);
  vec3 albedo = vLook.rgb;
  float grain = 0.5;
#ifdef FLOOR
  vec4 t = texture(uStone, vPos.xz / 4.8, uFine.y - FLAT);
  albedo = t.rgb * vLook.rgb * 0.74;
  grain = t.a;
#elif defined(GROUND)
  bool lawn = vMap.x > 99.5;
  vec4 t = lawn ? texture(uLawn, vPos.xz / 2.0, uFine.y) : texture(uStone, vPos.xz / 6.0, uFine.y - FLAT);
  if (vMap.x > -0.5) albedo *= t.rgb;
  if (lawn) albedo *= mix(DAY, vec3(1.0), uEvening);
  grain = lawn || vMap.x < -0.5 ? 0.0 : t.a;
#else
  if (vMap.x > -0.5) {
    // Laid on from the side the surface faces: one look at the picture instead of three
    vec3 w = abs(n);
    mat3 p = mat3(vPos, dFdx(vPos), dFdy(vPos));
    vec2 q0, q1, q2;
    if (w.y > max(w.x, w.z)) { q0 = p[0].xz; q1 = p[1].xz; q2 = p[2].xz; }
    else if (w.x > w.z) { q0 = vec2(p[0].z, -p[0].y); q1 = vec2(p[1].z, -p[1].y); q2 = vec2(p[2].z, -p[2].y); }
    else { q0 = vec2(p[0].x, -p[0].y); q1 = vec2(p[1].x, -p[1].y); q2 = vec2(p[2].x, -p[2].y); }
    vec2 per = 1.0 / vMap.yz;
    q1 *= per * 1024.0;
    q2 *= per * 1024.0;
    // Half-way between how far it is stretched along and across: the pictures add up, so it may be a little too sharp
    float lod = 0.25 * log2(max(dot(q1, q1), 1e-6) * max(dot(q2, q2), 1e-6)) + uFine.y;
    albedo *= textureLod(uMaps, vec3(q0 * per, vMap.x), lod).rgb;
  }
#endif
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float edge = pow(1.0 - facing, 5.0);
  vec3 raw = uClay * light;
  vec3 col = albedo * light;
#ifdef MIRROR
  // Its picture can be older than this one: what is mirrored has to be found in it, not the stone in front of that
  vec3 off = reflect(-v, n);
  vec4 m = uMirrorView * vec4(vPos + off * AWAY, 1.0);
  vec2 at = m.xy / m.w;
  vec3 seen;
  if (uMirrorOn > 0.0) {
    seen = textureLod(uMirror, at, 0.0).rgb;
    if (uMirrorOn < 1.0) seen = mix(around(off, 3.0) * ELSE, seen, uMirrorOn);
  } else seen = around(off, 3.0) * ELSE;
  #ifdef GROUND
  float wet = lawn || vMap.x < -0.5 ? 0.0 : 0.35 + 0.65 * grain;
  col += seen * (0.035 + 0.75 * edge) * wet;
  #else
  col += seen * (0.07 + 0.7 * edge) * (1.1 - 0.35 * grain);
  #endif
#else
  float rough = vLook.a;
  float metal = vMap.w;
  float bright = clamp(dot(light, vec3(0.5)), 0.12, 1.0); // where no light comes, there is nothing to mirror either
  vec3 seen = min(around(reflect(-v, n), 1.0 + 5.0 * rough), vec3(5.0)) * bright;
  col = mix(col, col * 0.25, metal) + seen * mix(vec3((0.04 + 0.7 * edge) * (1.0 - rough)), albedo * 1.15 + 0.3 * edge, metal);
#endif
  outColor = shown(mix(raw, col, done));
}`

const glassFrag = /* glsl */ `
${head}
${gradeLookup}
${common}
${around}
${ending}
in vec3 vPos;
in vec3 vN;
flat in vec4 vLook;
flat in vec4 vMap;
#ifdef FILM
in vec2 vFar;
#endif
out vec4 outColor;
void main() {
#ifdef FILM
  if (vFar.x > vFar.y) discard;
#endif
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vPos);
  if (dot(n, v) < 0.0) n = -n;
  float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  float done = finished(vPos);
  float f = min(1.0, (0.05 + 0.95 * edge) * 1.5 * vLook.a);
  vec3 seen = min(around(reflect(-v, n), 1.0), vec3(1.4));
  seen = mix(vec3(dot(seen, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 0.97, 1.2), seen, 0.3) * f; // the low sun's yellow would look like dirt on it
  // Before the glass is clear it is a thin grey sheet
  vec3 sheet = on(n, uSky) * 0.5;
  vec3 pane = mix((uPlain > 0.5 ? sheet : graded(sheet)) * 0.34, uPlain > 0.5 ? seen : graded(seen), done);
  outColor = vec4(min(pane, vec3(0.96)), 1.0); // what lies behind shows the less, the brighter this is
}`

const glowFrag = /* glsl */ `
${head}
${gradeLookup}
${ending}
flat in vec4 vLook;
#ifdef FILM
in vec2 vFar;
#endif
out vec4 outColor;
void main() {
#ifdef FILM
  if (vFar.x > vFar.y) discard;
#endif
  outColor = shown(vLook.rgb);
}`

const screenVert = surfaceVert.replace('in vec4 color;\nout vec4 vLight;', 'in vec2 uv1;\nout vec2 vAt;').replace('vLight = color;', 'vAt = uv1;')
const screenFrag = /* glsl */ `
${head}
${gradeLookup}
${ending}
uniform sampler2D uScreens; // the eight products' names, side by side
uniform float uNames;
uniform vec2 uFine;
uniform vec4 uCool;
in vec3 vPos;
in vec2 vAt;
flat in vec4 vLook;
flat in vec4 vMap;
#ifdef FILM
in vec2 vFar;
#endif
out vec4 outColor;
void main() {
#ifdef FILM
  if (vFar.x > vFar.y) discard;
#endif
  float w = vPos.x + vPos.z;
  float wave = 0.5 + 0.5 * sin(vPos.y * 9.0 + 1.6 * sin(w * 1.1 + 0.6 * sin(vPos.y * 1.7)) + 0.7 * sin(w * 2.7));
  vec3 col = mix(vec3(0.004, 0.042, 0.133), vec3(0.346, 0.767, 1.0), wave * wave) * 1.35;
  if (vMap.x > 0.5) {
    vec3 t = texture(uScreens, vec2((vMap.x - 1.0 + clamp(vAt.x, 0.004, 0.996)) / 8.0, vAt.y), uFine.y).rgb;
    col = mix(col, t * 1.25, uNames);
  }
  outColor = shown(col * mix(0.02, 1.0, uCool.a));
}`

const leafVert = /* glsl */ `
${head}
in vec3 position;
in vec2 uv;
#ifdef MANY
in mat4 instanceMatrix;
in vec4 aBorn; // when it grows, for how long
in vec3 aReach; // how much of each light reaches this plant
#endif
in vec4 color;
uniform float uTime;
uniform vec4 uBorn; // the same for a plant that stands only once, and how high its foot is
uniform vec3 uLeaf[4];
uniform vec3 uBark;
out vec3 vLight;
out vec3 vColor;
out vec3 vPos;
void main() {
  vec3 p = position;
  vec3 reach = vec3(1.0);
  vec4 born = uBorn;
#ifdef MANY
  born = aBorn;
  reach = aReach;
#endif
  float k = clamp((uTime - born.x) / born.y, 0.0, 1.0);
  k = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);
#ifdef MANY
  p = (instanceMatrix * vec4(p * k, 1.0)).xyz;
#else
  if (born.w > 0.5) p.y = mix(born.z, p.y, k);
#endif
  vPos = p;
  vLight = color.rgb * sqrt(reach);
  vColor = uv.y < 0.5 ? uBark : mix(uLeaf[0], uLeaf[1], uv.x); // Blender writes 1 - v
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  if (k <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`
const BLUE = (6 / 14).toFixed(4) // the third light of RANGE in parts of the second
const leafFrag = /* glsl */ `
${head}
const vec3 UP = vec3(0.0, 0.8, 0.6); // leaves look all ways
${DAY}
uniform float uEvening;
${gradeLookup}
${common}
${ending}
uniform float uThird; // the third light in the corners: 0 the cool lines, 1 warm lamps above
in vec3 vLight;
in vec3 vColor;
in vec3 vPos;
out vec4 outColor;
void main() {
  vec4 t = vec4(vLight, vLight.r);
  if (uThird > 0.5) t.gb = vec2(sqrt(t.g * t.g + t.b * t.b * ${BLUE}), 0.0);
  outColor = shown(vColor * mix(DAY, vec3(1.0), uEvening) * lit(t, vPos, UP, 0.0) * 1.35);
}`

const skyVert = /* glsl */ `
${head}
in vec3 position;
out vec3 vRay;
uniform mat4 uBack; // from the window to the direction in the world
void main() {
  vec4 a = uBack * vec4(position.xy, 1.0, 1.0);
  vRay = a.xyz / a.w - cameraPosition;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`
const skyFrag = /* glsl */ `
${head}
${gradeLookup}
${ending}
uniform sampler2D uMap;
uniform vec4 uSpan; // the directions its picture shows: from and to, across and up, in radians
uniform float uEvening;
in vec3 vRay;
out vec4 outColor;
void main() {
  vec3 d = normalize(vRay);
  vec3 studio = mix(vec3(0.8, 0.82, 0.85), vec3(0.5, 0.56, 0.64), clamp(d.y, 0.0, 1.0));
  studio *= mix(0.62, 3.8, smoothstep(0.2, 1.0, dot(d, vec3(-0.651, 0.651, 0.391))));
  float a = atan(d.x, -d.z);
  vec2 q = vec2((a - uSpan.x) / (uSpan.y - uSpan.x), 1.0 - (asin(d.y) - uSpan.z) / (uSpan.w - uSpan.z));
  vec3 t = texture(uMap, clamp(q, 0.001, 0.999)).rgb;
  outColor = shown(mix(studio, t * t * 4.0, uEvening));
}`

/** The numbers of all parts as a picture: when it arrives, from where, and what it is made of */
function table(info) {
  const n = info.parts.length
  const data = new Float32Array(n * WIDE * 4)
  info.parts.forEach(([look, , born, dur, ox, oy, oz, gx, gy, gz, px, py, pz, draw, screen, slide], i) => {
    const l = info.looks[look]
    const g = info.glows[look]
    const pane = { glass: 1, 'rail glass': 0.8, 'inner glass': 0.6 }[look]
    const layer = look === 'lawn' ? 100 : look === 'drive' ? 99 : l?.map ? MAPS.indexOf(l.map) : -1
    const color = g ? g.color.map((c) => c * g.power) : l ? (layer < 0 ? l.color : (l.tint ?? [1, 1, 1])) : [1, 1, 1]
    // From Blender's axes (z up) to these (y up)
    const rows = [[born, dur, draw, slide], [ox, oz, -oy, 0], [gx, gz, gy, 0], [px, pz, -py, 0], [...color, pane ?? l?.rough ?? 1], screen ? [screen, 0, 0, 0] : [look === 'wave screen' ? 0 : layer, l?.size?.[0] ?? 1, l?.size?.[1] ?? 1, l?.metal ?? 0]]
    rows.forEach((row, k) => data.set(row, (i * WIDE + k) * 4))
  })
  const t = new THREE.DataTexture(data, WIDE, n, THREE.RGBAFormat, THREE.FloatType)
  t.needsUpdate = true
  return t
}

function bytes(image) {
  const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d', { willReadFrequently: true })
  c.drawImage(image, 0, 0)
  return c.getImageData(0, 0, image.width, image.height).data
}

/** The colours of the screen for light, taken from Blender (tools/building/grade.py): a cube that gradeLookup in grade.js
 *  reads. In the picture its slices lie side by side, eight in a row */
export function gradeCube(image) {
  const n = image.width / 8
  const from = new Uint32Array(bytes(image).buffer)
  const to = new Uint32Array(n ** 3)
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) to.set(from.subarray((((b >> 3) * n + g) * 8 + (b & 7)) * n).subarray(0, n), (b * n + g) * n)
  const t = new THREE.Data3DTexture(new Uint8Array(to.buffer), n, n, n)
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** What shines in from around: half floats, with smaller and smaller copies for dull surfaces */
export function surroundings(image, top) {
  const from = bytes(image)
  const half = Uint16Array.from({ length: 256 }, (_, i) => THREE.DataUtils.toHalfFloat((i / 255) ** 2 * top))
  const to = new Uint16Array(from.length)
  for (let i = 0; i < from.length; i++) to[i] = half[from[i]]
  const t = new THREE.DataTexture(to, image.width, image.height, THREE.RGBAFormat, THREE.HalfFloatType)
  t.wrapS = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

/** The building in a scene. What is not loaded yet is added later, piece by piece, with the functions it returns */
export function createBuilding(renderer, scene, info, grade) {
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true
  const [fx, fy, fz, fw, soft] = info.front
  const u = {
    uGrade: { value: grade },
    uPlain: { value: 0 },
    uTime: { value: 0 },
    uDoor: { value: 0 },
    uFinish: { value: 0 },
    uBuilt: { value: 0 },
    uGrown: { value: 0 },
    uEvening: { value: 0 },
    uFront: { value: new THREE.Vector4(fx, fz, -fy, fw) },
    uSoft: { value: soft },
    uSky: { value: info.evening.map(() => new THREE.Color(1, 1, 1)) },
    uOpen: { value: (info.open ?? [1.265, 1.152, 1.447, 0.516, 0.587]).map((v) => new THREE.Color(v, v, v)) },
    uEmpty: { value: 0 },
    uWarm: { value: new THREE.Vector4(...tint(WARM), 0) },
    uCool: { value: new THREE.Vector4(...tint(COOL), 0) },
    uClay: { value: linear('#cfcdc9') },
    uParts: { value: table(info) },
    uMaps: { value: null },
    uMirror: { value: null },
    uMirrorView: { value: new THREE.Matrix4() },
    uBack: { value: new THREE.Matrix4() },
    uNames: { value: 0 },
    uFine: { value: new THREE.Vector2(1, 0) },
  }
  const blank = new THREE.DataArrayTexture(new Uint8Array(4).fill(200), 1, 1, 1)
  blank.needsUpdate = true
  u.uMaps.value = blank
  const grey = new THREE.DataTexture(new Uint16Array(4).fill(THREE.DataUtils.toHalfFloat(0.6)), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType)
  grey.needsUpdate = true
  const env = { out: { value: grey }, in: { value: grey } }
  const neutral = new THREE.Color(1, 1, 1)
  const evening = info.evening.map((c) => new THREE.Color(...c))

  const films = [] // materials that follow the film; afterwards they are swapped for the same without it
  const material = (vertexShader, fragmentShader, defines, uniforms, more = {}) => {
    const make = (d) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, defines: d, uniforms: { ...u, ...uniforms }, side: THREE.DoubleSide, toneMapped: false, ...more })
    const film = make({ ...defines, FILM: 1 })
    film.userData.after = () => {
      if (film.userData.still) return film.userData.still
      const still = (film.userData.still = make({ ...defines, DONE: 1 }))
      Object.assign(still.userData, { film, after: () => still })
      return still
    }
    return film
  }
  const meshes = {}
  const add = (name, geometry, mat, order, on) => {
    const m = (meshes[name] = new THREE.Mesh(geometry, mat))
    m.renderOrder = order
    m.frustumCulled = false
    m.matrixAutoUpdate = false
    m.userData.on = on // 'out': only seen from outside; 'floor', 'ground': the mirrors themselves
    films.push(m)
    scene.add(m)
    return m
  }
  const clean = (g) => {
    for (const n of ['uv2', 'uv3', 'tangent']) g.deleteAttribute(n)
    return g
  }
  const geometryOf = (root) => {
    const found = {}
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      if (!o.isMesh) return
      let named = o
      while (named.parent !== root) named = named.parent
      const name = named.userData.name ?? named.name
      ;(found[name] ??= []).push(clean(o.geometry))
    })
    return found
  }

  // The sky behind everything
  const sky = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: skyVert, fragmentShader: skyFrag, uniforms: { ...u, uMap: { value: white }, uSpan: { value: new THREE.Vector4(...[info.span[0] + 32, info.span[1] + 32, info.span[2], info.span[3]].map(THREE.MathUtils.degToRad)) } }, depthWrite: false, toneMapped: false }))
  sky.frustumCulled = false
  sky.renderOrder = 8
  scene.add(sky)

  const light = (t) => {
    t.anisotropy = 2
    return { value: t }
  }
  const stone = { floor: { value: white }, ground: { value: white }, lawn: { value: white } }
  const screens = { value: white }
  const mirrors = { ground: { value: 0 }, floor: { value: 0 } } // how far each of the two mirrors is on

  return {
    u,
    env,
    meshes,
    mirrors,
    /** The shell: structure, roof, walls, and the ground */
    house(root, lights) {
      const g = geometryOf(root)
      add('a_atlas', g.a_atlas[0], material(surfaceVert, surfaceFrag, { PICTURE: 1 }, { uLight: light(lights.atlas_a), uEnv: env.out }), 2)
      add('a_small', g.a_small[0], material(surfaceVert, surfaceFrag, {}, { uEnv: env.out }), 1)
      add('floor', g.floor[0], material(surfaceVert, surfaceFrag, { PICTURE: 1, FLOOR: 1, MIRROR: 1 }, { uLight: light(lights.floor), uEnv: env.in, uStone: stone.floor, uMirrorOn: mirrors.floor }), 4, 'floor')
      add('ground', g.ground[0], material(surfaceVert, surfaceFrag, { PICTURE: 1, GROUND: 1, MIRROR: 1 }, { uLight: light(lights.ground), uEnv: env.out, uStone: stone.ground, uLawn: stone.lawn, uMirrorOn: mirrors.ground }), 5, 'ground')
    },
    /** Glass, light lines and the rooms */
    hall(root, lights) {
      const g = geometryOf(root)
      add('b_atlas', g.b_atlas[0], material(surfaceVert, surfaceFrag, { PICTURE: 1 }, { uLight: light(lights.atlas_b), uEnv: env.in }), 2)
      add('b_small', g.b_small[0], material(surfaceVert, surfaceFrag, {}, { uEnv: env.in }), 1)
      add('glow', g.glow[0], material(surfaceVert.replace('in vec4 color;', '').replace('vLight = color;', ''), glowFrag, {}, {}), 3)
      add('screen', g.screen[0], material(screenVert, screenFrag, {}, { uScreens: screens }), 3)
      add('glass', g.glass[0], material(surfaceVert.replace('in vec4 color;', '').replace('vLight = color;', ''), glassFrag, {}, { uEnv: env.out }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor }), 9)
    },
    /** Plants: each once, and set out many times by the graphics card */
    green(root) {
      const g = geometryOf(root)
      const leaves = (n) => info.leaf[n].map((c) => new THREE.Vector3(...c))
      const bark = { value: new THREE.Vector3(...info.bark) }
      const mat = (kind, third, born, many) => {
        const m = new THREE.RawShaderMaterial({ defines: many ? { MANY: 1 } : {}, glslVersion: THREE.GLSL3, vertexShader: leafVert, fragmentShader: leafFrag, side: THREE.DoubleSide, toneMapped: false, uniforms: { ...u, uLeaf: { value: [...leaves(kind), ...leaves(kind)] }, uBark: bark, uThird: { value: third }, uBorn: { value: new THREE.Vector4(...born) } } })
        m.userData.after = () => m
        return m
      }
      const shared = mat('leaf', 1, [0, 1, 0, 0], true)
      const single = { 'own|Lawn grass': mat('grass', 0, [6.4, 0.6, 0.12, 1]), 'own|Near branch': mat('leaf', 0, [6.2, 0.6, 0, 0]), 'own|Hall tree': mat('leaf', 0, [6.5, 0.7, 0.95, 1]) }
      const sets = {}
      for (const row of info.green) (sets[row[0]] ??= []).push(row)
      const at = new THREE.Object3D()
      for (const [name, list] of Object.entries(g)) {
        const geometry = joined(list)
        if (name.startsWith('own|')) {
          add(name, geometry, single[name], 6, name === 'own|Hall tree' ? undefined : 'out').userData.dry = name !== 'own|Hall tree' // not seen in the mirrors
          continue
        }
        const all = sets[name.slice(6)] ?? []
        const inside = (r) => r[1] > -19 && r[1] < 19.4 && r[2] > -1 && r[2] < 29 && r[3] < 5
        for (const [side, rows] of [['in', all.filter(inside)], ['out', all.filter((r) => !inside(r))]]) {
          if (!rows.length) continue
          const own = geometry.clone()
          const m = new THREE.InstancedMesh(own, shared, rows.length)
          const [born, reach] = [new Float32Array(rows.length * 4), new Float32Array(rows.length * 3)]
          rows.forEach(([, x, y, z, yaw, size, from, dur, ...light], i) => {
            at.position.set(x, z, -y)
            at.rotation.y = yaw
            at.scale.setScalar(size)
            at.updateMatrix()
            m.setMatrixAt(i, at.matrix)
            born.set([from, dur, 0, 0], i * 4)
            reach.set(light.map((v) => Math.max(0, Math.min(v, 6))), i * 3)
          })
          own.setAttribute('aBorn', new THREE.InstancedBufferAttribute(born, 4))
          own.setAttribute('aReach', new THREE.InstancedBufferAttribute(reach, 3))
          m.frustumCulled = false
          m.renderOrder = 6
          m.userData.on = side === 'out' ? 'out' : undefined
          meshes[`${name} ${side}`] = m
          films.push(m)
          scene.add(m)
        }
      }
    },
    /** Stone, wood and cloth, all in one stack of pictures. One after another: the film runs meanwhile */
    async materials(list, { floor, ground, lawn }, pause) {
      const size = 1024
      const stack = new THREE.WebGLArrayRenderTarget(size, size, MAPS.length, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
      stack.texture.wrapS = stack.texture.wrapT = THREE.RepeatWrapping
      stack.texture.anisotropy = 1 // more than that costs a lot, and pictures that add up show hardly a difference
      await pour(renderer, stack, list, [floor, ground, lawn], pause)
      u.uMaps.value = stack.texture
      for (const [k, t] of Object.entries({ floor, ground, lawn })) stone[k].value = t
    },
    sky(t) {
      sky.material.uniforms.uMap.value = t
    },
    screens(t) {
      screens.value = t
      u.uNames.value = 1
    },
    /** Where the film stands: what has arrived, how far the materials, the evening and the lights have come */
    at({ time, empty, finish, built, grown, dusk, warm, cool }) {
      u.uTime.value = time
      u.uFinish.value = finish
      u.uEmpty.value = empty
      u.uBuilt.value = built
      u.uGrown.value = grown
      u.uEvening.value = dusk
      u.uSky.value.forEach((c, i) => c.lerpColors(neutral, evening[i], dusk))
      u.uWarm.value.w = warm
      u.uCool.value.w = cool
    },
    /** Everything has arrived: the same materials without the film's sums. Or back to it. but: names of what still moves */
    after(over = true, but = []) {
      for (const m of films) m.material = over && !but.some((n) => meshes[n] === m) ? m.material.userData.after() : (m.material.userData.film ?? m.material)
    },
    /** share: how small each picture is, next to the page */
    fine(share) {
      u.uFine.value.set(share, Math.log2(share))
    },
    back(camera) {
      u.uBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    },
    films,
  }
}

/** Leaves and bark of one plant in one mesh */
function joined(list) {
  if (list.length === 1) return list[0]
  const out = new THREE.BufferGeometry()
  const names = ['position', 'uv', 'color']
  for (const n of names) {
    const all = list.map((g) => g.attributes[n])
    const size = all[0].itemSize
    const a = new Float32Array(all.reduce((s, x) => s + x.count, 0) * size)
    let k = 0
    for (const x of all) for (let i = 0; i < x.count; i++) for (let c = 0; c < size; c++) a[k++] = x.getComponent(i, c)
    out.setAttribute(n, new THREE.BufferAttribute(a, size))
  }
  const index = []
  let base = 0
  for (const g of list) {
    for (let i = 0; i < g.index.count; i++) index.push(g.index.getX(i) + base)
    base += g.attributes.position.count
  }
  return out.setIndex(index)
}

const blit = {
  geometry: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
  camera: new THREE.Camera(),
  vertex: 'precision highp float; in vec3 position; out vec2 v; void main() { v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
}
function draw(renderer, target, layer, fragmentShader, uniforms) {
  const m = new THREE.Mesh(blit.geometry, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: blit.vertex, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false }))
  m.frustumCulled = false
  const s = new THREE.Scene().add(m)
  renderer.setRenderTarget(target, layer)
  renderer.render(s, blit.camera)
  renderer.setRenderTarget(null)
  return m.material
}
/** Pictures of any size into the layers of a stack, as light. keep: those that are used by themselves as well */
async function pour(renderer, stack, list, keep, pause) {
  for (const [i, t] of list.entries()) {
    stack.texture.generateMipmaps = i === list.length - 1
    draw(renderer, stack, i, 'precision highp float; uniform sampler2D uMap; in vec2 v; out vec4 o; void main() { o = vec4(texture(uMap, v).rgb, 1.0); }', { uMap: { value: t } }).dispose()
    if (!keep.includes(t)) {
      t.dispose()
      t.image.close?.()
    }
    await pause()
  }
}
/** A grey picture with the four lights above each other becomes one with four channels */
export function fourLights(renderer, t) {
  const { width, height } = t.image
  const target = new THREE.WebGLRenderTarget(width, height / 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
  draw(renderer, target, 0, `precision highp float; uniform highp sampler2D uMap; in vec2 v; out vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy); int h = ${height / 4}; o = vec4(texelFetch(uMap, p, 0).r, texelFetch(uMap, p + ivec2(0, h), 0).r, texelFetch(uMap, p + ivec2(0, 2 * h), 0).r, texelFetch(uMap, p + ivec2(0, 3 * h), 0).r); }`, { uMap: { value: t } }).dispose()
  t.dispose()
  t.image.close?.()
  return target.texture
}
