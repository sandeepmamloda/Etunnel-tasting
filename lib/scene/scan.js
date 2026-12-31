import { pars } from './readout'

// The scan picture of the pages in the hall. First the finger as infrared light sees it: lit from inside, its vessels dark.
// Then the pattern is picked out: the flesh turns to clear glass and the vessels stand in it as shining tubes.
// Both pictures are made by tools/scan_picture.py from the hand that is seen beside them. Same moments as in readout.js.
export const scanFrag = /* glsl */ `
${pars}
uniform sampler2D tVeins; // vessels, light on them, their glow
void main() {
  float s = uHalf.y / 1.6;
  vec2 p = vP / s;
  vec2 h = uHalf / s;
  float edge = box(p, h, 0.16);
  float aa = fwidth(edge) + 1e-4;
  float pane = 1.0 - smoothstep(-aa, aa, edge);
  float frame = 1.0 - smoothstep(0.0, aa * 1.5, abs(edge + 0.012) - 0.004);
  vec2 g = p / h;
  float line = g.x * 0.5 + 0.5;
  float px = fwidth(p.x) + 1e-5;

  vec2 at = g * 0.5 + 0.5;
  vec3 photo = texture2D(tMap, at, -0.6).rgb; // flesh with vessels, glass, how solid
  vec3 vessel = texture2D(tVeins, at, -0.6).rgb;
  float on = 1.0 - 0.75 * smoothstep(0.78, 1.0, line); // darker towards the hand

  vec3 back = mix(vec3(0.008, 0.011, 0.028), vec3(0.020, 0.028, 0.070), 0.5 + 0.5 * g.y);
  float l = photo.r + (hash(floor(vP * 110.0) + floor(uTime * 12.0) * 7.0) - 0.5) * 0.02 * photo.b;
  vec3 seen = mix(vec3(0.012, 0.018, 0.050), vec3(0.34, 0.42, 0.60), smoothstep(0.0, 0.5, l));
  seen = mix(seen, vec3(0.93, 0.96, 1.0), smoothstep(0.35, 1.0, l));
  seen = mix(back, seen * on, photo.b);

  // From the tip on
  float front = uPick * 1.25;
  float picked = smoothstep(0.0, 0.25, front - line);
  vec3 found = back + vec3(0.10, 0.20, 0.62) * photo.g * 1.15 + vec3(0.62, 0.78, 1.0) * photo.g * photo.g * 0.55;
  found += vec3(0.012, 0.024, 0.085) * photo.b;
  found += vec3(0.08, 0.22, 1.0) * vessel.b * (0.34 + 0.30 * uMatch);
  float lit = vessel.g / max(vessel.r, 0.05);
  vec3 tube = mix(vec3(0.10, 0.26, 0.95), vec3(0.62, 0.82, 1.0), smoothstep(0.15, 0.75, lit));
  tube = mix(tube, vec3(1.0), smoothstep(0.75, 1.25, lit));
  tube = mix(tube, tube * 0.55 + vec3(0.36, 0.45, 0.55), uMatch * 0.6);
  found = mix(found, tube, vessel.r);
  // When it matches, a last light runs along the vessels
  float run = exp(-pow((line - fract(uTime * 0.35) * 1.5 + 0.2) * 9.0, 2.0)) * uMatch;
  found += (vec3(0.5, 0.7, 1.0) * vessel.r + vec3(0.08, 0.2, 0.8) * vessel.b) * run * 0.5;
  found = mix(back, found, on);
  vec3 img = mix(seen, found, picked);
  float wave = exp(-pow((line - front + 0.10) * 13.0, 2.0)) * step(0.001, uPick) * (1.0 - step(0.999, uPick));
  img += vec3(0.35, 0.55, 1.0) * wave * photo.b * (0.16 + vessel.r * 0.8);

  float read = smoothstep(uRead + 0.003, uRead - 0.003, line);
  vec3 col = mix(back, img, read);
  float sweep = smoothstep(0.0, 0.04, uRead) * (1.0 - smoothstep(0.96, 1.0, uRead));
  float gap = uRead - line; // the light trails behind the line
  col += vec3(0.16, 0.30, 1.0) * sweep * exp(-abs(gap) * (gap > 0.0 ? 14.0 : 45.0)) * 0.4;
  col = mix(col, vec3(0.90, 0.95, 1.0), sweep * (1.0 - smoothstep(0.0, px * 2.0, abs(gap) * h.x * 2.0 - 0.006)));
  col = mix(col, mix(vec3(0.20, 0.30, 0.62), vec3(0.55, 0.70, 1.0), uMatch), frame * 0.9);
  // Glass that is still clear where nothing has been read: never an empty black box
  float body = mix(0.30, 0.96, smoothstep(uRead + 0.22, uRead, line));
  gl_FragColor = vec4(col, pane * uAlpha * max(body, frame * 0.8));
}`
