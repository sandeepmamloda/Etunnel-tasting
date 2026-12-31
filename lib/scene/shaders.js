// GLSL for the scan prototype

export const fullscreenVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// Final grade: lens split, vignette, tone map, grain
export const gradeFrag = /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uSplit; // 0..1, follows scroll speed
uniform float uLight; // 1 = bright studio, 0 = infrared dark
varying vec2 vUv;

vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  vec2 off = c * r2 * (0.002 + 0.06 * uSplit);
  vec2 uv = vUv - c * r2 * 0.10 * uSplit;
  vec3 col = vec3(
    texture2D(tDiffuse, uv - off).r,
    texture2D(tDiffuse, uv).g,
    texture2D(tDiffuse, uv + off).b);
  col *= 1.0 - r2 * mix(0.9, 0.28, uLight);
  col = aces(col * 1.15);
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`
