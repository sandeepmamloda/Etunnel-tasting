import * as THREE from 'three'

// The place: a travertine hall with arches over a campus where people walk. One bay is repeated along x.
// Modelled in Blender (tools/environment.py) and made light for the page by tools/web.py: its light was
// calculated there and is read from images here, so the page only adds what moves: the people,
// the product's shadow, the reflection in the floor, the dark.
// Photos from Poly Haven (CC0): concrete_wall_008, concrete_floor_01. People: Microsoft Rocketbox (MIT).

export const BAY = 46
/** Towards the sun, as in the bake */
export const SUN = new THREE.Vector3(-0.306, 0.375, 0.875).normalize()
/** The campus in front of the arches repeats after this many units */
const CAMPUS = 230

const skyPars = /* glsl */ `
uniform sampler2D tSky, tSkyNight;
uniform float uLight;
// The pictures hold 80 degrees to both sides, from 10 degrees below the horizon to 50 above
vec3 skyAt(vec3 d, float lod) {
  float side = atan(d.x, -d.z) / 1.3962634;
  if (abs(side) > 1.0) side = sign(side) * (2.0 - abs(side));
  float up = asin(clamp(d.y, -1.0, 1.0)) / 1.0471976 + 0.1666667;
  vec2 p = vec2(side * 0.5 + 0.5, clamp(up, 0.004, 0.996));
  vec3 day = textureLod(tSky, p, lod).rgb;
  vec3 night = textureLod(tSkyNight, p, lod).rgb;
  day = mix(day, vec3(0.16, 0.30, 0.56), smoothstep(0.75, 1.0, up));
  night = mix(night, vec3(0.004, 0.009, 0.045), smoothstep(0.75, 1.0, up));
  return mix(night, day, uLight);
}`

const backVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = transpose(mat3(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 0.99999, 1.0);
}`

const backFrag = /* glsl */ `
precision highp float;
varying vec3 vDir;
${skyPars}
void main() { gl_FragColor = vec4(skyAt(normalize(vDir), 0.0), 1.0); }`

// What each surface is made of, by the number tools/web.py gave it (MATS)
const surfacePars = /* glsl */ `
uniform sampler2D tWall, tFloor, tLayers;
const vec3 TONE[18] = vec3[18](
  vec3(0.72, 0.655, 0.56), vec3(0.74, 0.68, 0.585), vec3(0.58, 0.52, 0.44), vec3(0.76, 0.695, 0.60), vec3(0.03), vec3(0.085, 0.074, 0.064),
  vec3(0.43, 0.295, 0.17), vec3(0.42, 0.41, 0.40), vec3(0.36, 0.25, 0.15), vec3(0.7, 0.8, 0.8), vec3(0.44, 0.41, 0.36), vec3(0.12, 0.19, 0.045),
  vec3(0.02, 0.045, 0.048), vec3(0.03), vec3(0.10, 0.075, 0.055), vec3(0.135, 0.235, 0.045), vec3(0.15, 0.225, 0.055), vec3(0.20, 0.245, 0.07));
// size of the photo, how much of it shows, how strong and how thin the layers of the stone are
const vec4 GRAIN[18] = vec4[18](
  vec4(23.0, 0.75, 0.5, 1.0), vec4(11.0, 0.14, 0.32, 1.0), vec4(16.0, 0.34, 0.0, 1.0), vec4(7.0, 0.14, 0.7, 3.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0),
  vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(30.0, 0.14, 0.0, 1.0), vec4(5.0, 0.5, 0.0, 1.0),
  vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0), vec4(9.0, 0.0, 0.0, 1.0));
