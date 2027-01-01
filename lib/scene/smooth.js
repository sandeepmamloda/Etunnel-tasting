import * as THREE from 'three'

// Smooth edges. Four samples for every pixel would cost the showroom half of its time, so one is taken, each time at
// another place inside the pixel, and the pictures before are mixed in, moved to where their points lie now. While the
// camera stands they add up to a picture that is finer than each of them: so those can be smaller than the page.

const STEPS = 32 // places inside a pixel, before they come again
const CRISP = 0.4 // how much the edges are sharpened
const halton = (i, base) => {
  let [part, sum] = [1, 0]
  for (; i > 0; i = Math.floor(i / base)) sum += (part /= base) * (i % base)
  return sum
}
const PLACES = Array.from({ length: STEPS }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5])

const vertexShader = 'in vec3 position; in vec2 uv; out vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
// How far everything has moved since the picture before, for blocks of four by four pixels. What is closest to the eye
// in a block leads, so that an edge takes its soft border along
const moving = /* glsl */ `
precision highp float;
uniform highp sampler2D uDepth;
uniform vec2 uSize;
uniform vec2 uAside;
uniform mat4 uWas; // from a place in the new picture to its place in the one before
in vec2 v;
out vec4 o;
void main() {
  vec2 here = v * uSize + uAside;
  vec2 middle = here;
  float z = 1.0;
  for (int k = 0; k < 4; k++) {
    vec2 q = clamp(floor(middle + vec2(k & 1, k >> 1) * 1.6 - 0.8), vec2(0.0), uSize - 1.0);
    float d = texelFetch(uDepth, ivec2(q), 0).r;
    if (d < z) {
      z = d;
      here = q + 0.5;
    }
  }
  vec4 b = uWas * vec4(vec3(here / uSize, z) * 2.0 - 1.0, 1.0);
  o = vec4(b.w > 0.0 ? b.xy / b.w * 0.5 + 0.5 - (here - uAside) / uSize : vec2(9.0), 0.0, 1.0);
}`
const adding = /* glsl */ `
precision highp float;
uniform sampler2D uNew; // the new picture, drawn aside by uAside of its pixels
uniform sampler2D uFlow;
uniform sampler2D uOld; // what the ones before it add up to
uniform vec2 uSize;
uniform vec2 uAside;
uniform vec2 uFull;
uniform bool uMoves;
uniform float uShare; // how much of the new picture goes in
uniform float uEven; // makes up for the pixels that no sample lies close to
uniform float uNarrow;
uniform float uRoom; // how far the old picture may be from the colours around a pixel
uniform float uSeed;
in vec2 v;
out vec4 o;
vec3 at(ivec2 p) { return texelFetch(uNew, p, 0).rgb; }
/** The old picture between its pixels, without getting softer each time */
vec3 before(vec2 at) {
  vec2 p = at * uFull;
  vec2 c = floor(p - 0.5) + 0.5;
  vec2 f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w = w1 + w2;
  vec2 a = (c - 1.0) / uFull;
  vec2 b = (c + w2 / w) / uFull;
  vec2 d = (c + 2.0) / uFull;
  vec4 s = vec4(texture(uOld, b).rgb, 1.0) * w.x * w.y;
  s += vec4(texture(uOld, vec2(b.x, a.y)).rgb, 1.0) * w.x * w0.y;
  s += vec4(texture(uOld, vec2(a.x, b.y)).rgb, 1.0) * w0.x * w.y;
  s += vec4(texture(uOld, vec2(d.x, b.y)).rgb, 1.0) * w3.x * w.y;
  s += vec4(texture(uOld, vec2(b.x, d.y)).rgb, 1.0) * w.x * w3.y;
  return clamp(s.rgb / s.a, 0.0, 1.0);
}
void main() {
  vec2 p = v * uSize + uAside; // where this point lies in the new picture
  ivec2 end = ivec2(uSize) - 1;
  ivec2 m = clamp(ivec2(floor(p)), ivec2(0), end);
  vec2 f = p - vec2(m) - 0.5;
  vec3 c = at(m);
  vec3 left = at(ivec2(max(m.x - 1, 0), m.y));
  vec3 right = at(ivec2(min(m.x + 1, end.x), m.y));
  vec3 below = at(ivec2(m.x, max(m.y - 1, 0)));
  vec3 above = at(ivec2(m.x, min(m.y + 1, end.y)));
  // Each sample counts by how close it lies. What the ones around it have less of is added: that keeps edges crisp
  vec2 lower = exp(-uNarrow * (1.0 + 2.0 * f));
  vec2 upper = exp(-uNarrow * (1.0 - 2.0 * f));
  vec3 mean = (c + left + right + below + above) / 5.0;
  vec3 color = (c + left * lower.x + right * upper.x + below * lower.y + above * upper.y) / (1.0 + lower.x + upper.x + lower.y + upper.y);
  color = clamp(color + (color - mean) * ${CRISP.toFixed(2)}, 0.0, 1.0);
  if (uShare < 1.0) {
    float share = min(1.0, uShare * uEven * exp(-uNarrow * dot(f, f)));
    vec3 old;
    if (uMoves) {
      vec2 was = v + texture(uFlow, v).rg;
      if (any(lessThan(was, vec2(0.0))) || any(greaterThan(was, vec2(1.0)))) share = 1.0;
      old = before(was);
    } else old = texelFetch(uOld, ivec2(gl_FragCoord.xy), 0).rgb;
    vec3 wide = max(sqrt(max((c * c + left * left + right * right + below * below + above * above) / 5.0 - mean * mean, 0.0)) * uRoom, vec3(0.006));
    vec3 far = (old - mean) / wide;
    float most = max(abs(far.x), max(abs(far.y), abs(far.z)));
    if (most > 1.0) old = mean + (old - mean) / most;
    color = mix(old, color, share);
  }
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSeed, vec2(0.06711056, 0.00583715))));
  o = vec4(color + (grain - 0.5) / 1023.0, 1.0);
}`
const showing = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec2 uFrom; // the first of its pixels that is shown
out vec4 o;
void main() {
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  o = vec4(texelFetch(uMap, ivec2(gl_FragCoord.xy + uFrom), 0).rgb + (grain - 0.5) / 255.0, 1.0);
}`

export function createSmooth(renderer) {
  const raw = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  raw.scissorTest = true // it may be larger than the picture in it
  // Ten bits for a colour: with eight, small shares of a picture would be lost
  const sums = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, { type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2', depthBuffer: false }))
  const pass = (fragmentShader, uniforms) => {
    const material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    mesh.frustumCulled = false
    return { u: uniforms, scene: new THREE.Scene().add(mesh) }
  }
  const flow = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false })
  const both = { uSize: { value: new THREE.Vector2() }, uAside: { value: new THREE.Vector2() } }
  const move = pass(moving, { ...both, uDepth: { value: raw.depthTexture }, uWas: { value: new THREE.Matrix4() } })
  const add = pass(adding, {
    ...both,
    uNew: { value: raw.texture },
    uFlow: { value: flow.texture },
    uOld: { value: null },
    uFull: { value: new THREE.Vector2() },
    uMoves: { value: false },
    uShare: { value: 1 },
    uEven: { value: 1 },
    uNarrow: { value: 2.29 },
    uRoom: { value: 1 },
    uSeed: { value: 0 },
  })
  const show = pass(showing, { uMap: { value: null }, uFrom: { value: new THREE.Vector2() } })
  const camera = new THREE.Camera()
  const [view, was, inverse] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]
  const size = add.u.uSize.value
  const full = add.u.uFull.value
  const aside = add.u.uAside.value
  let step = 0
  let added = 0 // how many pictures are in the sum
  let latest = 0
  let held = null

  return {
    raw,
    /** How much smaller the pictures are than the page */
    get share() {
      return size.x / full.x
    },
    /** The page's pixels, and those of each picture */
    size(w, h, inner) {
      if (full.x !== w || full.y !== h) {
        for (const t of [raw, ...sums]) t.setSize(w, h)
        flow.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
        full.set(w, h)
        added = 0
      }
      size.set(Math.max(2, Math.round(w * Math.min(1, inner))), Math.max(2, Math.round(h * Math.min(1, inner))))
      raw.viewport.set(0, 0, size.x, size.y)
      raw.scissor.set(0, 0, size.x, size.y)
      // A sample counts for the page's pixels that it lies close to
      const k = (add.u.uNarrow.value = 2.29 * Math.min(1.7, full.x / size.x) ** 2)
      let sum = 0
      for (const [x, y] of PLACES) sum += Math.exp(-k * (x * x + y * y)) / STEPS
      add.u.uEven.value = 1 / sum
    },
    /** The pictures so far count no more, or only as much as a few */
    forget(but = 0) {
      added = Math.min(added, but)
    },
    get added() {
      return added
    },
    /** Keeps the sum for later, while others are made; back() goes on with it */
    hold() {
      held = { latest, added, was: was.clone() }
    },
    back() {
      if (!held) return
      latest = held.latest
      added = held.added
      was.copy(held.was)
      held = null
    },
    /** Moves the camera's picture aside by a part of a pixel. To be called once its own numbers are set */
    aside(cam) {
      view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      const [x, y] = PLACES[(step = (step + 1) % STEPS)]
      aside.set(x, y)
      const e = cam.projectionMatrix.elements
      e[8] -= (2 * x) / size.x
      e[9] -= (2 * y) / size.y
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    },
    /** Adds the picture in `raw` to the ones before. least: how much of it goes in at least. room: how far the old ones may differ */
    add(cam, least, room) {
      const moves = !view.equals(was)
      if (moves) added = Math.min(added, 9)
      inverse.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert()
      if (moves) {
        move.u.uWas.value.multiplyMatrices(was, inverse)
        renderer.setRenderTarget(flow)
        renderer.render(move.scene, camera)
      }
      add.u.uMoves.value = moves
      add.u.uShare.value = Math.max(1 / (added + 1), least)
      add.u.uRoom.value = room
      add.u.uSeed.value = (step % 8) * 5.588238
      add.u.uOld.value = sums[latest].texture
      do latest = (latest + 1) % 3
      while (sums[latest].texture === add.u.uOld.value || latest === held?.latest)
      renderer.setRenderTarget(sums[latest])
      renderer.render(add.scene, camera)
      renderer.setRenderTarget(null)
      was.copy(view)
      added++
    },
    /** Shows the sum, or the part of it that begins at x, y, in `target` */
    show(target = null, x = 0, y = 0) {
      show.u.uMap.value = sums[latest].texture
      show.u.uFrom.value.set(x, y)
      renderer.setRenderTarget(target)
      renderer.render(show.scene, camera)
      renderer.setRenderTarget(null)
    },
  }
}
