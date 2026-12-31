import * as THREE from 'three'

// What the opening of the homepage is made of: ice, water and cold mist. The light on the ice, the snow and the mountains is
// rendered in Blender (tools/ice/) and lies in the pictures of public/ice/; here only what moves with the eye is added.
// ice.webp: red cracks and bubbles, green cloudiness, blue frost. water.webp: slope of the waves, and height.

export const HAZE = new THREE.Color('#aebfd2')
export const DROPS = 8 // rings on the water at the same time
const DENSITY = 0.026
const MIST = /* glsl */ `
  uniform vec3 uHaze;
  uniform float uTime;
  uniform sampler2D uMist;
  uniform float uBlow; // the way the wind has gone, in metres
  uniform float uGust; // its strength now, 0 to 1
  // Loose snow that the wind lifts off the ground: soft veils, one behind the other, that turn as they go
  float drift(vec2 p) {
    vec2 q = vec2(dot(p, vec2(0.94, 0.34)), dot(p, vec2(-0.34, 0.94)));
    vec2 turn = texture2D(uMist, q * 0.021 + vec2(-uBlow * 0.004, uTime * 0.004)).rr - 0.5;
    float a = texture2D(uMist, vec2(q.x * 0.034 - uBlow * 0.026, q.y * 0.075) + turn * 0.16).r;
    float b = texture2D(uMist, vec2(q.x * 0.085 - uBlow * 0.071, q.y * 0.21 + 0.4) + turn * 0.30).r;
    return smoothstep(0.16, 0.80, a * (0.45 + 0.85 * b)) * (0.45 + 0.55 * uGust);
  }
  // The air between the eye and a point: haze with the distance, and cold mist that lies on the water
  vec3 air(vec3 c, vec3 at) {
    float far = distance(cameraPosition, at);
    float low = exp(-max(at.y, 0.0) * 3.2) * smoothstep(3.0, 14.0, far);
    float wisp = texture2D(uMist, at.xz * 0.07 + vec2(uTime * 0.008, at.y * 0.2 - uTime * 0.011)).r;
    c = mix(c, uHaze * 1.12, low * (0.08 + 0.60 * wisp * wisp));
    return mix(uHaze, c, exp(-${DENSITY * DENSITY} * far * far));
  }`

