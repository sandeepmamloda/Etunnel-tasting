import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import * as S from './shaders'
import { createHand } from './hand'
import { createReadout } from './readout'
import { createHall, SUN } from './hall'

// Everything the products share: the hall, the light, the visitor's hand,
// the picture the scanner takes, and the camera. Each product brings its own story.

// A story, as made in stories.js. Units are cm, y = 0 is the top of the plinth.
//   group     the product's 3D objects
//   shots     camera: [progress 0..1, position, look-at]
//   reading   'veins' or 'print'; pattern: centre of the scan picture; size: its scale
//   foot      half size of the product's footprint, for its contact shadow
//   update(progress, time) returns what the shared parts should do now:
//     light   1 day, 0 infrared dark;  lines  the hall's light lines, 0..1
//     hand    { position, rotation, scale, open, waits }  open: 0 a fist, 1 the index finger straight;
//             waits: 1 while it stops in front of the scanner to open
//     ir, see, front   infrared strength, how visible the veins are, scan line in cm from the tip
//     live             the scan being read
//     pick, match      how far the pattern is picked out, and matched with the registered one
//     flash, lamp      the moment of the match; a small light { color, power, at }

const { lerp, smoothstep } = THREE.MathUtils
export const BASE = 2.2 // height of the plinth

export function createStage(renderer, handData, rig, veins, skin, assets, story, picture) {
  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace // the grade pass writes sRGB itself
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 600)
  const world = createHall(renderer, scene, assets, 1, story.foot)
  story.group.position.y += BASE
  scene.add(story.group)

  veins.wrapS = veins.wrapT = THREE.RepeatWrapping
  veins.minFilter = THREE.LinearMipmapLinearFilter
  veins.magFilter = THREE.LinearFilter
  veins.generateMipmaps = true
  veins.needsUpdate = true

  // --- lights
  const key = new THREE.DirectionalLight(0xffffff, 1)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 5
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.03
  Object.assign(key.shadow.camera, { left: -14, right: 22, top: 15, bottom: -15, near: 1, far: 60 })
  scene.add(key, key.target)
  // Skylight through the arches; after dark the same light comes from the blue lines
  const rim = new THREE.DirectionalLight(0xffffff, 1)
  scene.add(rim, rim.target)
  const glow = new THREE.HemisphereLight(0xdfe2f2, 0x5c5e78, 0) // the lines, as felt by the product
  scene.add(glow)
  const lamp = new THREE.PointLight(0xff2a18, 0, 9, 2)
  scene.add(lamp)

  const { mesh: hand, u: handU, open } = createHand(handData, rig, skin, veins)
  scene.add(hand)

  // --- the reading: what the scanner sees, on a pane above it
  const size = story.size ?? 1
  const print = story.reading === 'print'
  const live = createReadout(picture, print, size)
  // Drawn last, straight to the screen: always sharp, whatever resolution the scene runs at
  const overlay = new THREE.Scene()
  overlay.add(live.mesh)
  const patternAt = (story.pattern ?? new THREE.Vector3(0.1, 8.4, 0)).clone()
  patternAt.y += BASE
  const from = new THREE.Vector3()

  // --- post
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }))
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.5, 0.95))
  const grade = new ShaderPass(
    new THREE.ShaderMaterial({
      vertexShader: S.fullscreenVert,
      fragmentShader: S.gradeFrag,
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSplit: { value: 0 }, uLight: { value: 1 } },
    }),
  )
  composer.addPass(grade)

  const { shots } = story
  const lift = (v) => new THREE.Vector3(v[0], v[1] + BASE, v[2])
  const posCurve = shots.map((s) => lift(s[1]))
  const aimCurve = shots.map((s) => lift(s[2]))
  const pos = new THREE.Vector3()
  const aim = new THREE.Vector3()
  const SKY = new THREE.Color().setRGB(0.72, 0.84, 1)
  const SUNLIGHT = new THREE.Color().setRGB(1, 0.86, 0.68)
  const FLAT = new THREE.Quaternion()
  const LINES = new THREE.Color().setRGB(0.42, 0.5, 1)
  let portrait = false
  let width = 1
  let height = 1

  function render(f) {
    const p = f.progress
    const s = story.update(p, f.time)
    let i = 0
    while (i < shots.length - 2 && p > shots[i + 1][0]) i++
    const k = smoothstep(p, shots[i][0], shots[i + 1][0])
    pos.lerpVectors(posCurve[i], posCurve[i + 1], k)
    aim.lerpVectors(aimCurve[i], aimCurve[i + 1], k)
    const eye = 0
    // A tall screen is too narrow for hand and product: look over to the hand while the finger opens
    const over = portrait ? (s.hand?.waits ?? 0) : 0
    pos.x += over * 3
    aim.x += over * 3
    pos.sub(aim)
    pos.multiplyScalar(portrait ? 1.62 + over * 0.3 : 1.08)
    pos.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -f.mouse.x * 0.1)
    pos.y += f.mouse.y * 0.5
    camera.position.copy(pos).add(aim)
    camera.position.y = Math.max(camera.position.y, 1.6)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    // Leave room for the text: beside the product on wide screens, below it on tall ones
    camera.setViewOffset(width, height, portrait ? -0.1 * width : -0.19 * width, portrait ? 0.2 * height : 0, width, height)

    const { light } = s
    world.eye.x = eye
    key.target.position.set(eye + 1, 3, 0)
    key.position.copy(SUN).multiplyScalar(26).add(key.target.position)
    key.color.copy(SUNLIGHT)
    rim.position.set(eye + 12, 9, -16)
    rim.target.position.set(eye, 0, 0)

    hand.visible = !!s.hand
    if (s.hand) {
      hand.position.copy(s.hand.position)
      hand.position.y += BASE + Math.sin(f.time * 1.3) * 0.02
      hand.rotation.copy(s.hand.rotation)
      hand.scale.setScalar(s.hand.scale ?? 1)
      open(s.hand.open ?? 1)
    }
    handU.uIR.value = s.ir ?? 0
    handU.uSee.value = s.see ?? 0
    handU.uFront.value = s.front ?? -2
    lamp.intensity = s.lamp?.power ?? 0
    if (s.lamp) {
      lamp.color.set(s.lamp.color)
      lamp.position.copy(s.lamp.at).y += BASE
    }

    handU.uSunDir.value.copy(SUN).transformDirection(camera.matrixWorldInverse.copy(camera.matrixWorld).invert())
    scene.environmentIntensity = lerp(0.03, 0.42, light)
    key.intensity = lerp(0.0, 1.25, light)
    handU.uSun.value.copy(key.color).multiplyScalar(key.intensity)
    rim.intensity = lerp(1.0, 0.35, light)
    rim.color.lerpColors(LINES, SKY, light)
    glow.intensity = (1 - light) * (0.22 + 0.34 * (s.lines ?? 0))

    const flash = s.flash ?? 0
    const seen = s.live ? s.live.alpha * smoothstep(s.live.lift, 0.14, 0.36) : 0
    live.mesh.visible = seen > 0.01
    if (s.live && live.mesh.visible) {
      // The pane rises out of the scanner while the picture is read in, line by line
      const up = smoothstep(s.live.lift, 0, 0.75)
      from.copy(s.live.from).y += BASE
      if (!print) from.x += 2
      live.mesh.position.lerpVectors(from, patternAt, up)
      live.mesh.position.y += Math.sin(f.time * 0.9) * 0.03 * up
      live.mesh.scale.setScalar(lerp(0.35, 1, up))
      live.mesh.quaternion.slerpQuaternions(FLAT, camera.quaternion, 0.35 + 0.57 * up)
      live.u.uAlpha.value = seen
      live.u.uRead.value = smoothstep(s.live.lift, 0.25, 1)
      live.u.uPick.value = s.pick ?? 0
      live.u.uMatch.value = smoothstep(s.match ?? 0, 0.5, 1) * (0.6 + flash * 0.4)
    }
    live.u.uTime.value = f.time

    world.light.value = light
    world.setLines(s.lines ?? 0)
    world.time.value = f.time
    grade.uniforms.uLight.value = light
    grade.uniforms.uTime.value = f.time
    grade.uniforms.uSplit.value = Math.min(1, f.speed * 0.5 + flash * 0.5)
    // The shadow drawn for the reflection serves the main picture too
    renderer.shadowMap.autoUpdate = true
    if (reflections) {
      world.reflect(camera)
      renderer.shadowMap.autoUpdate = false
    }
    composer.render(0.016)
    if (live.mesh.visible) {
      renderer.autoClear = false
      renderer.render(overlay, camera)
      renderer.autoClear = true
    }
    return light
  }

  /** dpr: the scene's resolution; sharp: the screen's own */
  function resize(w, h, dpr, sharp) {
    width = w
    height = h
    portrait = w / h < 0.9
    renderer.setPixelRatio(sharp)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(dpr)
    composer.setSize(w, h)
    camera.aspect = w / h
    camera.fov = portrait ? 44 : 34
    camera.updateProjectionMatrix()
    // Turns a size in cm into pixels at distance 1
    const px = (h * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
    world.px.value = px
    world.resize(w * dpr, h * dpr)
  }

  let reflections = true
  /** Drops the costliest effect. Returns false when there is nothing left to drop */
  function simplify() {
    if (!reflections) return false
    reflections = false
    world.matt()
    return true
  }

  /** Compiles shaders without freezing the page, where the browser supports it */
  const prepare = () => Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(overlay, camera)])

  return { render, resize, prepare, simplify }
}
