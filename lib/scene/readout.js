import * as THREE from 'three'

// What the scanner sees, on a dark pane. A line reads it in, then the pattern is picked out.
// Once it matches the registered one, it lights up.

const vert = /* glsl */ `
varying vec2 vP;
uniform vec2 uHalf;
void main() {
  vP = position.xy * uHalf;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0);
}`

export const pars = /* glsl */ `
precision highp float;
varying vec2 vP;
uniform vec2 uHalf;
uniform sampler2D tMap;
uniform float uAlpha, uRead, uPick, uMatch, uTime;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

const vec3 BLUE = vec3(0.36, 0.42, 1.0);
const vec3 PALE = vec3(0.84, 0.90, 1.0);`

const veinFrag = /* glsl */ `
${pars}
void main() {
  float s = uHalf.y / 1.6; // sizes below are for the full-size pane
  vec2 p = vP / s;
  vec2 h = uHalf / s;
  float edge = box(p, h, 0.14);
  float aa = fwidth(edge) + 1e-4;
  float pane = 1.0 - smoothstep(-aa, aa, edge);
  float frame = 1.0 - smoothstep(0.0, aa * 1.5, abs(edge + 0.015) - 0.006);
  vec2 g = p / h; // -1..1 across the pane
  float line = g.x * 0.5 + 0.5;

  // Made by tools/veins.cjs: the photo, the distance to a vessel's wall, and to its centre line.
  // Distances are cut anew for every screen pixel, so vessels stay sharp at any size
  vec3 map = texture2D(tMap, g * 0.5 + 0.5).rgb;
  float w = fwidth(map.g) * 0.75 + 0.004;
  float vessel = smoothstep(0.5 - w, 0.5 + w, map.g);
  float halo = smoothstep(0.12, 0.5, map.g);
  float wc = fwidth(map.b) * 0.75 + 0.004;
  float core = smoothstep(0.945 - wc, 0.945 + wc, map.b);

  // Vessels light up from the tip on
  float picked = smoothstep(0.0, 0.25, uPick * 1.25 - line);
  float px = fwidth(p.x) + 1e-5;

  float read = smoothstep(uRead + 0.003, uRead - 0.003, line);
  float grain = hash(floor(vP * 90.0) + floor(uTime * 12.0) * 7.0) - 0.5;
  float lum = clamp((map.r - 0.08) * 1.28, 0.0, 1.0);
  lum = pow(lum, 1.25);
  float body = smoothstep(0.02, 0.14, map.r);
  lum = max(0.0, lum + grain * 0.035 * body);
  vec3 back = vec3(0.022, 0.028, 0.075);
  vec3 img = back * (1.0 - body) + vec3(0.88, 0.94, 1.0) * lum;
  // Once the vessels are found the skin steps back
  vec3 dim = back + vec3(0.25, 0.29, 0.46) * lum;
  img = mix(img, dim, picked);
  vec3 tube = mix(BLUE * 1.05, vec3(0.66, 0.74, 1.0), core * 0.55);
  tube = mix(tube, mix(vec3(0.70, 0.78, 1.0), vec3(1.0), core), uMatch * 0.85);
  img += BLUE * halo * picked * (0.16 + 0.22 * uMatch) * body;
  img = mix(img, tube, vessel * picked);
  vec3 col = mix(back, img, read);
  float sweep = step(0.001, uRead) * step(uRead, 0.999);
  float gap = uRead - line; // the light trails behind the line
  col += BLUE * sweep * exp(-abs(gap) * (gap > 0.0 ? 9.0 : 60.0)) * 0.45;
  col = mix(col, vec3(0.93, 0.95, 1.0), sweep * (1.0 - smoothstep(0.0, px * 2.0, abs(gap) * h.x * 2.0 - 0.008)));
  col = mix(col, mix(vec3(0.27, 0.30, 0.50), vec3(0.55, 0.62, 1.0), uMatch), frame);
  gl_FragColor = vec4(col, pane * uAlpha);
}`

const printFrag = /* glsl */ `
${pars}
void main() {
  float s = uHalf.y / 2.1;
  vec2 p = vP / s;
  vec2 h = uHalf / s;
  float edge = box(p, h, 0.14);
  float aa = fwidth(edge) + 1e-4;
  float pane = 1.0 - smoothstep(-aa, aa, edge);
  float frame = 1.0 - smoothstep(0.0, aa * 1.5, abs(edge + 0.015) - 0.006);
  vec2 q = p / vec2(1.42, 1.864); // -1..1 across the print
  float line = 0.5 - p.y / h.y * 0.5;
  float read = smoothstep(uRead + 0.003, uRead - 0.003, line);

  // Ridge height, cut at the middle: the cut is redone for every screen pixel, so it stays sharp.
  // Where the finger pressed harder the ridges are wider; at the rim they break up.
  vec3 map = texture2D(tMap, q * 0.5 + 0.5).rgb;
  float r = length(q) + 0.05 * (noise(q * 2.6 + 7.0) - 0.5);
  float press = 0.62 * noise(q * 2.4 + 3.0) + 0.38 * noise(q * 9.0) - 0.5;
  float rim = smoothstep(0.80, 1.0, r);
  float cut = 0.5 - 0.16 * press + rim * (0.22 + 0.5 * noise(q * 26.0));
  float w = fwidth(map.r) * 0.75 + 0.01;
  float ridge = smoothstep(cut - w, cut + w, map.r) * (1.0 - smoothstep(0.97, 1.0, r));
  ridge *= 1.0 - 0.75 * smoothstep(0.3, 0.7, map.g);
  float body = 1.0 - smoothstep(0.55, 1.05, r);

  float px = fwidth(p.x) + 1e-5;

  vec3 back = vec3(0.022, 0.028, 0.075) + vec3(0.05, 0.065, 0.19) * body * read;
  vec3 ink = mix(PALE * (0.86 + 0.28 * press), BLUE * (0.80 + 0.3 * press), uPick * 0.9);
  ink = mix(ink, vec3(0.62, 0.70, 1.0), uMatch);
  vec3 col = mix(back, ink, ridge * read);
  float sweep = step(0.001, uRead) * step(uRead, 0.999);
  float gap = uRead - line; // the light trails behind the line
  col += BLUE * sweep * exp(-abs(gap) * (gap > 0.0 ? 9.0 : 60.0)) * 0.45;
  col = mix(col, vec3(0.93, 0.95, 1.0), sweep * (1.0 - smoothstep(0.0, px * 2.0, abs(gap) * h.y * 2.0 - 0.008)));
  col = mix(col, mix(vec3(0.27, 0.30, 0.50), vec3(0.55, 0.62, 1.0), uMatch), frame);
  gl_FragColor = vec4(col, pane * 0.95 * uAlpha);
}`

export function createReadout(map, print, size, look = print ? printFrag : veinFrag) {
  // 1.5 times the size the pictures were laid out for
  const half = print ? new THREE.Vector2(2.4, 3.15) : new THREE.Vector2(4.5, 1.922)
  half.multiplyScalar(size)
  if (map) {
    map.generateMipmaps = true
    map.minFilter = THREE.LinearMipmapLinearFilter
    map.magFilter = THREE.LinearFilter
    map.anisotropy = 4
    map.needsUpdate = true
  }
  const u = {
    uHalf: { value: half },
    tMap: { value: map },
    uAlpha: { value: 0 },
    uRead: { value: 0 },
    uPick: { value: 0 },
    uMatch: { value: 0 },
    uTime: { value: 0 },
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: look,
      uniforms: u,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
  )
  mesh.frustumCulled = false
  return { mesh, u }
}
