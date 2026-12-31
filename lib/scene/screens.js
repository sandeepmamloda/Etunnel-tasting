import * as THREE from 'three'

// What the laptops, the phone and the kiosk show. Drawn here, so there is nothing to load.

/** The page font, whatever name next/font gave it */
const font = (size) => `500 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-sans') || 'system-ui'}, 'Segoe UI', sans-serif`
const INK = '#14172e'
const BLUE = '#4b53e6'
const GREEN = '#1fae62'

/** Redraws only when the state changes */
function screen(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  let last
  return {
    texture,
    show(s) {
      if (s === last) return
      last = s
      c.clearRect(0, 0, w, h)
      draw(c, s, w, h)
      texture.needsUpdate = true
    },
  }
}

const text = (c, s, x, y, size, color, align = 'center') => {
  c.font = font(size)
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(s, x, y)
}
const card = (c, x, y, w, h, r, color) => {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = color
  c.fill()
}
const wash = (c, w, h, a, b) => {
  const g = c.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
const lock = (c, x, y, s, open, color) => {
  c.strokeStyle = color
  c.lineWidth = s * 0.16
  c.beginPath()
  c.arc(x + (open ? s * 0.52 : 0), y - s * 0.3, s * 0.32, Math.PI, 0)
  c.stroke()
  card(c, x - s * 0.5, y - s * 0.22, s, s * 0.78, s * 0.14, color)
}
const tick = (c, x, y, r, color) => {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
  c.strokeStyle = '#fff'
  c.lineWidth = r * 0.24
  c.lineJoin = c.lineCap = 'round'
  c.beginPath()
  c.moveTo(x - r * 0.42, y + r * 0.02)
  c.lineTo(x - r * 0.1, y + r * 0.34)
  c.lineTo(x + r * 0.45, y - r * 0.32)
  c.stroke()
}
/** The middle of the print, cut to an oval, in one colour */
function inked(image, color) {
  const W = 240
  const H = 312
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const { width: w, height: h } = image
  c.drawImage(image, w * 0.2, h * 0.14, w * 0.6, h * 0.6, 0, 0, W, H)
  const picture = c.getImageData(0, 0, W, H)
  const d = picture.data
  for (let i = 0; i < d.length; i += 4) {
    const r = Math.hypot(((i / 4) % W) / (W / 2) - 1, Math.floor(i / 4 / W) / (H / 2) - 1)
    d[i + 3] = 255 * THREE.MathUtils.smoothstep(d[i], 105, 150) * (1 - THREE.MathUtils.smoothstep(r, 0.95, 0.99))
  }
  c.putImageData(picture, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = color
  c.fillRect(0, 0, W, H)
  return canvas
}

/** PL-101V: a PC waiting for a finger instead of a password */
export const pcScreen = () =>
  screen(1024, 640, (c, s, w, h) => {
    if (s === 'locked') {
      wash(c, w, h, '#1b1f4d', '#0d0f26')
      lock(c, w / 2, h * 0.38, 84, false, '#c9cdf5')
      text(c, 'Scan your finger to log on', w / 2, h * 0.62, 40, '#eef0ff')
      return
    }
    wash(c, w, h, '#7d86f2', '#c7b6ee')
    card(c, w * 0.1, h * 0.14, w * 0.5, h * 0.56, 18, '#ffffff')
    card(c, w * 0.1, h * 0.14, w * 0.5, 46, 18, '#dfe2fb')
    for (let i = 0; i < 5; i++) card(c, w * 0.14, h * 0.28 + i * 46, w * (0.4 - (i % 3) * 0.07), 18, 9, '#d3d7ef')
    card(c, w * 0.64, h * 0.14, w * 0.26, h * 0.26, 18, '#ffffff')
    tick(c, w * 0.77, h * 0.23, 34, GREEN)
    text(c, 'Logged on', w * 0.77, h * 0.335, 28, INK)
    card(c, w * 0.64, h * 0.44, w * 0.26, h * 0.26, 18, '#eef0ff')
    card(c, w * 0.3, h * 0.86, w * 0.4, 58, 20, 'rgba(255,255,255,.6)')
    for (let i = 0; i < 6; i++) card(c, w * 0.325 + i * 62, h * 0.86 + 10, 38, 38, 10, i ? '#a9b0f3' : BLUE)
  })

/** CR-100: fingerprint registration, 0..10 while reading, 'out' while the print hangs in the air, 11 when stored */
export const enrollScreen = (image) => {
  const [pale, blue, green] = ['#d5d8ea', BLUE, GREEN].map((color) => inked(image, color))
  return screen(1024, 640, (c, s, w, h) => {
    wash(c, w, h, '#2b62d9', '#7cc6f5')
    card(c, w * 0.14, h * 0.1, w * 0.72, h * 0.8, 20, '#f6f7fc')
    if (s === 'out') return
    text(c, 'Fingerprint registration', w * 0.19, h * 0.2, 36, INK, 'left')
    const x = w * 0.19
    const y = h * 0.27
    c.drawImage(pale, x, y)
    const rows = Math.round((pale.height * Math.min(10, s)) / 10)
    if (rows) c.drawImage(s > 10 ? green : blue, 0, 0, pale.width, rows, x, y, pale.width, rows)
    text(c, s === 0 ? 'Place your finger' : s <= 10 ? 'Reading' : 'Stored on the card', w * 0.5, h * 0.44, 38, INK, 'left')
    text(c, s === 0 ? 'on the card sensor' : s <= 10 ? 'Keep your finger still' : 'Ready to use', w * 0.5, h * 0.52, 26, '#5a607f', 'left')
    card(c, w * 0.5, h * 0.6, w * 0.3, 18, 9, '#dcdff0')
    if (s > 0) card(c, w * 0.5, h * 0.6, (w * 0.3 * Math.min(10, s)) / 10, 18, 9, s > 10 ? GREEN : BLUE)
  })
}

/** SW-100V: the software wallet on a phone */
export const walletScreen = () =>
  screen(460, 960, (c, s, w, h) => {
    const open = s === 'open'
    wash(c, w, h, open ? '#5a62ee' : '#191c42', open ? '#b9a4f0' : '#0c0e22')
    text(c, 'Software wallet', w / 2, 96, 34, '#fff')
    c.beginPath()
    c.arc(w / 2, h * 0.42, 120, 0, Math.PI * 2)
    c.fillStyle = open ? '#fff' : '#2a2e63'
    c.fill()
    lock(c, w / 2, h * 0.42, 84, open, open ? BLUE : '#c9cdf5')
    text(c, open ? 'Unlocked' : 'Locked', w / 2, h * 0.63, 50, '#fff')
    text(c, open ? 'Finger vein verified' : 'Scan your finger', w / 2, h * 0.69, 28, open ? '#f0efff' : '#b9bdea')
    card(c, 50, h * 0.82, w - 100, 78, 24, open ? '#fff' : '#2a2e63')
    text(c, open ? 'Open wallet' : 'Waiting', w / 2, h * 0.82 + 40, 30, open ? BLUE : '#9ea3d8')
  })

/** IV-100M: how many of the three checks are done, 0..3 */
export const kioskScreen = () =>
  screen(800, 1280, (c, s, w) => {
    wash(c, 800, 1280, '#171a35', '#0b0c1c')
    text(c, s < 3 ? 'Identity verification' : 'Identity verified', w / 2, 150, 60, '#fff')
    const rows = ['ID card', 'Face', 'Fingerprint']
    rows.forEach((r, i) => {
      const y = 270 + i * 300
      const on = i === s
      card(c, 70, y, w - 140, 260, 34, i < s ? '#e9f8f0' : on ? BLUE : '#262a50')
      text(c, r, 130, y + 130, 58, i < s ? INK : '#fff', 'left')
      if (i < s) tick(c, w - 190, y + 130, 58, GREEN)
      else {
        c.beginPath()
        c.arc(w - 190, y + 130, 52, 0, Math.PI * 2)
        c.strokeStyle = on ? '#fff' : '#575c8f'
        c.lineWidth = 8
        c.stroke()
      }
    })
    text(c, 'ETUNNEL', w / 2, 1220, 40, '#8f95cf')
  })

/** A blank ID: no real person, no real details */
export const idFace = () => {
  const s = screen(856, 540, (c) => {
    // The holder is worn upright, so the ID is drawn in portrait and turned a quarter
    c.save()
    c.translate(0, 540)
    c.rotate(-Math.PI / 2)
    const w = 540
    wash(c, w, 856, '#1f8fd6', '#36b3e4')
    card(c, 120, 110, 300, 340, 24, '#e8f5fc')
    c.beginPath()
    c.roundRect(120, 110, 300, 340, 24)
    c.clip()
    c.fillStyle = '#8fb9d3'
    c.beginPath()
    c.arc(w / 2, 240, 66, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.ellipse(w / 2, 462, 118, 126, 0, Math.PI, 0)
    c.fill()
    c.restore()
    c.save()
    c.translate(0, 540)
    c.rotate(-Math.PI / 2)
    text(c, 'ID card', w / 2, 530, 64, '#fff')
    for (let i = 0; i < 3; i++) card(c, 120 + i * 24, 600 + i * 56, 300 - i * 48, 24, 12, 'rgba(255,255,255,.75)')
    c.restore()
  })
  s.show('id')
  return s.texture
}