const vec3 GREY = vec3(0.3, 0.6, 0.1);
/** rgb: colour; a: brightness of the photo there, 1 on average */
vec4 surface(int m, vec3 p, vec3 w) {
  vec4 g = GRAIN[m];
  vec2 q = w.y > 0.7 ? p.xz : w.x > w.z ? p.zy : p.xy;
  // The joints in the photo of the wall fall on the modelled ones
  vec2 at = q / g.x + (m == 0 ? vec2(-0.2235, 0.211) : vec2(0.0));
  vec3 wall = texture2D(tWall, at).rgb / dot(textureLod(tWall, at, 9.0).rgb, GREY);
  vec3 pebble = texture2D(tFloor, at).rgb / dot(textureLod(tFloor, at, 9.0).rgb, GREY);
  float lum = dot(m == 0 ? wall : pebble, GREY);
  vec2 bed = w.y > 0.7 ? p.xz * vec2(1.0, 0.25) : vec2(w.x > w.z ? p.z : p.x, p.y);
  vec2 n = texture2D(tLayers, bed * vec2(1.0 / 92.0, g.w / 23.0)).rg - 0.5;
  g.z *= w.y > 0.7 ? 0.25 : 1.0;
  float k = (1.0 + (lum - 1.0) * g.y) * (1.0 + n.x * 1.3 * g.z) * (1.0 + n.y * 0.9 * g.z);
  return vec4(TONE[m] * k, lum);
}
float joint(vec2 p, float size, float wide) {
  vec2 d = abs(fract(p / size + 0.5) - 0.5) * size;
  vec2 f = fwidth(p) + 1e-4;
  vec2 k = clamp((wide + f * 0.5 - d) / f, 0.0, 1.0) * min(vec2(1.0), 2.0 * wide / f + 0.25);
  return max(k.x, k.y);
}
vec3 haze(vec3 c, float far) { return mix(c, mix(vec3(0.004, 0.010, 0.028), vec3(0.60, 0.64, 0.69), uLight), 1.0 - exp(-max(0.0, far - 60.0) * 0.0028)); }`

const hallVert = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute float mat;
varying float vMat;
varying vec3 vW;
varying vec3 vN;
varying vec2 vLm;
varying vec4 vRefl;
uniform mat4 uMirror;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position / 400.0, 1.0);
  vW = worldPosition.xyz;
  vN = normal;
  vLm = uv;
  vMat = mat;
  vRefl = uMirror * worldPosition;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`

