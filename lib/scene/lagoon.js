import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { take } from './files'
import { createIce, DROPS, HAZE } from './ice'

// The opening of the homepage: the company's name, hewn from ice, stands in cold water before a row of ice arches, its tunnel. Scrolling moves the
// camera over the name and through the arches, past the real products, up to a screen that shows whom they protect. In metres.

const FOV = 35
const ARCHES = 6
const FIRST = -2.6 // the first arch, and the way to the next
const STEP = 4
const NAME = 4.9 // width of the name
const SCREEN = { z: -32, h: 5.6, w: (5.6 * 16) / 9, people: 0.66 } // people: where they are in the photo, from left to right
const GOODS = [ // number in goods.glb, place, size, turn
  [0, 1.55, -5.2, 1.15, -0.5],
  [1, -1.55, -9.2, 1.2, 0.5],
  [7, 1.55, -13.2, 1.35, -0.4],
  [3, -1.55, -17.2, 1.15, 0.5],
]
const TOP = 0.62 // of the stands
const FLOES = [ // floating ice: kind, place, size, turn
  [0, -2.35, 3.1, 0.62, 0.4], [1, 2.55, 2.7, 0.7, 2.1], [2, -3.5, 1.2, 0.9, 1.2], [0, 3.7, 0.6, 0.85, 4], [1, -1.7, 1.75, 0.3, 5], [2, 1.75, 1.95, 0.26, 0.7], [0, 0.95, 3.25, 0.17, 3],
  [1, 0.5, -4.2, 0.42, 1], [2, -1.9, -6.4, 0.6, 2], [0, 2.1, -8.6, 0.6, 3], [1, 0.4, -11.3, 0.36, 4], [2, -2, -13.6, 0.7, 5], [0, 1.9, -16.2, 0.6, 6], [1, -4.8, -4, 1.4, 2], [2, 5.2, -5, 1.5, 1], [0, -5.6, -11, 1.6, 0], [1, 5.8, -13, 1.7, 3], [2, 1.2, -20.5, 0.6, 1],
]