export function createIce({ textures, time, blow, gust }) {
  /** Ice or snow with its light in the picture `map`. `shine`: how much it mirrors, `snow`: how much of it the wind drives over it, `dim`: how far its light is brought down to that of the grey sky, `grain`: repeats of the fine detail over the picture */
  const baked = (map, { shine = 1, grain = 9, snow = 0, dim = 0 } = {}) => new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uIce: { value: textures.ice }, uIceN: { value: textures.ice_n }, uMist: { value: textures.mist }, uSnow: { value: textures.snow }, uTime: time, uBlow: blow, uGust: gust, uHaze: { value: HAZE }, uKind: { value: new THREE.Vector4(shine, grain, snow, dim) } },
    vertexShader: /* glsl */ `
      varying vec3 vAt, vUp;
      varying vec2 vUv;
      void main() {
        vec4 at = vec4(position, 1.0);
        vec3 up = normal;
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
          up = mat3(instanceMatrix) * up;
        #endif
        at = modelMatrix * at;
        vAt = at.xyz;
        vUp = mat3(modelMatrix) * up;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map, uIce, uIceN, uSnow;
      uniform vec4 uKind;
      varying vec3 vAt, vUp;
      varying vec2 vUv;
      ${MIST}
      void main() {
        vec3 look = normalize(cameraPosition - vAt);
        vec3 fine = texture2D(uIce, vUv * uKind.y).rgb;
        vec2 chip = texture2D(uIceN, vUv * uKind.y * 0.6).xy - 0.5;
        vec3 up = normalize(normalize(vUp) + vec3(chip.x, chip.y, chip.x - chip.y) * 0.7);
        vec3 col = texture2D(map, vUv).rgb;
        float light = dot(col, vec3(0.3, 0.5, 0.2));
        float seam = smoothstep(0.62, 0.95, light) * smoothstep(0.5, 0.0, abs(up.y)); // light that stands in the cracks
        col = mix(col, mix(vec3(light), col, 0.62) * vec3(0.66, 0.70, 0.77) * smoothstep(-0.10, 0.75, light) * 1.05, uKind.w);
        col += vec3(0.55, 0.74, 0.92) * seam * uKind.w * (0.35 + 0.45 * smoothstep(0.2, 1.0, sin(vAt.z * 0.8 + vAt.y * 0.7 + uTime * 0.7)));
        float white = smoothstep(0.45, 0.85, col.r); // frost and snow do not mirror
        col *= 0.86 + 0.28 * fine.b;
        vec3 way = reflect(-look, up);
        vec3 sky = mix(vec3(0.07, 0.13, 0.21), mix(vec3(0.46, 0.56, 0.68), vec3(0.26, 0.34, 0.46), smoothstep(0.05, 0.8, way.y)), smoothstep(-0.12, 0.06, way.y));
        sky += vec3(0.9, 0.95, 1.0) * pow(max(-way.z, 0.0), 10.0) * 0.6;
        float edge = pow(1.0 - max(dot(up, look), 0.0), 4.0);
        col = mix(col, sky, (0.07 + 0.55 * edge) * uKind.x * (1.0 - 0.85 * white));
        if (uKind.z > 0.5) {
          // The picture lies flat over the land: walls get their ice from the side
          float wall = smoothstep(0.80, 0.45, normalize(vUp).y);
          vec2 q = abs(vUp.x) > abs(vUp.z) ? vAt.zy : vAt.xy;
          vec3 rock = texture2D(uIce, q * vec2(0.42, 0.30)).rgb, near = texture2D(uIce, q * vec2(1.7, 1.1) + 0.3).rgb;
          vec3 bare = mix(vec3(0.08, 0.14, 0.22), vec3(0.34, 0.45, 0.57), clamp(rock.g * 0.75 + near.g * 0.45 - 0.12, 0.0, 1.0)) + vec3(0.12, 0.15, 0.18) * rock.r + vec3(0.10) * near.b;
          // Close to the eye: the grain of real snow (scan snow_02), lit from the end of the tunnel
          vec3 g1 = texture2D(uSnow, vAt.xz * 0.47).rgb - 0.5, g2 = texture2D(uSnow, mat2(0.8, 0.6, -0.6, 0.8) * vAt.xz * 0.13).rgb - 0.5;
          vec3 g = g1 * smoothstep(26.0, 5.0, distance(cameraPosition, vAt)) + g2 * 1.2;
          float lit = dot(col, vec3(0.33));
          col = mix(col, vec3(0.40, 0.48, 0.58), 0.22 * smoothstep(0.30, 0.05, lit)); // snow light fills the dark hollows
          col *= clamp(1.0 + dot(g.xy, vec2(0.7, 1.1)) * 1.5 + g.z * 0.9, 0.45, 1.6);
          col = mix(col, bare * (0.35 + 1.3 * dot(col, vec3(0.33))), wall * 0.85);
        }
        if (uKind.z > 0.0) col = mix(col, vec3(0.60, 0.69, 0.80), drift(vAt.xz) * uKind.z * smoothstep(0.35, 0.85, normalize(vUp).y) * smoothstep(1.5, 9.0, distance(cameraPosition, vAt)));
        gl_FragColor = vec4(air(col, vAt), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

  /** The mountains and the sky: a picture of 200 by 50 degrees, from 5 degrees under the horizon */
  const land = (map) => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { map: { value: map }, uHaze: { value: HAZE }, uMist: { value: textures.mist }, uBlow: blow, uTime: time },
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      uniform sampler2D map, uMist;
      uniform vec3 uHaze;
      uniform float uBlow, uTime;
      varying vec3 vWay;
      void main() {
        vec3 w = normalize(vWay);
        float high = degrees(asin(w.y));
        vec2 uv = vec2(0.5 + degrees(atan(w.x, -w.z)) / 200.0, (high + 5.0) / 50.0);
        vec3 c = textureLod(map, clamp(uv, 0.001, 0.999), 0.0).rgb;
        float side = uv.x * 5.0;
        float turn = texture2D(uMist, vec2(side * 0.5 - uBlow * 0.0012, high * 0.03)).r;
        float veil = texture2D(uMist, vec2(side - uBlow * 0.0042 + turn * 0.12, high * 0.055 + turn * 0.10 - uTime * 0.0016)).r;
        c = mix(c, uHaze * 1.10, smoothstep(0.30, 0.95, veil) * smoothstep(15.0, 2.0, high) * 0.75);
        c = mix(c, uHaze, smoothstep(3.5, -0.5, high) * 0.8);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

  const water = {
    name: 'Water',
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      uHaze: { value: HAZE }, uTime: { value: 0 }, uBlow: { value: 0 }, uGust: { value: 0 }, uMist: { value: null }, uIce: { value: null }, uIceN: { value: null }, uWater: { value: null },
      drops: { value: Array.from({ length: DROPS }, () => new THREE.Vector3(0, 0, -99)) },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vAt;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vAt = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse, uIce, uIceN, uWater;
      uniform vec3 drops[${DROPS}];
      varying vec4 vUv;
      varying vec3 vAt;
      ${MIST}
      void main() {
        vec3 look = cameraPosition - vAt;
        float far = length(look);
        look /= far;
        vec2 p = vAt.xz;
        // Three sizes of waves, each on its own way
        vec3 a = texture2D(uWater, p * 0.11 + uTime * vec2(0.006, 0.010)).xyz;
        vec3 b = texture2D(uWater, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.31 + uTime * vec2(-0.013, 0.017)).xyz;
        vec3 c = texture2D(uWater, mat2(0.5, -0.86, 0.86, 0.5) * p * 0.93 + uTime * vec2(0.034, 0.022)).xyz;
        float near = 1.0 / (1.0 + far * 0.05);
        vec2 slope = ((a.xy - 0.5) * 0.070 + (b.xy - 0.5) * 0.085 + (c.xy - 0.5) * 0.075 * near);
        float high = a.z * 0.5 + b.z * 0.32 + c.z * 0.18;
        for (int i = 0; i < ${DROPS}; i++) {
          vec2 d = p - drops[i].xy;
          float r = length(d), age = uTime - drops[i].z;
          if (age < 0.0 || age > 4.0) continue;
          float front = r - age * 0.75;
          slope += d / max(r, 0.02) * cos(front * 26.0) * exp(-front * front * 26.0) * exp(-age * 1.3) * 0.13;
        }

        // Here and there the water has a skin of thin ice
        vec3 sheet = texture2D(uIce, p * 0.21 + 0.13).rgb;
        float land = texture2D(uIce, p * 0.043 + vec2(0.31, 0.62)).g + 0.16 * (sheet.g - 0.5) + 0.05 * (sheet.b - 0.5);
        land -= 0.16 * exp(-dot((p - vec2(0.0, 2.4)) * vec2(0.26, 0.5), (p - vec2(0.0, 2.4)) * vec2(0.26, 0.5))); // open water before the name
        float ice = smoothstep(0.64, 0.66, land);
        float shore = smoothstep(0.60, 0.64, land) * (1.0 - smoothstep(0.645, 0.69, land));
        slope = mix(slope, (texture2D(uIceN, p * 0.33).xy - 0.5) * 0.07, ice);

        vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec2 uv = vUv.xy / vUv.w + slope * vec2(0.30, 0.85);
        vec3 mirror = 0.5 * (texture2D(tDiffuse, clamp(uv + vec2(0.0, 0.003), 0.002, 0.998)).rgb + texture2D(tDiffuse, clamp(uv - vec2(0.0, 0.003), 0.002, 0.998)).rgb);
        float facing = max(dot(up, look), 0.0);
        float shine = clamp(0.07 + 1.05 * pow(1.0 - facing, 3.6), 0.0, 1.0);

        // Into the water: dark below, light in the crests, and a net of light on what lies under the surface
        vec2 under = p - look.xz / (look.y + 0.25) * 0.35 + slope * 2.2;
        float net = texture2D(uIce, under * 0.23 + uTime * 0.004).r;
        vec3 body = mix(vec3(0.012, 0.060, 0.125), vec3(0.050, 0.200, 0.340), smoothstep(0.12, 0.62, high));
        body += vec3(0.14, 0.32, 0.45) * net * 0.30;
        vec3 col = mix(body, mirror, shine);

        vec3 frozen = mix(vec3(0.15, 0.24, 0.35), vec3(0.46, 0.55, 0.66), clamp(sheet.g * 0.7 + sheet.b * 0.35, 0.0, 1.0)) + vec3(0.22) * sheet.r;
        col = mix(col, mix(frozen, mirror, shine * 0.55), ice * 0.86);
        col += vec3(0.30, 0.38, 0.46) * shore * 0.55;
        vec2 lamp = (p - vec2(0.0, 0.1)) * vec2(0.34, 0.85);
        col += vec3(0.16, 0.34, 0.62) * exp(-dot(lamp, lamp)) * (0.35 + 0.65 * high);

        vec3 bounce = reflect(-look, normalize(vec3(-slope.x * 1.6, 1.0, -slope.y * 1.6)));
        col += vec3(1.0) * pow(max(dot(bounce, normalize(vec3(-0.12, 0.30, -1.0))), 0.0), 420.0) * 0.35 * (1.0 - ice * 0.7);

        col = mix(col, vec3(0.58, 0.67, 0.78), drift(p) * (0.42 + 0.2 * ice) * smoothstep(2.5, 11.0, far));
        gl_FragColor = vec4(air(col, vAt), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }

  /** Cold smoke: soft pictures that always face the eye. Each: place, width, height, strength, how fast it rises.
   *  `blown`: the wind takes it along */
  const smoke = (list, blown = 0) => {
    const g = new THREE.InstancedBufferGeometry()
    const plane = new THREE.PlaneGeometry(1, 1)
    g.index = plane.index
    g.setAttribute('position', plane.attributes.position)
    g.setAttribute('uv', plane.attributes.uv)
    g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(([x, y, z]) => [x, y, z])), 3))
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(3, 7))), 4))
    g.instanceCount = list.length
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: time, uBlow: blow, uGust: gust, uBlown: { value: blown }, uMist: { value: textures.mist }, uHaze: { value: HAZE } },
      vertexShader: /* glsl */ `
        attribute vec3 place;
        attribute vec4 kind;
        varying vec2 vUv, vWay;
        varying float vThick;
        uniform float uTime, uBlow, uGust, uBlown;
        void main() {
          vec4 v = viewMatrix * vec4(place, 1.0);
          float far = -v.z;
          v.xy += position.xy * kind.xy;
          vUv = uv;
          float seed = fract(sin(dot(place.xz, vec2(12.9, 78.2))) * 437.5);
          vWay = vec2(seed * 7.0 + uv.x * kind.x * 0.28 + uTime * 0.012 * (seed > 0.5 ? 1.0 : -1.0), seed * 3.0 + uv.y * kind.y * 0.28 - uTime * kind.w);
          vWay.x = mix(vWay.x, seed * 7.0 + uv.x * kind.x * 0.055 - uBlow * 0.030 - uv.y * 0.05, uBlown);
          vThick = kind.z * mix(1.0, 0.35 + 0.65 * uGust, uBlown) * smoothstep(0.7, 2.4, far) * exp(-far * far * 0.0009);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMist;
        uniform vec3 uHaze;
        uniform float uTime;
        varying vec2 vUv, vWay;
        varying float vThick;
        void main() {
          vec2 c = vUv * 2.0 - 1.0;
          float a = texture2D(uMist, vWay).r;
          float b = texture2D(uMist, vWay * 1.9 + vec2(a * 0.12, 0.4)).r;
          float edge = smoothstep(1.0, 0.15, length(c * vec2(1.0, c.y > 0.0 ? 1.0 : 1.05)));
          float s = smoothstep(0.16, 0.85, a * b * 1.7) * edge * vThick;
          gl_FragColor = vec4(mix(uHaze, vec3(1.0), 0.6), s);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }))
    m.frustumCulled = false
    m.renderOrder = 5
    m.layers.set(1) // not in the mirror
    return m
  }

  /** The storm: flakes that the wind drives past, each drawn out along its way */
  const storm = (count) => {
    const g = new THREE.InstancedBufferGeometry()
    const plane = new THREE.PlaneGeometry(1, 1)
    g.index = plane.index
    g.setAttribute('position', plane.attributes.position)
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, () => Math.random())), 4))
    g.instanceCount = count
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: time, uBlow: blow, uGust: gust },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float uTime, uBlow, uGust;
        varying vec2 vUv;
        varying float vLight;
        void main() {
          vec3 box = vec3(15.0, 5.6, 17.0);
          float pace = 0.75 + 0.6 * seed.w;
          vec3 way = vec3(0.94, -0.10 - 0.10 * seed.w, 0.34);
          vec3 p = seed.xyz * box + way * uBlow * pace;
          p += vec3(0.25, 0.30, 0.25) * sin(uTime * (0.7 + seed.yzx * 1.5) + seed.zxy * 40.0);
          vec3 low = vec3(cameraPosition.x - 7.5, cameraPosition.y - 2.6, cameraPosition.z - 16.0);
          p = low + mod(p - low, box);
          vec4 a = viewMatrix * vec4(p, 1.0);
          vec3 along = mat3(viewMatrix) * way;
          float far = -a.z;
          float size = 0.0035 + 0.0085 * seed.w * seed.w * seed.w;
          vec2 dir = normalize(along.xy + 0.0001);
          a.xyz += along * position.x * (size * 2.0 + (0.004 + 0.022 * uGust) * pace);
          a.xy += vec2(-dir.y, dir.x) * position.y * size * 2.0;
          vUv = position.xy * 2.0;
          vLight = smoothstep(0.5, 1.6, far) * smoothstep(17.0, 8.0, far) * smoothstep(0.0, 0.12, p.y) * step(seed.y, 0.35 + 0.65 * uGust) * (0.35 + 0.5 * seed.x);
          gl_Position = projectionMatrix * a;
        }`,
      fragmentShader: 'varying vec2 vUv; varying float vLight; void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, (1.0 - vUv.x * vUv.x) * (1.0 - vUv.y * vUv.y) * vLight); }',
    }))
    m.frustumCulled = false
    m.renderOrder = 6
    m.layers.set(1)
    return m
  }

  /** Ice crystals in the air */
  const glitter = (count) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, () => [(Math.random() - 0.5) * 9, Math.random() * 4, 6 - Math.random() * 30]).flat()), 3))
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: time, uSize: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uTime, uSize;
        varying float vLight;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * (0.05 + 0.05 * fract(position.x * 7.0)), 4.0);
          p.x += 0.25 * sin(uTime * 0.3 + position.z * 3.0);
          vec4 v = viewMatrix * vec4(p, 1.0);
          vLight = pow(0.5 + 0.5 * sin(uTime * 1.7 + position.x * 40.0), 3.0) * smoothstep(0.4, 1.5, -v.z) * smoothstep(16.0, 5.0, -v.z);
          gl_PointSize = uSize * 0.011 / -v.z;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying float vLight; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.5, 0.05, d) * vLight * 0.9); }',
    }))
    m.frustumCulled = false
    m.renderOrder = 6
    m.layers.set(1)
    return m
  }

  return { baked, land, water, smoke, storm, glitter }
}