const hallFrag = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying float vMat;
varying vec3 vW;
varying vec3 vN;
varying vec2 vLm;
varying vec4 vRefl;
uniform sampler2D tDay, tSun, tNight, tMirror;
uniform float uLines, uGap, uMirrorOn;
uniform vec4 uFoot; // half size of what stands on the plinth, how tightly it touches, bays
${skyPars}
${surfacePars}
vec3 light(sampler2D t) { vec3 c = texture2D(t, vLm).rgb; return c * c * 2.0; }
void main() {
  int m = int(vMat + 0.5);
  vec3 n = normalize(vN);
  vec3 w = abs(n);
  vec4 stone = surface(m, vW, w);
  vec3 albedo = stone.rgb;
  if (m == 2) albedo *= 1.0 - 0.8 * joint(vW.xz - vec2(5.5, -38.7), 11.5, 0.045);

  float sun = texture2D(tSun, vLm).r;
  sun = sun * sun * getShadowMask();
  // Soft contact where the product meets the plinth
  float touch = 0.0;
  if (uFoot.z > 0.0 && w.y > 0.7) {
    vec2 c = vW.xz;
    if (uGap > 0.0) c.x = mod(c.x + uGap * 0.5, uGap) - uGap * 0.5;
    vec2 e = max(abs(c) - uFoot.xy, 0.0);
    touch = exp(-dot(e, e) * 1.6) * uFoot.z * smoothstep(1.9, 2.15, vW.y);
  }
  vec3 day = light(tDay) * (1.0 - 0.6 * touch) + vec3(1.0, 0.84, 0.67) * 1.1 * sun;
  vec3 night = light(tNight) * (1.0 - 0.6 * touch) * uLines + vec3(0.010, 0.014, 0.030);
  vec3 lit = mix(night, day, uLight);
  vec3 col = albedo * lit;
  vec3 v = normalize(cameraPosition - vW);

  if (m >= 5 && m <= 7) {
    // Brushed metal: what is around it, blurred
    vec3 r = reflect(-v, n);
    col = albedo * (lit * 0.75 + skyAt(normalize(r + vec3(0.0, 0.2, 0.0)), 7.0) * 0.45);
  }
  if (m == 2) {
    float f = 0.045 + 0.75 * pow(1.0 - max(0.0, v.y), 4.0);
    vec2 r = vRefl.xy / vRefl.w + (stone.a - 1.0) * 0.004;
    vec3 c = texture2D(tMirror, r).rgb * 0.36;
    c += texture2D(tMirror, r + vec2(0.004, 0.003)).rgb * 0.16 + texture2D(tMirror, r + vec2(-0.004, 0.005)).rgb * 0.16;
    c += texture2D(tMirror, r + vec2(0.002, -0.006)).rgb * 0.16 + texture2D(tMirror, r + vec2(-0.003, -0.003)).rgb * 0.16;
    col = mix(col, c, f * uMirrorOn);
  }
  gl_FragColor = vec4(haze(col, length(vW - cameraPosition)), 1.0);
}`

// Light lines and the dark gaps behind the panels
const glowFrag = /* glsl */ `
precision highp float;
varying float vMat;
varying vec3 vW;
uniform float uLight, uLines;
void main() {
  int m = int(vMat + 0.5);
  vec3 col = vec3(0.012, 0.011, 0.010) * uLight;
  if (m == 8) col = vec3(0.20, 0.135, 0.08) * uLight + vec3(0.16, 0.72, 1.35) * mix(1.5, 0.5, uLight) * uLines;
  if (m == 9) col = vec3(0.62, 1.05, 1.15) * uLight + vec3(0.16, 0.72, 1.35) * mix(1.5, 0.5, uLight) * uLines;
  gl_FragColor = vec4(col, 1.0);
}`

const signFrag = /* glsl */ `
precision highp float;
varying float vMat;
varying vec3 vW;
uniform float uLight, uLines;
uniform vec3 uEye;
void main() {
  bool ink = vMat > 12.5;
  vec3 col = ink ? vec3(0.02) : mix(vec3(0.02, 0.10, 0.115) * uLines + vec3(0.003, 0.005, 0.009), vec3(0.30, 0.385, 0.335), uLight);
  // No lettering behind the text of the page, which stands on the left
  gl_FragColor = vec4(col, ink ? 0.9 * smoothstep(-9.0, -3.0, vW.x - uEye.x) : 0.62);
}`

const plainVert = /* glsl */ `
attribute float mat;
varying float vMat;
varying vec3 vW;
void main() {
  vec4 p = modelMatrix * instanceMatrix * vec4(position / 400.0, 1.0);
  if (mat > 8.5 && mat < 9.5) p.y += 0.02; // clear of the stone below
  vW = p.xyz;
  vMat = mat;
  gl_Position = projectionMatrix * viewMatrix * p;
}`

const groundVert = /* glsl */ `
attribute float mat;
uniform vec2 uCampus;
varying float vMat;
varying vec3 vW;
varying vec2 vLm;
void main() {
  vec3 p = position / 400.0;
  p.x += gl_InstanceID == 0 ? uCampus.x : uCampus.y;
  vW = p;
  vLm = uv;
  vMat = mat;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const groundFrag = /* glsl */ `
precision highp float;
varying float vMat;
varying vec3 vW;
varying vec2 vLm;
uniform sampler2D tGround, tRipple;
uniform float uTime;
${skyPars}
${surfacePars}
void main() {
  int m = int(vMat + 0.5);
  vec3 lit = texture2D(tGround, vLm).rgb;
  lit = mix(vec3(0.012, 0.016, 0.034), lit * lit * 2.0, uLight);
  vec3 col = surface(m, vW, vec3(0.0, 1.0, 0.0)).rgb * lit;
  if (m == 10) col *= 1.0 - 0.55 * joint(vW.xz - vec2(-14.0, -40.2), 7.0, 0.05);
  if (m == 12) {
    vec2 q = vW.xz * vec2(0.05, 0.11);
    vec2 r = texture2D(tRipple, q + vec2(uTime * 0.008, uTime * 0.013)).xy + texture2D(tRipple, q * 1.7 - vec2(uTime * 0.011, uTime * 0.006)).xy - 1.0;
    vec3 v = normalize(cameraPosition - vW);
    vec3 n = normalize(vec3(r.x * 0.16, 1.0, r.y * 0.16));
    vec3 d = reflect(-v, n);
    d.y = abs(d.y) + 0.02;
    col = vec3(0.014, 0.034, 0.036) * mix(0.1, 1.0, uLight) + skyAt(d, 2.0) * (0.03 + 0.97 * pow(1.0 - max(0.0, dot(v, n)), 5.0));
  }
  gl_FragColor = vec4(col, 1.0);
}`

const plantVert = /* glsl */ `
attribute float mat;
uniform vec2 uCampus;
varying vec3 vC;
uniform float uTime, uLight;
vec3 tone(int m) {
  if (m == 15) return vec3(0.135, 0.235, 0.045);
  if (m == 16) return vec3(0.15, 0.225, 0.055);
  if (m == 17) return vec3(0.20, 0.245, 0.07);
  if (m == 14) return vec3(0.10, 0.075, 0.055);
  if (m == 13) return vec3(0.03);
  if (m == 7) return vec3(0.42, 0.41, 0.40);
  return vec3(0.74, 0.655, 0.53);
}
void main() {
  vec3 p = position / 250.0;
  int m = int(mat + 0.5);
  float leaf = m >= 15 ? 1.0 : 0.0;
  // A light wind
  p.xz += leaf * vec2(sin(uTime * 1.1 + p.x * 0.35 + p.y * 0.5), cos(uTime * 0.9 + p.z * 0.4)) * 0.012 * max(0.0, p.y);
  p.x += gl_InstanceID == 0 ? uCampus.x : uCampus.y;
  float r = fract(sin(float(gl_VertexID / 4) * 12.9898) * 43758.5453);
  // Light shines through leaves
  vec3 lit = color.rgb * color.rgb * 2.1 + (leaf > 0.5 ? vec3(0.17, 0.20, 0.17) : m == 14 ? vec3(0.32, 0.36, 0.44) : vec3(0.0));
  vC = tone(m) * mix(1.0, 0.72 + 0.6 * r, leaf) * (1.0 + 0.35 * leaf) * mix(vec3(0.014, 0.020, 0.042), lit, uLight);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const plantFrag = /* glsl */ `
precision highp float;
varying vec3 vC;
void main() { gl_FragColor = vec4(vC, 1.0); }`

// People: each corner follows up to two bones; the bones of every frame of a step lie in a picture
const walkPars = /* glsl */ `
uniform vec4 uWalk[WALKERS]; // x, z, heading
uniform sampler2D tGround;
uniform vec3 uNear; // half width, nearest and farthest edge of the campus
const float TALL = 4.29;
vec3 lightAt(vec2 at, float x0) { vec3 c = textureLod(tGround, vec2((at.x - x0 + uNear.x) / (2.0 * uNear.x), (-at.y - uNear.y) / (uNear.z - uNear.y)), 0.0).rgb; return c * c * 2.0; }`

const peopleVert = /* glsl */ `
${walkPars}
attribute float who;
attribute vec2 bone;
attribute float hold;
uniform vec3 uStep[WALKERS]; // the two nearest frames and how far between them
uniform highp sampler2D tBones;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vLit;
mat4 at(int b, int row) {
  return transpose(mat4(texelFetch(tBones, ivec2(b * 3, row), 0), texelFetch(tBones, ivec2(b * 3 + 1, row), 0), texelFetch(tBones, ivec2(b * 3 + 2, row), 0), vec4(0.0, 0.0, 0.0, 1.0)));
}
void main() {
  int i = int(who + 0.5);
  vec3 s = uStep[i];
  int a = int(s.x + 0.5), c = int(s.y + 0.5), b0 = int(bone.x + 0.5), b1 = int(bone.y + 0.5);
  mat4 m = (at(b0, a) * (1.0 - s.z) + at(b0, c) * s.z) * hold + (at(b1, a) * (1.0 - s.z) + at(b1, c) * s.z) * (1.0 - hold);
  vec3 p = (m * vec4(position / 16000.0, 1.0)).xyz * TALL;
  vec4 w = uWalk[i];
  float co = cos(w.z), si = sin(w.z);
  mat3 turn = mat3(co, 0.0, -si, 0.0, 1.0, 0.0, si, 0.0, co);
  p = turn * p + vec3(w.x, -0.5, w.y);
  vN = turn * mat3(m) * normal;
  vUv = uv;
  vLit = lightAt(w.xy, w.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const peopleFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vLit;
uniform sampler2D tPeople;
uniform float uLight;
void main() {
  vec4 c = texture2D(tPeople, vUv);
  if (c.a < 0.45) discard;
  vec3 n = normalize(vN);
  // Open sky above and around, light from the ground below; the sun comes from the hall
  vec3 day = vLit * (0.62 + 0.38 * n.y) + vLit * max(0.0, dot(n, vec3(-0.306, 0.375, 0.875))) * 0.45;
  vec3 night = vec3(0.020, 0.028, 0.055) * (0.7 + 0.3 * n.y);
  gl_FragColor = vec4(c.rgb * mix(night, day, uLight), 1.0);
}`

const blobVert = /* glsl */ `
${walkPars}
varying vec2 vP;
void main() {
  vec4 w = uWalk[gl_InstanceID];
  vP = position.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(w.x + position.x * 1.7, -0.46, w.y + position.z * 1.7, 1.0);
}`
const blobFrag = /* glsl */ `
precision highp float;
varying vec2 vP;
uniform float uLight;
void main() { float d = length(vP); gl_FragColor = vec4(vec3(0.0), smoothstep(1.0, 0.0, d) * 0.6 * mix(0.5, 1.0, uLight)); }`

const moteVert = /* glsl */ `
uniform vec3 uEye;
uniform float uTime;
uniform float uPx;
varying float vA;
void main() {
  vec3 p = position;
  float s = fract(p.x * 7.13 + p.z * 3.7);
  p.y = mod(p.y + uTime * (0.05 + s * 0.08), 18.0);
  p.x = mod(p.x + uTime * 0.08 + sin(uTime * 0.2 + s * 40.0) * 0.9 + 24.0, 48.0) - 24.0 + uEye.x;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uPx * (0.02 + 0.03 * s) / -mv.z, 1.0, 9.0);
  vA = (0.2 + 0.6 * s) * smoothstep(3.0, 9.0, -mv.z) * (0.5 + 0.5 * sin(uTime * 0.7 + s * 60.0));
}`
const moteFrag = /* glsl */ `
precision highp float;
uniform float uLight;
varying float vA;
void main() {
  float a = smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0) * vA;
  gl_FragColor = vec4(mix(vec3(0.25, 0.3, 0.9), vec3(1.0, 0.93, 0.8), uLight), a * 0.45);
}`

/** The .bin files of tools/web.py: length of a json, the json with [offset, count] of each part, the parts */
function openBin(data) {
  const size = new Uint32Array(data, 0, 1)[0]
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)))
  return { head, at: (key) => 4 + size + head[key][0], count: (key) => head[key][1] }
}

/** 16 bytes a corner: position and material (int16), normal (int8), place in the light picture (uint16) */
function part(data, bin, key) {
  const g = new THREE.BufferGeometry()
  const [at, n] = [bin.at(key), bin.count(key)]
  const short = new THREE.InterleavedBuffer(new Int16Array(data, at, n * 8), 8)
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(short, 3, 0))
  g.setAttribute('mat', new THREE.InterleavedBufferAttribute(short, 1, 3))
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(data, at, n * 16), 16), 3, 8, true))
  g.setAttribute('uv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(data, at, n * 8), 8), 2, 6, true))
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, bin.at(key + 'Index'), bin.count(key + 'Index')), 1))
  return g
}

/** Plants, lamps, benches: four corners after each other, with their light */
function readPlants(data) {
  const bin = openBin(data)
  const [at, n] = [bin.at('quads'), bin.count('quads')]
  const short = new THREE.InterleavedBuffer(new Int16Array(data, at, n * 6), 6)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(short, 3, 0))
  g.setAttribute('mat', new THREE.InterleavedBufferAttribute(short, 1, 3))
  g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(data, at, n * 12), 12), 3, 8, true))
  const index = new Uint32Array((n / 4) * 6)
  for (let q = 0, i = 0; q < n; q += 4) for (const c of [0, 1, 2, 0, 2, 3]) index[i++] = q + c
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

/** Everybody in one mesh, and `move(time)`, which says where they are and which step they take */
function readPeople(data, uniforms, eye) {
  const bin = openBin(data)
  const { cast, walkers, bones, loop, every } = bin.head
  const total = walkers.reduce((s, w) => ({ v: s.v + bin.count('v' + w.who), i: s.i + bin.count('i' + w.who) }), { v: 0, i: 0 })
  const bytes = new Uint8Array(total.v * 16)
  const who = new Uint8Array(total.v)
  const index = new Uint32Array(total.i)
  let [v, i] = [0, 0]
  walkers.forEach((w, k) => {
    const n = bin.count('v' + w.who)
    bytes.set(new Uint8Array(data, bin.at('v' + w.who), n * 16), v * 16)
    who.fill(k, v, v + n)
    for (const c of new Uint16Array(data, bin.at('i' + w.who), bin.count('i' + w.who))) index[i++] = c + v
    v += n
  })
  const g = new THREE.BufferGeometry()
  const shorts = new THREE.InterleavedBuffer(new Int16Array(bytes.buffer), 8)
  const small = new THREE.InterleavedBuffer(bytes, 16)
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(shorts, 3, 0))
  g.setAttribute('bone', new THREE.InterleavedBufferAttribute(small, 2, 6))
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bytes.buffer), 16), 3, 8, true))
  g.setAttribute('hold', new THREE.InterleavedBufferAttribute(small, 1, 11, true))
  g.setAttribute('uv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(bytes.buffer), 8), 2, 6, true))
  g.setAttribute('who', new THREE.BufferAttribute(who, 1))
  g.setIndex(new THREE.BufferAttribute(index, 1))

  const first = []
  let rows = 0
  for (const c of cast) {
    first.push(rows)
    rows += c.frames
  }
  const pose = new Float32Array(rows * bones * 12)
  cast.forEach((c, k) => new Int16Array(data, bin.at('f' + k), bin.count('f' + k)).forEach((x, j) => (pose[first[k] * bones * 12 + j] = x / 8000)))
  const tBones = new THREE.DataTexture(pose, bones * 3, rows, THREE.RGBAFormat, THREE.FloatType)
  tBones.needsUpdate = true

  const ways = walkers.map((_, k) => new Float32Array(data, bin.at('way' + k), bin.count('way' + k)))
  // The middle of each walk, to know which piece of the campus is nearest
  const middle = ways.map((w) => w.reduce((s, x, j) => (j % 3 ? s : s + x), 0) / (w.length / 3))
  const spots = walkers.map(() => new THREE.Vector4())
  const steps = walkers.map(() => new THREE.Vector3())
  const all = { ...uniforms, uWalk: { value: spots }, uStep: { value: steps }, tBones: { value: tBones } }
  const defines = { WALKERS: walkers.length }
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines, vertexShader: peopleVert, fragmentShader: peopleFrag, uniforms: all }))
  const plane = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ defines, vertexShader: blobVert, fragmentShader: blobFrag, uniforms: all, transparent: true, depthWrite: false }),
    walkers.length,
  )
  mesh.frustumCulled = plane.frustumCulled = false

  function move(time) {
    const frame = (time * 30) % loop
    const j = Math.floor(frame / every)
    const k = frame / every - j
    walkers.forEach((w, n) => {
      const way = ways[n]
      const on = (c) => way[j * 3 + c] + (way[j * 3 + 3 + c] - way[j * 3 + c]) * k
      const shift = Math.round((eye.value.x - middle[n]) / CAMPUS) * CAMPUS
      spots[n].set(on(0) + shift, on(1), on(2), shift)
      const { frames } = cast[w.who]
      const step = ((((frame + 1 - w.start) / w.scale) % frames) + frames) % frames
      const a = Math.floor(step) % frames
      steps[n].set(first[w.who] + a, first[w.who] + ((a + 1) % frames), step - Math.floor(step))
    })
  }
  return { mesh, plane, move }
}

export function createHall(renderer, scene, a, bays, foot) {
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const tiles = [a.wall, a.wallN, a.floor, a.layers]
  for (const t of [...tiles, a.sky, a.skyNight, a.people, a.day, a.sun, a.night, a.ground]) {
    const tiled = tiles.includes(t)
    const photo = [a.wall, a.floor, a.sky, a.skyNight, a.people].includes(t)
    t.wrapS = t.wrapT = tiled ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
    t.colorSpace = photo ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.generateMipmaps = tiled || photo
    t.minFilter = t.generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
    t.magFilter = THREE.LinearFilter
    if (tiled) t.anisotropy = aniso
    t.needsUpdate = true
  }
  const light = { value: 1 }
  const lines = { value: 0 }
  const time = { value: 0 }
  const px = { value: 1000 }
  const eye = { value: new THREE.Vector3() }
  const sky = { tSky: { value: a.sky }, tSkyNight: { value: a.skyNight }, uLight: light }

  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ vertexShader: backVert, fragmentShader: backFrag, uniforms: sky, depthWrite: false }),
  )
  back.frustumCulled = false
  back.renderOrder = -1
  scene.add(back)

  // --- the bays
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  const mirrorMatrix = { value: new THREE.Matrix4() }
  const mirrorOn = { value: 0 }
  const stones = { tWall: { value: a.wall }, tFloor: { value: a.floor }, tLayers: { value: a.layers } }
  const bin = openBin(a.mesh)
  const from = -2
  const count = bays + 5
  const repeat = (g, material, n, x) => {
    const m = new THREE.InstancedMesh(g, material, n)
    for (let k = 0; k < n; k++) m.setMatrixAt(k, new THREE.Matrix4().makeTranslation(x(k), 0, 0))
    m.frustumCulled = false
    scene.add(m)
    return m
  }
  const [, floor] = ['solid', 'floor'].map((key) => {
    const material = new THREE.ShaderMaterial({
      lights: true,
      vertexShader: hallVert,
      fragmentShader: hallFrag,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        ...sky,
        ...stones,
        uLines: lines,
        tDay: { value: a.day },
        tSun: { value: a.sun },
        tNight: { value: a.night },
        tMirror: { value: null },
        uMirror: mirrorMatrix,
        uMirrorOn: mirrorOn,
        uGap: { value: bays > 1 ? BAY : 0 },
        uFoot: { value: new THREE.Vector4(foot?.[0] ?? 0, foot?.[1] ?? 0, foot ? 1 : 0, 0) },
      },
    })
    const m = repeat(part(a.mesh, bin, key), material, count, (k) => (from + k) * BAY)
    m.receiveShadow = true
    return m
  })

  // --- light lines, bright in the dark; glass signs between the arches
  const glow = { uLight: light, uLines: lines, uEye: eye }
  repeat(part(a.mesh, bin, 'glow'), new THREE.ShaderMaterial({ vertexShader: plainVert, fragmentShader: glowFrag, uniforms: glow, side: THREE.DoubleSide }), count, (k) => (from + k) * BAY)
  const glass = new THREE.ShaderMaterial({ vertexShader: plainVert, fragmentShader: signFrag, uniforms: glow, transparent: true, depthWrite: false })
  const signAt = (k) => (from + (k >> 1)) * BAY + (k % 2 ? 32.5 : 5.5)
  repeat(part(a.mesh, bin, 'sign'), glass, count * 2, signAt)
  const ink = new THREE.ShaderMaterial({ vertexShader: plainVert, fragmentShader: signFrag, uniforms: glow, transparent: true, depthWrite: false })
  for (let t = 0; t < 4; t++) {
    const mine = Array.from({ length: count * 2 }, (_, k) => k).filter((k) => (from * 2 + k + 1 + 8) % 4 === t)
    repeat(part(a.mesh, bin, 'text' + t), ink, mine.length, (k) => signAt(mine[k]))
  }

  // --- the campus: on the homepage always the two pieces nearest to the visitor
  const campus = { value: new THREE.Vector2(0, CAMPUS) }
  const pieces = bays > 1 ? 2 : 1
  const { span, near, far } = bin.head
  const ground = { tGround: { value: a.ground }, uNear: { value: new THREE.Vector3(span, near, far) } }
  repeat(
    part(a.mesh, bin, 'ground'),
    new THREE.ShaderMaterial({ vertexShader: groundVert, fragmentShader: groundFrag, uniforms: { ...sky, ...stones, ...ground, tRipple: { value: a.wallN }, uTime: time, uCampus: campus } }),
    pieces,
    () => 0,
  )
  repeat(
    readPlants(a.plants),
    new THREE.ShaderMaterial({ vertexShader: plantVert, fragmentShader: plantFrag, uniforms: { uLight: light, uTime: time, uCampus: campus }, vertexColors: true, side: THREE.DoubleSide }),
    pieces,
    () => 0,
  )
  // Drawn first of all, so everything else already knows where it is
  back.onBeforeRender = () => {
    const k = Math.round(eye.value.x / CAMPUS)
    campus.value.set(k * CAMPUS, (eye.value.x > k * CAMPUS ? k + 1 : k - 1) * CAMPUS)
    people?.move(time.value)
  }
  let people = null

  // --- what the products reflect: this hall, plus two soft boxes for crisp edges
  const boxes = new THREE.Group()
  const box = (r, g, b, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial())
    m.material.color.setRGB(r, g, b)
    m.position.set(x, y, z)
    boxes.add(m)
  }
  box(3.2, 3.3, 3.6, 26, 0.2, 14, -2, 30, 6)
  box(5, 4.4, 3.6, 16, 26, 0.2, -14, 16, 34)
  box(0.9, 0.88, 0.85, 90, 40, 0.2, 0, 20, 46)
  scene.add(boxes)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(scene, 0.01, 0.5, 400, { position: new THREE.Vector3(0, 6, 0) }).texture
  pmrem.dispose()
  scene.remove(boxes)
  scene.environment = env

  // --- people on their way
  people = readPeople(a.walkers, { ...ground, uLight: light, tPeople: { value: a.people } }, eye)
  scene.add(people.mesh, people.plane)

  // --- dust in the sun
  const N = 160
  const mp = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) mp.set([((i * 0.7548) % 1) * 48 - 24, ((i * 0.5698) % 1) * 18, ((i * 0.3247) % 1) * 34 - 22], i * 3)
  const mg = new THREE.BufferGeometry()
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3))
  const motes = new THREE.Points(
    mg,
    new THREE.ShaderMaterial({
      vertexShader: moteVert,
      fragmentShader: moteFrag,
      uniforms: { uTime: time, uPx: px, uLight: light, uEye: eye },
      transparent: true,
      depthWrite: false,
    }),
  )
  motes.frustumCulled = false
  scene.add(motes)

  // --- floor reflection: the scene once more, from below, small
  const under = new THREE.PerspectiveCamera()
  const dir = new THREE.Vector3()
  const at = new THREE.Vector3()
  const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  function reflect(camera) {
    camera.updateMatrixWorld()
    camera.getWorldDirection(dir)
    under.position.copy(camera.position).setY(-camera.position.y)
    at.copy(under.position).add(dir.setY(-dir.y))
    under.up.set(0, -1, 0)
    under.lookAt(at)
    under.updateMatrixWorld(true)
    under.projectionMatrix.copy(camera.projectionMatrix)
    under.projectionMatrix.elements[8] *= -1 // the picture is shifted sideways for the text
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert()
    mirrorMatrix.value.copy(HALF).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse)
    floor.visible = motes.visible = people.mesh.visible = people.plane.visible = false
    floor.material.uniforms.tMirror.value = null
    renderer.setRenderTarget(mirror)
    renderer.clear()
    renderer.render(scene, under)
    renderer.setRenderTarget(null)
    floor.visible = motes.visible = people.mesh.visible = people.plane.visible = true
    floor.material.uniforms.tMirror.value = mirror.texture
    mirrorOn.value = 1
  }
  /** For slow machines: a matt floor, and the scene is drawn once per frame */
  function matt() {
    mirrorOn.value = 0
    floor.material.uniforms.tMirror.value = null
    mirror.dispose()
  }

  return {
    light,
    time,
    px,
    eye: eye.value,
    reflect,
    matt,
    setLines: (k) => (lines.value = k),
    resize: (w, h) => mirror.setSize(Math.max(4, Math.round(w * 0.4)), Math.max(4, Math.round(h * 0.4))),
  }
}