const skyShader = {
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { haze: { value: HAZE } },
  vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform vec3 haze;
    varying vec3 vWay;
    void main() {
      vec3 w = normalize(vWay);
      vec3 c = mix(haze, vec3(0.13, 0.43, 0.76), smoothstep(0.0, 0.7, w.y));
      c += vec3(0.42, 0.40, 0.36) * pow(max(dot(w, normalize(vec3(0.0, 0.05, -1.0))), 0.0), 14.0); // the light at the end
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

/** Soft white lamps in a blue room: what the products and the name mirror */
function lamps(renderer) {
  const room = new THREE.Scene()
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial(skyShader)))
  const lamp = (x, y, z, w, h, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  lamp(0, 9, 3, 9, 4, 7)
  lamp(-9, 3, 4, 1.6, 8, 5)
  lamp(9, 2, 3, 0.8, 7, 4)
  lamp(0, 3.4, 11, 14, 0.8, 3)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(19, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#12578f' }))
  floor.position.y = -3
  room.add(floor)
  const maker = new THREE.PMREMGenerator(renderer)
  const t = maker.fromScene(room, 0.015).texture
  maker.dispose()
  return t
}

const smooth = (x) => x * x * (3 - 2 * x)

/** Starts the scene in `host`. `tell(way)` hears how far the visitor has scrolled through `section`, `ready()` that it shows.
 *  Throws where there is no WebGL */
export async function lagoon({ host, section, signal, tell, ready, labels = [], sees, blows }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  signal.addEventListener('abort', () => {
    renderer.setAnimationLoop(null)
    renderer.domElement.remove()
    renderer.dispose()
    renderer.forceContextLoss()
  })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  const draco = new DRACOLoader().setDecoderPath('/draco/')
  const gltf = new GLTFLoader().setDRACOLoader(draco)
  const loader = new THREE.TextureLoader()
  const [goods, hewn, photo, ...pictures] = await Promise.all([
    take('goods.glb', signal).then((b) => b.arrayBuffer()).then((b) => gltf.parseAsync(b, '')),
    Promise.all(['name', 'arch', 'bits', 'shore'].map((n) => gltf.loadAsync(`/ice/${n}.glb`))),
    loader.loadAsync('/photos/family.webp'),
    ...['ice', 'ice_n', 'water', 'mist', 'snow'].map((n) => loader.loadAsync(`/ice/${n}.webp`)),
    ...['name', 'arch', 'bits', 'shore', 'land'].map((n) => loader.loadAsync(`/ice/${n}${innerWidth < 900 ? '-small' : ''}.webp`)),
  ])
  draco.dispose()
  if (signal.aborted) return

  const [ice, ice_n, water_n, mist, snow, ...light] = pictures
  for (const t of light) {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    t.flipY = false // as glTF has it
  }
  const [nameLight, archLight, bitsLight, shoreLight, land] = light
  land.flipY = true
  land.generateMipmaps = false
  land.minFilter = THREE.LinearFilter
  for (const t of [ice, ice_n, water_n, mist, snow]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = t === mist ? 1 : 4
  }
  const time = { value: 0 }
  const blow = { value: 0 }, gust = { value: 0.5 } // the wind
  const make = createIce({ textures: { ice, ice_n, mist, snow }, time, blow, gust })
  const shape = (n) => hewn.map((g) => g.scene.getObjectByName(n)).find(Boolean).geometry

  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(HAZE, 0.03)
  scene.environment = lamps(renderer)
  scene.environmentIntensity = 0.58
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120)
  camera.layers.enable(1)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), make.land(land))
  sky.frustumCulled = false
  scene.add(sky)
  const sun = new THREE.DirectionalLight('#e8f0ff', 1.3)
  sun.position.set(-8, 12, 6)
  sun.target.position.set(0, 0, -9)
  const front = new THREE.DirectionalLight('#fff', 0.4) // for the faces of the products
  front.position.set(1, 2.5, 10)
  scene.add(sun, sun.target, front)

  const water = new Reflector(new THREE.PlaneGeometry(140, 140), { shader: make.water, textureWidth: 512, textureHeight: 512, clipBias: 0.001, multisample: 0 })
  water.rotation.x = -Math.PI / 2
  water.position.z = -20
  water.getReflectionCamera(camera).layers.set(0)
  const mirror = water.onBeforeRender // every second time is enough
  let turn = 0
  water.onBeforeRender = (...a) => { if (calm || turn++ % 2 === 0) mirror.apply(water, a) }
  const wet = water.material.uniforms
  Object.assign(wet, { uTime: time, uBlow: blow, uGust: gust })
  Object.assign(wet, { uMist: { value: mist }, uIce: { value: ice }, uIceN: { value: ice_n }, uWater: { value: water_n } })
  scene.add(water)

  // Everything of ice and snow. What is far is drawn last, for much of it is hidden
  const row = (geometry, material, places) => {
    const m = new THREE.InstancedMesh(geometry, material, places.length)
    const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()]
    places.forEach(([x, y, z, k = 1, a = 0], i) => m.setMatrixAt(i, new THREE.Matrix4().compose(at.set(x, y, z), turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a), size.setScalar(k))))
    m.frustumCulled = false
    scene.add(m)
  }
  row(shape('arch'), make.baked(archLight, { grain: 7, snow: 0.25, dim: 0.85 }), Array.from({ length: ARCHES }, (_, i) => [0, 0, FIRST - i * STEP, 1, i % 2 ? Math.PI : 0]))
  const bits = make.baked(bitsLight, { grain: 5, dim: 0.1 })
  row(shape('stand'), bits, GOODS.map(([, x, z]) => [x, 0, z]))
  for (const k of [0, 1, 2]) row(shape('floe' + k), bits, FLOES.filter((f) => f[0] === k).map(([, x, z, size, a]) => [x, 0, z, size, a]))
  const name = new THREE.Mesh(shape('name'), make.baked(nameLight, { shine: 1.1, grain: 8, dim: 0.3 }))
  const shore = new THREE.Mesh(shape('shore'), make.baked(shoreLight, { shine: 0.12, grain: 38, snow: 0.8 }))
  shore.renderOrder = 1
  water.renderOrder = 2
  sky.renderOrder = 3 // only where nothing else is
  scene.add(name, shore)

  // Cold smoke, from the ice and over the water
  const spread = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0.5))
  const smoke = make.smoke([
    ...spread(3, (i, k) => [-14 + 28 * k, 1.1, -37, 16, 3.6, 0.7, 0.008]),
    ...spread(ARCHES * 2, (i) => [i % 2 ? 3.05 : -3.05, 0.42, FIRST - 3.4 + ((i - (i % 2)) / 2 - ARCHES + 2) * STEP, 2.6, 1.5, 0.75, 0.02]),
    ...GOODS.map(([, x, z]) => [x, 0.5, z + 0.7, 2.4, 1.2, 0.9, 0.024]),
  ].sort((a, b) => a[2] - b[2]))
  scene.add(smoke)
  // What the wind takes from the banks and the arches
  const blown = make.smoke([
    ...spread(12, (i) => { const side = i % 2 ? 1 : -1, z = -1 - Math.floor(i / 2) * 4.6; return [side * (7.4 + (i % 3) * 1.3), 1.0 + (i % 3) * 0.4, z, 11, 2.7, 0.75, 0] }),
    ...spread(ARCHES, (i) => [i % 2 ? 1.4 : -1.4, 4.25, FIRST - i * STEP, 5.6, 1.1, 0.7, 0]),
  ].sort((a, b) => a[2] - b[2]), 1)
  scene.add(blown, make.storm(innerWidth < 900 ? 160 : 380))
  const breath = make.smoke([
    ...spread(6, (i, k) => [-2.3 + 4.6 * k, 1.0, -0.12, 1.7, 1.25, 0.85, 0.05]),
    ...spread(5, (i, k) => [-2.4 + 4.8 * k, 0.1, 0.36, 2.1, 0.66, 0.8, 0.022]),
  ])
  breath.renderOrder = 7
  scene.add(breath)
  const air = make.glitter(260)
  scene.add(air)

  // The products, each above a stand
  goods.scene.updateMatrixWorld(true)
  const shown = GOODS.map(([n, x, z, size, turn]) => {
    const body = new THREE.Group()
    goods.scene.traverse((o) => {
      if (!o.isMesh) return
      let named = o
      while (named && !(named.userData.name ?? named.name).includes('|')) named = named.parent
      if (!named || (named.userData.name ?? named.name).split('|')[0] !== `goods ${n}`) return
      const m = o.material
      m.side = THREE.DoubleSide
      m.anisotropy = 0 // needs a uv set, which these parts lack
      const part = new THREE.Mesh(o.geometry, m)
      part.applyMatrix4(o.matrixWorld)
      body.add(part)
    })
    const box = new THREE.Box3().setFromObject(body)
    const middle = box.getCenter(new THREE.Vector3())
    const long = box.getSize(new THREE.Vector3())
    const scale = size / Math.max(long.x, long.y, long.z)
    for (const part of body.children) part.position.sub(middle)
    body.scale.setScalar(scale)
    body.position.set(x, TOP + 0.16 + (long.y * scale) / 2, z)
    body.userData = { turn, y: body.position.y, wide: Math.max(long.x, long.z) * scale, high: long.y * scale }
    scene.add(body)
    return body
  })

  photo.colorSpace = THREE.SRGBColorSpace
  photo.anisotropy = 8
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: photo, toneMapped: false, transparent: true }))
  screen.position.set(0, SCREEN.h / 2 + 0.04, SCREEN.z)
  scene.add(screen)

  // ---------------------------------------------------------------- the way of the camera
  let path, look
  let quality = 1 // of the picture: less where the device cannot keep up, up to 4K where it can
  let most = Math.max(1, 2 / Math.min(devicePixelRatio, 2))
  const size = () => {
    const [cw, ch] = [host.clientWidth, host.clientHeight]
    if (!cw || !ch) return
    const wide = cw / ch
    renderer.setPixelRatio(Math.min(Math.min(devicePixelRatio, 2) * quality, Math.sqrt(8.3e6 / (cw * ch))))
    renderer.setSize(cw, ch, false)
    const d = renderer.getPixelRatio()
    water.getRenderTarget().setSize(Math.round(cw * d * 0.45), Math.round(ch * d * 0.45))
    camera.aspect = wide
    camera.updateProjectionMatrix()
    const t = Math.tan((FOV / 2) * (Math.PI / 180))
    const fits = Math.min(1, (2 * 6.6 * t * wide * 0.8) / NAME) // the name in a narrow window
    air.material.uniforms.uSize.value = (ch * d) / 2 / Math.tan((FOV / 2) * (Math.PI / 180))
    if (name.scale.x !== fits) {
      name.scale.setScalar(fits)
      breath.scale.setScalar(fits)
    }
    const near = 0.95 * Math.min(SCREEN.h / 2 / t, SCREEN.w / 2 / (t * wide)) // from here the photo fills the window
    const free = SCREEN.w / 2 - near * t * wide
    const x = Math.min(free, Math.max(-free, (SCREEN.people - 0.5) * SCREEN.w)) * (wide < 1 ? 1 : 0)
    const swing = wide < 1 ? 0.25 : 0.55
    const turnTo = wide < 1 ? 1.5 : 0.55
    const y = screen.position.y
    const V = (...a) => new THREE.Vector3(...a)
    path = new THREE.CatmullRomCurve3([V(0, 1.15, 6.6), V(0, 1.75, 2.2), V(-swing, 1.75, -1.6), V(swing, 1.6, -5.8), V(-swing, 1.6, -9.8), V(swing, 1.65, -13.8), V(x * 0.4, 1.9, -18.5), V(x, y, SCREEN.z + near)], false, 'centripetal')
    look = new THREE.CatmullRomCurve3([V(0, wide < 1 ? 0.7 : 0.5, 0), V(wide < 1 ? 1.3 : 0, 1.2, -4), V(turnTo, 1.25, -7), V(-turnTo, 1.25, -11), V(turnTo, 1.3, -15), V(-turnTo, 1.3, -19), V(x * 0.4, 2, -26), V(x, y, SCREEN.z)], false, 'centripetal')
  }
  size()
  const sized = new ResizeObserver(() => { size(); if (calm) draw(performance.now()) })
  sized.observe(host)

  // ---------------------------------------------------------------- the cursor: a small turn of the view, and rings on the water
  const aim = new THREE.Vector2(), now = new THREE.Vector2()
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0)), at = new THREE.Vector3(), last = new THREE.Vector3(99, 0, 0)
  let drop = 0
  const ring = (px, py, least) => {
    ray.setFromCamera(new THREE.Vector2(px, py), camera)
    if (!ray.ray.intersectPlane(floor, at) || at.distanceTo(camera.position) > 16 || at.distanceTo(last) < least) return
    last.copy(at)
    wet.drops.value[drop++ % DROPS].set(at.x, at.z, time.value)
  }
  if (!calm)
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return
      aim.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
      if (host.getBoundingClientRect().bottom > e.clientY) ring(aim.x, aim.y, 0.45)
    }, { passive: true, signal })

  const begin = performance.now()
  let slow = 0, fast = 0, before = 0
  const eye = new THREE.Vector3(), spot = new THREE.Vector3()
  let was = -1
  function draw(t) {
    // Sixty pictures a second where it can be, fewer pixels where it cannot
    const took = t - before
    before = t
    if (!calm && t - begin > 2500 && took < 200) {
      slow = Math.max(0, slow + (took > 25 ? 1 : -0.5))
      fast = took < 18 ? fast + 1 : Math.max(0, fast - 4)
      if (slow > 16 && quality > 0.7) {
        most = quality = Math.max(0.7, quality * 0.9)
        slow = fast = 0
        size()
      } else if (fast > 150 && quality < most) {
        quality = Math.min(most, quality * 1.26)
        slow = fast = 0
        size()
      }
    }
    const r = section.getBoundingClientRect()
    const way = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)))
    tell(way)
    const s = calm ? 5 : (t - begin) / 1000
    const gone = Math.min(1, way / 0.84) // then the photo stays for a while
    const p = gone * 0.85 + smooth(gone) * 0.15
    screen.material.opacity = smooth(Math.min(1, Math.max(0, (gone - 0.42) / 0.26))) // till then only light at the end
    screen.visible = gone > 0.42
    now.lerp(aim, 0.05)
    path.getPoint(p, camera.position)
    look.getPoint(p, eye)
    const rest = 1 - smooth(Math.min(1, Math.max(0, (gone - 0.75) / 0.2)))
    const open = calm ? 0 : Math.exp(-s * 1.7) // the page opens with a last bit of the way
    camera.position.x += now.x * 0.3 * rest
    camera.position.y += now.y * 0.1 * rest + open * 1.6
    camera.position.z += open * 4
    camera.lookAt(eye)
    time.value = s
    // The wind comes and goes; its sound follows it
    const step = Math.min(0.1, took / 1000)
    gust.value = 0.5 + 0.28 * Math.sin(s * 0.41) + 0.16 * Math.sin(s * 0.97 + 1.3) + 0.08 * Math.sin(s * 2.3 + 0.6)
    if (!calm) blow.value += step * (1.3 + 2.6 * gust.value)
    blows?.(gust.value)
    for (const [i, b] of shown.entries()) {
      b.rotation.y = b.userData.turn + (calm ? 0 : Math.sin(s * 0.35 + i * 1.3) * 0.55)
      b.position.y = b.userData.y + (calm ? 0 : Math.sin(s * 0.9 + i * 2) * 0.03)
    }
    // The words about a product, while the way leads up to it
    let seen = -1
    for (const [i, b] of shown.entries()) {
      const ahead = camera.position.z - b.position.z
      if (ahead > (camera.aspect < 1 ? 2.9 : 2.3) && ahead < (camera.aspect < 1 ? 6.4 : 5.6) && gone > 0.12) seen = i
    }
    for (const [i, el] of labels.entries()) {
      if (el.hidden || i !== seen) { if (el.dataset.on !== undefined) delete el.dataset.on; continue }
      const b = shown[i]
      spot.set(b.position.x - Math.sign(b.position.x) * b.userData.wide * 0.3, b.position.y + b.userData.high * 0.42, b.position.z).project(camera)
      el.style.setProperty('--x', ((spot.x + 1) / 2 * host.clientWidth).toFixed(1) + 'px')
      el.style.setProperty('--y', ((1 - spot.y) / 2 * host.clientHeight).toFixed(1) + 'px')
      el.dataset.on = ''
    }
    if (seen !== was) sees?.(was = seen)
    renderer.render(scene, camera)
  }

  // How light it is behind a point of the header: only the photo is dark
  const point = new THREE.Vector2(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), -SCREEN.z), hit = new THREE.Vector3()
  host.parentElement.lightAt = (x, y) => {
    if (!screen.visible || screen.material.opacity < 0.5) return 0.9
    ray.setFromCamera(point.set((x / innerWidth) * 2 - 1, 1 - (y / host.clientHeight) * 2), camera)
    if (!ray.ray.intersectPlane(wall, hit)) return 0.9
    return Math.abs(hit.x) < SCREEN.w / 2 && Math.abs(hit.y - screen.position.y) < SCREEN.h / 2 ? 0.15 : 0.9
  }

  await renderer.compileAsync(scene, camera)
  if (signal.aborted) return sized.disconnect()
  host.append(renderer.domElement)
  draw(performance.now())
  ready()
  const near = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting && !calm ? draw : null))
  near.observe(section)
  if (calm) addEventListener('scroll', () => draw(performance.now()), { passive: true, signal })
  signal.addEventListener('abort', () => {
    sized.disconnect()
    near.disconnect()
  })
}
