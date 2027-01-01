import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createBuilding, ending, fourLights, gradeCube, MAPS, surroundings } from './building'
import { COME, FINISHED, GATES, LONG, moment, REVEALED } from './film'
import { gradeLookup } from './grade'
import { lay } from './lay'
import { comeIn, createPath, N, OUTSIDE } from './path'
import { play } from './play'
import { createSmooth } from './smooth'
import { fetched, GOODS, GREEN, ROOMS, SHELL, SKY, STONE } from './stock'
import { createTurner } from './turn'

// /biometric/ in 3D. First the film: the showroom is built before the visitor's eyes (film.js), and the camera goes in.
// Then the scroll leads past the eight products on their desks (path.js). Both show the same building (building.js).

const { clamp, lerp } = THREE.MathUtils
const SHARP = 0.42 // the picture in the floor, compared with the one on the page
const SWIFT = 0.3 // the same while the camera is on its way
const ENOUGH = 40 // pictures of the hall at rest; more of them would add nothing
const FLOOR = 0.45 // the hall's floor; the drive lies at 0
const DOOR = 1.05
const DOORS = ['a_small', 'glass'] // where the two doors are in
const FAR = 8 // metres: from there on a light version of a product is enough
const linear = (hex, power = 1) => new THREE.Color(hex).multiplyScalar(power)
/** Lets the page breathe between two steps of the loading. While the film runs, each of its pictures waits for one step at most */
const pause = () => {
  const { classList } = document.documentElement
  const filming = classList.contains('building') && classList.contains('ready')
  return new Promise((r) => (filming ? requestAnimationFrame(() => setTimeout(r)) : setTimeout(r)))
}

/** Asks for everything at once and unpacks it beside the page; each part is there as soon as its files are */
export function loadVisit(signal) {
  const draco = new DRACOLoader().setDecoderPath('/draco/')
  const gltf = new GLTFLoader().setDRACOLoader(draco)
  const model = async (url) => (await gltf.parseAsync(await (await fetched(url, signal)).arrayBuffer(), '')).scene
  const json = async (url) => JSON.parse(await (await fetched(url, signal)).text())
  // Safari before 17 cannot unpack a picture beside the page
  const old = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) && Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1]) < 17
  const picture = async (url) => {
    const blob = await fetched(url, signal)
    let t
    if (old) {
      const at = URL.createObjectURL(blob)
      t = await new THREE.TextureLoader().loadAsync(at)
      URL.revokeObjectURL(at)
    } else t = new THREE.Texture(await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    t.flipY = false
    if (url.includes('light_')) {
      t.format = THREE.RedFormat // four lights one above the other in grey: fourLights() takes them apart
      t.generateMipmaps = false
      t.minFilter = t.magFilter = THREE.NearestFilter
    }
    t.needsUpdate = true
    return t
  }
  const kind = (url) => (url.includes('.glb') ? model : url.includes('.json') ? json : picture)(url)
  const all = async (set) => Object.fromEntries(await Promise.all(Object.entries(set).map(async ([name, url]) => [name, await kind(url)])))
  // The requests are out already (begin.js). Here one set is unpacked after another: all at once they would fill a small computer's memory
  const files = {}
  let before = null
  for (const [name, set] of Object.entries({ shell: SHELL, rooms: ROOMS, sky: SKY, stone: STONE, green: GREEN, goods: GOODS })) files[name] = before = before ? before.then(() => all(set)) : all(set)
  before.then(() => draco.dispose()).catch(() => {}) // whoever waits for a part hears of it
  for (const p of Object.values(files)) p.catch(() => {})
  return files
}

/** A picture that fills the window. main: what makes the colour o from the picture uMap at v */
function flat(main) {
  const map = { value: null }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { uMap: map },
      vertexShader: 'in vec3 position; in vec2 uv; out vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `precision highp float; uniform sampler2D uMap; in vec2 v; out vec4 o; void main() { ${main} }`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  mesh.frustumCulled = false
  return { map, scene: new THREE.Scene().add(mesh) }
}

export function createVisit(renderer, files) {
  // Every material brings its own colours to the screen (grade.js): nothing is left to do for three.js
  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.setClearColor(0x8f9196, 1)
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production' // asking for errors holds up the film
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 600)
  const smooth = createSmooth(renderer)
  let building = null
  let path = null
  const turners = []
  const bays = []
  const have = {} // what is on the graphics card: the film waits for it at its gates

  // ---------------------------------------------------------------- the mirrors: the wet drive outside, the floor inside
  // Light in 32 bits for a pixel where the device can draw into that, else in 64
  const bright = renderer.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : { type: THREE.HalfFloatType }
  const [mirror, swift] = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...bright, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }))
  const [calm, quick] = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...bright, depthBuffer: false }))
  // Polished stone and wet paving run their reflections out a little, above all upwards and downwards
  const polish = flat(`
    vec2 size = vec2(textureSize(uMap, 0));
    float away = 0.0042; // from one look to the next, as a part of the height
    float lod = max(0.0, log2(away * size.y));
    vec2 aside = vec2(0.6 * exp2(lod) / size.x, 0.0);
    vec3 sum = vec3(0.0);
    float all = 0.0;
    for (int i = -4; i <= 4; i++) {
      float w = exp(-float(i * i) / 7.0);
      vec2 p = v + vec2(0.0, float(i) * away);
      sum += w * (min(textureLod(uMap, p - aside, lod).rgb, vec3(7.0)) + min(textureLod(uMap, p + aside, lod).rgb, vec3(7.0)));
      all += 2.0 * w;
    }
    o = vec4(sum / all, 1.0);`)
  const under = new THREE.PerspectiveCamera()
  under.matrixAutoUpdate = false
  under.matrixWorldAutoUpdate = false
  const flip = new THREE.Matrix4()
  const mirrorX = new THREE.Matrix4().makeScale(-1, 1, 1)
  const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  const plane = new THREE.Plane()
  const clip = new THREE.Vector4()
  const q = new THREE.Vector4()
  let simple = false
  /** The scene from below the stone at this height. Seen left-right reversed, so that faces keep their front */
  function reflect(level, resting) {
    const { u } = building
    const [target, polished] = resting ? [mirror, calm] : [swift, quick]
    flip.makeScale(1, -1, 1).setPosition(0, 2 * level, 0)
    under.matrixWorld.copy(camera.matrixWorld).premultiply(flip).multiply(mirrorX)
    under.matrixWorldInverse.copy(under.matrixWorld).invert()
    under.projectionMatrix.copy(camera.projectionMatrix).multiply(mirrorX).premultiply(mirrorX)
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert()
    u.uMirrorView.value.multiplyMatrices(HALF, under.projectionMatrix).multiply(under.matrixWorldInverse)
    building.back(under)
    // Nothing from below the stone may stand before the camera: its near side lies in the stone itself
    plane.set(new THREE.Vector3(0, 1, 0), -level - 0.006).applyMatrix4(under.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const e = under.projectionMatrix.elements
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
    clip.multiplyScalar(2 / clip.dot(q))
    e[2] = clip.x
    e[6] = clip.y
    e[10] = clip.z + 1
    e[14] = clip.w
    const hidden = scene.children.filter((m) => m.visible && (m.userData.on === 'ground' || (m.userData.on === 'floor' && level > 0) || m.userData.dry || m.userData.product !== undefined)) // the desks hide the products from below
    for (const m of hidden) m.visible = false
    u.uMirror.value = null
    u.uPlain.value = 1
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, under)
    polish.map.value = target.texture
    renderer.setRenderTarget(polished)
    renderer.render(polish.scene, camera)
    renderer.setRenderTarget(null)
    u.uPlain.value = 0
    u.uMirror.value = polished.texture
    for (const m of hidden) m.visible = true
  }
  let mirrored = '' // what the picture in the mirror shows
  let skipped = false
  /** The mirror's picture is as good as new the next time: it is drawn for every second picture of the page only */
  function mirrors(level, resting = false) {
    const which = level + (resting ? ' sharp' : '')
    skipped = which === mirrored && !skipped
    if (skipped || (which === mirrored && resting && smooth.added > 24)) return
    mirrored = which
    reflect(level, resting)
  }

  // ---------------------------------------------------------------- putting it together
  /** New things are made ready beside the picture, and shown only then: no jerk while the film runs */
  async function settle(add) {
    const before = new Set(scene.children)
    add()
    const fresh = scene.children.filter((o) => !before.has(o))
    for (const o of fresh) o.visible = false
    await renderer.compileAsync(scene, camera)
    const tiny = new THREE.WebGLRenderTarget(4, 4)
    for (const o of fresh) {
      if (!o.isMesh && !o.isGroup) continue
      await pause()
      // Drawn once where no one sees it: so its shape goes to the graphics card now
      const shown = scene.children.filter((c) => c.visible && !c.isLight)
      for (const c of shown) c.visible = false
      const hidden = []
      o.traverse((c) => c !== o && !c.visible && hidden.push(c))
      for (const c of hidden) c.visible = true
      o.visible = true
      renderer.setRenderTarget(tiny)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      o.visible = false
      for (const c of shown) c.visible = true
      for (const c of hidden) c.visible = false
    }
    tiny.dispose()
    for (const o of fresh) o.visible = true
  }
  /** Pictures go to the graphics card; what is left of them here is not needed again */
  async function upload(...list) {
    for (const t of list) {
      renderer.initTexture(t)
      if (t.format !== THREE.RedFormat) t.image.close?.()
      await pause()
    }
  }

  /** Runs beside the film, one thing after another. Everything is there when it returns */
  async function assemble(signal) {
    const shell = await files.shell
    if (signal.aborted) return
    const grade = gradeCube(shell.grade.image)
    await upload(grade)
    building = createBuilding(renderer, scene, shell.info, grade)
    building.fine(smooth.share)
    const lights = {}
    for (const k of ['atlas_a', 'floor', 'ground']) {
      lights[k] = fourLights(renderer, shell[k])
      await pause()
    }
    await settle(() => building.house(shell.house, lights))
    have.shell = true

    const rooms = await files.rooms
    await upload(rooms.atlas_b)
    const light = fourLights(renderer, rooms.atlas_b)
    await pause()
    await settle(() => building.hall(rooms.hall, { atlas_b: light }))
    have.rooms = true

    const sky = await files.sky
    await upload(sky.back)
    building.sky(sky.back)
    const env = { in: surroundings(sky.env_in.image, 28) }
    await pause()
    env.out = surroundings(sky.env_out.image, 12)
    await upload(env.in, env.out)
    building.env.in.value = env.in
    building.env.out.value = env.out

    const stone = await files.stone
    for (const t of Object.values(stone)) Object.assign(t, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })
    await upload(stone.polished, stone.drive, stone.lawn)
    await building.materials(MAPS.map((n) => stone[n]), { floor: stone.polished, ground: stone.drive, lawn: stone.lawn }, pause)
    have.stone = true

    await document.fonts.ready
    const screens = names()
    await upload(screens)
    building.screens(screens)
    const green = await files.green
    await settle(() => building.green(green.green))
    have.green = true

    const goods = await files.goods
    const prints = new Set()
    goods.goods.traverse((o) => [o.material?.map, o.material?.emissiveMap].forEach((t) => t && prints.add(Object.assign(t, { anisotropy: sharp }))))
    await upload(...prints)
    const bright = studio()
    await pause()
    const placed = await products(goods, shell.info, bright)
    await settle(() => scene.add(...placed))
    have.goods = true

    // The same materials without the film's sums, for the visit
    const later = new THREE.Scene()
    for (const m of building.films) {
      const still = m.material.userData.after()
      if (still === m.material) continue
      const copy = new THREE.Mesh(m.geometry, still)
      copy.frustumCulled = false
      later.add(copy)
    }
    await renderer.compileAsync(later, camera)
    have.ready = true
  }

  /** What the screens beside the products show */
  function names() {
    const [w, h] = [320, 564]
    const canvas = Object.assign(document.createElement('canvas'), { width: w * N, height: h })
    const c = canvas.getContext('2d')
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-sans') || 'system-ui'
    const titles = [...document.querySelectorAll('#story [data-panel] h2')].map((e) => e.textContent.replace('ETUNNEL-', ''))
    for (let i = 0; i < N; i++) {
      c.save()
      c.translate(i * w, 0)
      const g = c.createLinearGradient(0, 0, w * 0.5, h)
      g.addColorStop(0, '#0a2a55')
      g.addColorStop(0.55, '#0f5a9c')
      g.addColorStop(1, '#49b6ee')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      // Ridges, as on a finger tip
      c.strokeStyle = '#bfe9ff'
      c.lineCap = 'round'
      c.lineWidth = 5
      for (let k = 0; k < 7; k++) {
        c.globalAlpha = 0.85 - 0.08 * k
        c.beginPath()
        c.ellipse(w / 2, h * 0.36, 11 + k * 14, 15 + k * 16, 0, Math.PI * (0.96 - 0.05 * (k % 3)), Math.PI * (2.04 + 0.06 * ((k + 1) % 3)))
        c.stroke()
      }
      c.globalAlpha = 1
      c.fillStyle = '#fff'
      c.textAlign = 'center'
      c.font = `500 58px ${font}, sans-serif`
      c.fillText(titles[i] ?? '', w / 2, h * 0.68, w - 30)
      c.font = `400 24px ${font}, sans-serif`
      c.globalAlpha = 0.9
      c.fillText('ETUNNEL', w / 2, h * 0.76)
      c.restore()
    }
    const t = new THREE.CanvasTexture(canvas)
    t.flipY = false
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = sharp
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    return t
  }

  // ---------------------------------------------------------------- the products
  /** Products are lit by lamps of their own. Their colours go to the screen the same way as those of the building */
  const graded = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGrade = building.u.uGrade
      s.uniforms.uPlain = building.u.uPlain
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + gradeLookup + ending)
        .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = shown(gl_FragColor.rgb).rgb;')
        .replace('#include <colorspace_fragment>', '')
    }
    return m
  }
  const keys = [0, 1].map(() => {
    const key = new THREE.SpotLight(linear('#fff1e0'), 92, 0, 0.12, 0.7, 2)
    key.castShadow = true
    key.shadow.autoUpdate = false // only when it goes to another product, or its product turns
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.radius = 4
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.012
    Object.assign(key.shadow.camera, { near: 1.5, far: 9 })
    key.layers.enable(1)
    scene.add(key, key.target)
    return key
  })
  const back = new THREE.DirectionalLight(linear('#dcecff'), 0.55)
  back.layers.enable(1)
  scene.add(back, back.target)
  /** A small room of lamps and windows that the products mirror */
  function studio() {
    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new THREE.Scene()
    const box = new THREE.BoxGeometry()
    const glow = (x, y, z, w, h, d, color, power) => {
      const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: linear(color, power) }))
      m.position.set(x, y, z)
      m.scale.set(w, h, d)
      room.add(m)
    }
    room.background = linear('#4a4a4c', 0.6)
    glow(0, -3, 0, 12, 0.1, 12, '#cfcbc4', 1.1)
    glow(-1.4, 4, 1.2, 3.4, 0.1, 1.6, '#fff4e6', 7) // a large soft lamp above
    glow(5, 1.4, -1.5, 0.1, 3.4, 4, '#cfe4ff', 2.6) // the windows
    glow(-5, 1.6, 1.5, 0.1, 3.2, 0.7, '#ffe6c8', 6) // a tall strip on the other side
    glow(-0.5, 1.5, 6, 6, 2.2, 0.1, '#fff4ea', 1.7) // and one from the front, for the metals
    const t = pmrem.fromScene(room, 0.02).texture
    pmrem.dispose()
    return t
  }
  async function products({ goods, places }, info, bright) {
    const plainName = (m) => m.name.replace(/\.\d+$/, '')
    const dressed = new Map()
    const dress = (m) => {
      if (dressed.has(m)) return dressed.get(m)
      const n = plainName(m)
      let to = m
      if (n === 'Status lamp') to = new THREE.MeshBasicMaterial({ color: linear('#5cc0ff', 1.5) })
      else if (/glass|cover/i.test(n)) to = new THREE.MeshStandardMaterial({ color: n === 'Sensor glass' ? 0x1c6b33 : 0xffffff, roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false })
      else {
        m.side = THREE.DoubleSide
        m.envMap = bright
        m.envMapIntensity = 0.85
        m.anisotropy = 0 // brushed metal needs a uv set, which these parts lack: it would turn black
      }
      dressed.set(m, graded(to))
      return to
    }
    const groups = {}
    goods.updateMatrixWorld(true)
    goods.traverse((o) => {
      if (!o.isMesh) return
      let named = o
      while (!(named.userData.name ?? named.name).includes('|')) named = named.parent
      const [group, piece] = (named.userData.name ?? named.name).split('|')
      ;(groups[group] ??= []).push({ geometry: o.geometry, matrix: o.matrixWorld, material: o.material, piece })
    })
    const put = (parent, list, matrix) => {
      const g = new THREE.Group()
      g.applyMatrix4(matrix)
      for (const p of list) {
        const m = new THREE.Mesh(p.geometry, dress(p.material))
        m.applyMatrix4(p.matrix)
        m.castShadow = m.receiveShadow = !m.material.isMeshBasicMaterial && !m.material.transparent
        g.add(m)
      }
      parent.add(g)
      return g
    }
    const soft = (() => {
      const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d')
      c.filter = 'blur(7px)'
      c.fillRect(15, 15, 34, 34)
      return new THREE.CanvasTexture(c.canvas)
    })()
    const shadeMat = new THREE.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })

    const made = []
    for (const [i, m] of info.places.entries()) {
      await pause()
      // Blender's axes: the third one is up
      const g = new THREE.Group()
      g.position.set(m[3], m[11], -m[7])
      g.rotation.y = Math.atan2(m[4], m[0])
      g.userData.product = i
      g.updateMatrixWorld(true)
      const b = places.bays[i]
      const stand = new THREE.Matrix4().fromArray(b.places[0])
      const things = [put(g, groups['goods ' + i], stand)]
      const box = new THREE.Box3()
      const inverse = g.matrixWorld.clone().invert()
      const v = new THREE.Vector3()
      things[0].updateMatrixWorld(true)
      things[0].traverse((o) => {
        const at = o.geometry?.attributes.position
        for (let k = 0; at && k < at.count; k++) box.expandByPoint(v.fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld).applyMatrix4(inverse))
      })
      if (groups['moves ' + i]) things.push(put(g, groups['moves ' + i], stand)) // the card in the device
      const [x0, z0, x1, z1] = [b.foot[0], -b.foot[3], b.foot[2], -b.foot[1]]
      const shade = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * 1.9, (z1 - z0) * 1.9).rotateX(-Math.PI / 2), shadeMat)
      shade.position.set((x0 + x1) / 2, stand.elements[13] + 0.0012, (z0 + z1) / 2)
      const near = [...things]
      const few = groups['far ' + i].map((p) => ({ ...p, material: groups['goods ' + i].find((q) => q.piece === p.piece).material }))
      const far = put(g, few, stand)
      for (const o of far.children) o.castShadow = o.receiveShadow = false
      for (const o of near) o.visible = false
      turners.push(createTurner(g, box, [...things, far], shade))
      made.push({ place: g, box, side: m[3] < 0 ? -1 : 1, near, far, close: false })
    }
    bays.push(...made)
    path = createPath(bays)
    return bays.map((b) => b.place)
  }

  // ---------------------------------------------------------------- picture
  let portrait = false
  const WHOLE = { x: 0, y: 0, w: 1, h: 1 }
  let part = WHOLE // the part of the window that the canvas covers: less than all when the visitor pinches to zoom
  let width = 1
  let height = 1
  let lift = 0 // by what part of the window the view is moved up
  const pos = new THREE.Vector3()
  const aim = new THREE.Vector3()
  const side = new THREE.Vector3()
  const film = { position: new THREE.Vector3(), aim: new THREE.Vector3(), lens: 0, rise: 0, aside: 0 }

  /** aside: 0 the building fills the window;  1 there is room for the text, beside the product or below it.
   *  box: only this part of the canvas, 0 to 1 from the top left */
  function frame(lens, aside, rise, cam = camera, box = WHOLE) {
    const { up, x, y } = lay(width, height, aside, rise)
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan((18 / lens) * up))
    cam.near = aside > 0.5 ? 0.08 : 0.4
    cam.far = 520
    cam.setViewOffset(width, height, x + (part.x + box.x * part.w) * width, y + (lift + part.y + box.y * part.h) * height, box.w * part.w * width, box.h * part.h * height)
    cam.updateMatrixWorld()
  }
  /** One picture of the scene, added to the ones before. least: how much of it goes in. room: how far the old ones may differ from it */
  function picture(least, room) {
    renderer.setRenderTarget(smooth.raw)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    smooth.add(camera, least, room)
  }

  // At rest only the product moves. The hall without it adds up to a very fine picture, and then that stays; every frame is
  // that picture with the product on top, drawn by itself in a small one with four samples for every pixel
  const top = new THREE.WebGLRenderTarget(4, 4, { samples: 4 })
  const front = new THREE.PerspectiveCamera()
  const paste = flat('o = vec4(texture(uMap, v).rgb, 1.0);')
  paste.map.value = top.texture
  let restsAt = -1 // the product that the hall is being kept for
  let unsettled = false // it is not fine enough yet
  const point = new THREE.Vector3()
  function onTop(i, { lens, aside }) {
    const [W, H] = [renderer.domElement.width, renderer.domElement.height]
    smooth.show()
    // Where the product and its shadow can be, however it is turned
    const { middle, half } = turners[i]
    const ball = half.length()
    const r = Math.max(ball, 1.95 * Math.hypot(half.x, half.z))
    frame(lens, aside, 0, Object.assign(front, { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }))
    front.matrixWorld.copy(camera.matrixWorld)
    front.matrixWorldInverse.copy(camera.matrixWorldInverse)
    let [x0, x1, y0, y1] = [1, 0, 1, 0]
    for (let k = 0; k < 8; k++) {
      point.set(middle.x + (k & 1 ? r : -r), k & 2 ? middle.y + 2 * ball - half.y : middle.y - half.y, middle.z + (k & 4 ? r : -r))
      bays[i].place.localToWorld(point).project(front)
      x0 = Math.min(x0, point.x / 2 + 0.5)
      x1 = Math.max(x1, point.x / 2 + 0.5)
      y0 = Math.min(y0, 0.5 - point.y / 2)
      y1 = Math.max(y1, 0.5 - point.y / 2)
    }
    const near = (x, all, up) => clamp((up ? Math.ceil : Math.floor)((x * all) / 16) * 16, 0, all)
    const [l, t, rr, b] = [near(x0, W), near(y0, H), near(x1, W, true), near(y1, H, true)]
    if (rr - l < 16 || b - t < 16) return
    if (top.width !== rr - l || top.height !== b - t) top.setSize(rr - l, b - t)
    frame(lens, aside, 0, front, { x: l / W, y: t / H, w: (rr - l) / W, h: (b - t) / H })
    smooth.show(top, l, H - b)
    renderer.autoClear = false
    front.layers.set(1)
    renderer.setRenderTarget(top)
    renderer.render(scene, front)
    renderer.setRenderTarget(null)
    renderer.setViewport(l, H - b, rr - l, b - t)
    renderer.render(paste.scene, camera) // `front` sees nothing but the product
    renderer.setViewport(0, 0, W, H)
    renderer.autoClear = true
  }

  /** The light version of a product where no one could see a difference */
  function detail() {
    for (const b of bays) {
      const close = b.place.position.distanceTo(camera.position) < FAR
      if (close === b.close) continue
      b.close = close
      b.far.visible = !close
      for (const o of b.near) o.visible = close
    }
  }
  /** What lies outside is not drawn from inside */
  let within = null
  function enter(inside) {
    if (within === inside) return
    within = inside
    for (const m of building.films) if (m.userData.on === 'out') m.visible = !inside
    building.meshes.a_atlas.renderOrder = inside ? 4.5 : 2 // the shell comes after the rooms that hide most of it
  }
  const lampAt = new THREE.Vector3()
  function light(nearest, towards) {
    for (const [k, key] of keys.entries()) {
      // the lamp of the even products and that of the odd ones: each goes on to the next only when no one looks
      const i = nearest % 2 === k ? nearest : clamp(towards > 0 ? nearest + 1 : nearest - 1, k, k + N - 2)
      if (key.userData.at === i) continue
      key.userData.at = i
      const g = bays[i].place
      key.position.copy(g.localToWorld(lampAt.set(-bays[i].side * 1.1, 3.6, 3.2)))
      key.target.position.copy(g.localToWorld(lampAt.set(0, 1.08, 0.03)))
      key.target.updateMatrixWorld()
      key.shadow.needsUpdate = true
      renderer.shadowMap.needsUpdate = true
    }
    const g = bays[nearest].place
    back.position.copy(g.localToWorld(lampAt.set(2.5, 3.2, -4)))
    back.target.position.copy(g.localToWorld(lampAt.set(0, 1.1, 0)))
    back.target.updateMatrixWorld()
  }

  // ---------------------------------------------------------------- the film
  let t = 0
  let pace = 1
  let waits = false // the film stands still before a gate
  let arrived = false // only the doors still move
  const playing = {
    long: LONG,
    get time() {
      return t
    },
    get waiting() {
      return waits
    },
    /** The shell is there: the film can begin */
    get ready() {
      return !!have.shell
    },
    /** And so is everything else */
    get full() {
      return !!have.ready
    },
    /** How much is ready, 0 to 1: shell, rooms, stone, green, goods, and the materials for the visit */
    get loaded() {
      return Object.keys(have).length / 6
    },
    /** dt seconds further, or as far as what has loaded allows. Returns false once the camera has arrived in the hall */
    step(dt) {
      let gate = Infinity
      for (const [name, at] of Object.entries(GATES)) if (!have[name]) gate = Math.min(gate, at)
      const free = clamp((gate - t) / 0.4, 0, 1)
      waits = free < 0.15
      t = Math.min(LONG, t + dt * pace * free)
      return t < LONG
    },
    hurry: () => (pace = 3),
    /** Straight to the end, as soon as everything is there */
    end() {
      t = LONG
      smooth.forget()
    },
    set: (x) => (t = x),
    draw() {
      const now = moment(t)
      building.at(now)
      building.u.uDoor.value = now.door
      const k = clamp((t - COME[0]) / (COME[1] - COME[0]), 0, 1)
      if (k > 0) comeIn(k, film)
      else {
        film.position.copy(OUTSIDE.position)
        film.aim.copy(OUTSIDE.position).add(side.set(Math.sin(OUTSIDE.turn), 0, -Math.cos(OUTSIDE.turn)))
        Object.assign(film, { lens: OUTSIDE.lens, rise: OUTSIDE.rise, aside: 0 })
      }
      camera.position.copy(film.position)
      camera.lookAt(film.aim)
      frame(film.lens, film.aside, film.rise)
      smooth.aside(camera)
      bays.forEach((b, i) => {
        const p = clamp((t - 6 - 0.1 * i) / 0.6, 0, 1)
        b.place.visible = p > 0
        b.place.position.y = FLOOR + 0.35 * (1 - p) ** 3
      })
      if (bays.length) light(0, 1)
      // Each mirror only as long as it can be seen: first the drive, then the floor of the hall
      const z = camera.position.z
      const { ground, floor } = building.mirrors
      ground.value = simple ? 0 : clamp((z - 5) / 5, 0, 1) * clamp(building.u.uFinish.value * 4, 0, 1)
      floor.value = simple ? 0 : clamp((4.6 - z) / 2.6, 0, 1)
      enter(z < DOOR)
      const all = t > REVEALED && !!have.ready
      if (all !== arrived) building.after((arrived = all), DOORS)
      detail()
      if (ground.value > 0) mirrors(0)
      else if (floor.value > 0) mirrors(FLOOR)
      building.back(camera)
      picture(0.1, 1.1)
      smooth.show()
    },
    /** Back from the visit's materials to those of the film */
    again() {
      building.after(false)
      arrived = false
      enter(false)
      restsAt = -1
      mirrored = ''
    },
    /** From now on the scroll leads */
    done() {
      for (const b of bays) Object.assign(b.place, { visible: true }).position.y = FLOOR
      building.at(FINISHED)
      building.u.uDoor.value = 0
      building.after()
      building.mirrors.ground.value = 0
      building.mirrors.floor.value = simple ? 0 : 1
      enter(true)
      mirrored = ''
      for (const g of bays) g.place.updateMatrixWorld(true)
    },
    /** Milliseconds that the graphics card needs for the heaviest picture of the film so far */
    cost() {
      const [was, all] = [t, within]
      t = have.ready ? 12.2 : GATES.goods
      const ms = timed(() => playing.draw())
      t = was
      within = all
      smooth.forget()
      return have.ready ? ms : ms * 1.25 // the way in takes longer by that much
    },
  }

  // ---------------------------------------------------------------- the visit
  let now = 0 // the product that the camera is at
  let there = 0 // how close it is
  let turned = false
  let went = { nearest: 0, close: 0, side: -1 }
  /** Moves the products on by dt seconds; says whether the picture has to be drawn again */
  function move(f) {
    went = path(f.progress)
    now = went.nearest
    there = went.close
    turned = false
    turners.forEach((t, i) => {
      const moved = i === now ? t.move(f.dt, there, went.side, f.calm, f.resting) : t.move(f.dt, 0, i < now ? 1 : -1, f.calm)
      if (moved && i === now) turned = true
    })
    return turned || unsettled
  }
  const corner = new THREE.Vector3()
  /** Whether a point of the window (0 to 1, from the top left) is on the product that the camera stands before */
  function hit(x, y) {
    if (there < 0.9) return false
    const { middle, half } = turners[now]
    const r = Math.hypot(half.x, half.z)
    let [x0, x1, y0, y1] = [9, -9, 9, -9]
    for (let k = 0; k < 8; k++) {
      corner.set(middle.x + (k & 1 ? r : -r), middle.y + (k & 2 ? half.y : -half.y) * 1.15, middle.z + (k & 4 ? half.z : -half.z))
      bays[now].place.localToWorld(corner).project(camera)
      x0 = Math.min(x0, corner.x)
      x1 = Math.max(x1, corner.x)
      y0 = Math.min(y0, corner.y)
      y1 = Math.max(y1, corner.y)
    }
    const [px, py] = [((x - part.x) / part.w) * 2 - 1, 1 - ((y - part.y) / part.h) * 2]
    return px > x0 && px < x1 && py > y0 && py < y1
  }
  function render(f) {
    if (turned) {
      keys[now % 2].shadow.needsUpdate = true
      renderer.shadowMap.needsUpdate = true
      turned = false
    }
    const { view, nearest, close, side: towards } = path(f.progress)
    const alone = f.resting && close > 0
    if (f.resting && restsAt === nearest && smooth.added >= ENOUGH) {
      unsettled = false
      if (alone) onTop(nearest, view)
      return 1
    }
    aim.copy(view.aim)
    pos.copy(view.position).sub(aim)
    if (portrait) pos.multiplyScalar(lerp(1, 2, close))
    camera.position.copy(pos).add(aim)
    if (f.mouse) {
      // The visitor's head goes with the cursor, round what is looked at: near things pass before far ones
      const far = Math.min(pos.length(), 5)
      side.set(pos.z, 0, -pos.x).normalize()
      camera.position.addScaledVector(side, f.mouse.x * far * 0.09)
      camera.position.y += f.mouse.y * far * 0.05
    }
    camera.lookAt(aim)
    lift = view.lift
    frame(view.lens, view.aside, 0)
    smooth.aside(camera)
    light(nearest, towards)
    detail()
    if (!simple) mirrors(FLOOR, f.resting)
    building.back(camera)
    if (f.resting && restsAt !== nearest) smooth.forget(2) // the product was in those pictures
    restsAt = f.resting ? nearest : -1
    const { pivot, under } = turners[nearest]
    pivot.visible = under.visible = !alone
    // The product leaves the picture of the hall at once; then that has time to become fine
    picture(f.resting ? 0.02 : 0.1, f.resting && smooth.added > 14 ? 5 : 1.1)
    pivot.visible = under.visible = true
    unsettled = f.resting && smooth.added < ENOUGH
    if (alone) onTop(nearest, view)
    else smooth.show()
    return 1
  }

  /** Draws only a part of the window, with all the pixels there are. x, y, w, h: 0 to 1 */
  function zoom(to) {
    part = to
    restsAt = -1
    mirrored = ''
    smooth.forget()
  }
  /** dpr: the size of each picture;  screen: that of the page, which they add up to */
  function resize(w, h, dpr, screen = 1) {
    width = w
    height = h
    portrait = w / h < 0.9
    camera.aspect = w / h
    const out = Math.min(screen, Math.sqrt(4.2e6 / (w * h)))
    const [W, H] = [w, h].map((x) => Math.round(x * out))
    if (renderer.domElement.width !== W || renderer.domElement.height !== H) {
      restsAt = -1
      mirrored = ''
      renderer.setPixelRatio(1)
      renderer.setSize(W, H, false)
      for (const [target, share] of [[mirror, SHARP], [calm, SHARP], [swift, SWIFT], [quick, SWIFT]]) target.setSize(...[w, h].map((x) => Math.max(2, Math.round(x * Math.max(1, out * 0.9) * share))))
    }
    smooth.size(W, H, dpr / out)
    if (building) building.fine(smooth.share)
  }
  /** For slow machines: the floor reflects only the hall's light. Returns false when nothing is left to drop */
  function simplify() {
    if (simple) return false
    simple = true
    building.mirrors.floor.value = building.mirrors.ground.value = 0
    return true
  }
  /** Draws product i once before the scroll leads to it, so that nothing has to be loaded onto the graphics card on the way */
  function once(i) {
    move({ progress: i / N, dt: 0 })
    render({ progress: i / N, resting: i === 1 })
  }
  /** Everything until the scroll takes over: the film, or for those who have seen it straight into the hall.
   *  size(): the page picks the size of the film's pictures. due() and pace() keep them even. warm(): the page finds out how
   *  large the visit's pictures can be. Returns false if the visitor has left meanwhile */
  async function open({ signal, due, pace, size, warm }) {
    const root = document.documentElement
    const built = assemble(signal)
    if (root.classList.contains('building')) {
      playing.played = true
      const ready = () => {
        smooth.hold() // the film goes on with the picture it has
        playing.done()
        for (let i = N; i >= 0; i--) once(i)
        warm(() => playing.again())
        smooth.back()
      }
      if (!(await play(playing, { signal, built, due, pace, size, warm: ready }))) return false
      if (window.__hall) window.__hall.film = false
      root.classList.remove('building')
      playing.done()
    } else {
      await built
      if (signal.aborted) return false
      playing.done()
      for (let i = N; i >= 0; i--) {
        once(i)
        await pause()
        if (signal.aborted) return false
      }
      warm()
    }
    // Where the visitor is when the page closes: begin.js reads it
    const note = () => {
      try {
        sessionStorage.setItem('showroom', Math.round(scrollY))
      } catch {}
    }
    note()
    addEventListener('pagehide', note, { signal })
    signal.addEventListener('abort', note)
    return true
  }
  const hands = { hit, hold: () => turners[now].hold(), drag: (x, y) => turners[now].drag(x, y), release: (click) => turners[now].release(click), at: () => (there > 0.9 ? now : -1) }
  /** Milliseconds from one picture to the next when they come as fast as they can */
  function timed(one) {
    const gl = renderer.getContext()
    const pixel = new Uint8Array(4)
    const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel) // waits for the graphics card
    for (let i = 0; i < 2; i++) one(i)
    done()
    const from = performance.now()
    for (let i = 2; i < 8; i++) one(i)
    done()
    return (performance.now() - from) / 6
  }
  /** Milliseconds that the graphics card needs for a picture on the way, at the size of the last resize */
  const cost = () =>
    timed((i) => {
      move({ progress: (1.35 + i * 0.03) / N, dt: 0.016 })
      render({ progress: (1.35 + i * 0.03) / N })
    })
  return { render, move, cost, hands, resize, zoom, simplify, open, film: playing, still: true, adds: true, beyond: 1 / N, follow: 16, parts: { scene, renderer, camera, bays, turners, keys, have, smooth, get building() { return building } } }
}
