// The water of the header: a surface of real waves. Its slopes bend the page behind it (a picture for feDisplacementMap),
// and catch the light (a picture on top). Heights are in pixels.

const CELL = 3 // pixels to a cell of the surface
export const PAD = 10 // room round the water, for its swell
export const REACH = 30 // the furthest a pixel of the page is moved
const BEZEL = 24 // width of the round edge of the water
const SWELL = 5 // height of the water under a word
const CURRENT = [ // the slow movement of water at rest: height, waves per pixel across and down, turns per second
  [1.5, 1 / 210, 1 / 300, 0.16],
  [1.0, -1 / 128, 1 / 120, 0.21],
  [0.55, 1 / 74, -1 / 90, 0.31],
]
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const spring = (s, to, dt, pull, drag) => {
  s.v += ((to - s.x) * pull - s.v * drag) * dt
  s.x += s.v * dt
}

export function createWater(width, height, calm) {
  const [nx, ny] = [Math.ceil(width / CELL), Math.ceil(height / CELL)]
  const n = nx * ny
  const [h, v, swell, total] = [0, 1, 2, 3].map(() => new Float32Array(n))
  const [ex, ey, inside] = [0, 1, 2].map(() => new Float32Array(n))
  const picture = () => {
    const c = document.createElement('canvas')
    c.width = nx
    c.height = ny
    const g = c.getContext('2d', { willReadFrequently: true })
    return { c, g, image: g.createImageData(nx, ny) }
  }
  const map = picture()
  const r = height / 2 - PAD
  // The edge of the water is round, and bends the page all the time
  for (let j = 0, i = 0; j < ny; j++)
    for (let k = 0; k < nx; k++, i++) {
      const [x, y] = [(k + 0.5) * CELL, (j + 0.5) * CELL]
      const cx = Math.min(width - PAD - r, Math.max(PAD + r, x))
      const [dx, dy] = [x - cx, y - height / 2]
      const far = Math.hypot(dx, dy) || 1
      const deep = r - far
      const bend = Math.min(1, Math.max(0, 1 - deep / BEZEL)) ** 2.2 * 24
      ex[i] = (-dx / far) * bend
      ey[i] = (-dy / far) * bend
      inside[i] = smooth((deep + 8) / 8)
    }

  const [mid, wide, up] = [0, 0, 0].map((x) => ({ x, v: 0 })) // the swell under a word: where, how wide, how high
  let goal = null
  let time = 0
  let edges = [] // how far the outline swells, above and below

  /** Pushes the surface down at a point */
  function touch(x, y, force, size = 9) {
    if (calm) return
    const [cx, cy, s] = [x / CELL, y / CELL, size / CELL]
    for (let j = Math.max(0, Math.floor(cy - 3 * s)); j < Math.min(ny, cy + 3 * s); j++)
      for (let k = Math.max(0, Math.floor(cx - 3 * s)); k < Math.min(nx, cx + 3 * s); k++)
        v[j * nx + k] -= force * Math.exp(-((k - cx) ** 2 + (j - cy) ** 2) / (s * s))
  }

  /** The word that lies in the swell: its middle, its width, and how high the water stands (0 to 1). Null for none */
  function raise(next) {
    if (next && up.x < 0.05) {
      mid.x = next.x
      wide.x = next.width * 0.6
      mid.v = wide.v = 0
    }
    goal = next
  }

  function swellUp(dt) {
    if (calm) {
      if (goal) [mid.x, wide.x] = [goal.x, goal.width]
      up.x = goal ? goal.high : 0
    } else
      for (let left = dt; left > 0; left -= 1 / 120) {
        const d = Math.min(left, 1 / 120)
        if (goal) {
          spring(mid, goal.x, d, 170, 17)
          spring(wide, goal.width, d, 150, 15)
        }
        spring(up, goal ? goal.high : 0, d, 190, 15)
      }
    // Water that is carried along gets longer
    const half = wide.x / 2 + Math.min(26, Math.abs(mid.v) * 0.035)
    const tall = 21
    for (let j = 0, i = 0; j < ny; j++) {
      const y = Math.abs((j + 0.5) * CELL - height / 2)
      for (let k = 0; k < nx; k++, i++) {
        const x = Math.abs((k + 0.5) * CELL - mid.x)
        let high = 0
        if (x < half + 14 && up.x) {
          const qx = Math.max(0, x - half + tall)
          high = SWELL * up.x * smooth((tall + 7 - Math.sqrt(qx * qx + y * y)) / 22)
        }
        if (!calm) v[i] += (high - swell[i]) * 0.16 // its movement makes waves
        swell[i] = high
      }
    }
  }

  function flow(steps) {
    while (steps--) {
      for (let j = 0, i = 0; j < ny; j++) {
        const [a, b] = [j ? -nx : 0, j < ny - 1 ? nx : 0]
        for (let k = 0; k < nx; k++, i++) {
          const near = h[i + a] + h[i + b] + h[k ? i - 1 : i] + h[k < nx - 1 ? i + 1 : i]
          v[i] = (v[i] + (near - 4 * h[i]) * 0.2) * 0.992
        }
      }
      for (let i = 0; i < n; i++) h[i] = (h[i] + v[i]) * 0.999
    }
  }

  /** Moves the water on, and draws it. `dark` is for a dark page, where shade says little and light much */
  function step(dt, light, dark) {
    time += dt
    swellUp(dt)
    if (!calm) flow(Math.min(5, Math.max(1, Math.round(dt * 170))))

    total.set(swell)
    for (const [high, kx, ky, turns] of CURRENT) {
      const [sx, cx] = [new Float32Array(nx), new Float32Array(nx)]
      for (let k = 0; k < nx; k++) {
        const p = 2 * Math.PI * (k * CELL * kx + (calm ? 0 : time * turns))
        sx[k] = Math.sin(p) * high
        cx[k] = Math.cos(p) * high
      }
      for (let j = 0, i = 0; j < ny; j++) {
        const q = 2 * Math.PI * j * CELL * ky + 1.3 * Math.sin(j * 0.09 + time * 0.4)
        const [sq, cq] = [Math.sin(q), Math.cos(q)]
        for (let k = 0; k < nx; k++, i++) total[i] += sx[k] * cq + cx[k] * sq
      }
    }
    for (let i = 0; i < n; i++) total[i] += h[i]

    const m = map.image.data
    const l = light.image.data
    const unit = 127.5 / REACH
    for (let j = 0, i = 0; j < ny; j++)
      for (let k = 0; k < nx; k++, i++) {
        const [w, e, u, d] = [total[k ? i - 1 : i], total[k < nx - 1 ? i + 1 : i], total[j ? i - nx : i], total[j < ny - 1 ? i + nx : i]]
        const gx = (e - w) / (2 * CELL)
        const gy = (d - u) / (2 * CELL)
        const o = i * 4
        m[o] = 127.5 + (ex[i] + gx * 26) * unit // clamped by the array
        m[o + 1] = 127.5 + (ey[i] + gy * 26) * unit
        m[o + 2] = 128
        m[o + 3] = 255
        // Light from above and the left; hollows and crests gather it into bright lines, as on the floor of a pool
        const facing = gx * 0.5 + gy * 0.87
        const crest = Math.min(0.25, Math.max(0, 4 * total[i] - w - e - u - d) * 0.07)
        const lit = Math.max(0, facing - 0.02)
        const shine = (1 - Math.exp(-lit * 3.5)) * (dark ? 0.34 : 0.75) + crest * (dark ? 0.6 : 0.9) // soft: a hard line would look like a border
        const shade = Math.max(0, -facing - 0.02) * (dark ? 0.6 : 0.5)
        const bright = shine > shade
        l[o] = bright ? 255 : dark ? 2 : 20
        l[o + 1] = bright ? 255 : dark ? 12 : 110
        l[o + 2] = bright ? 255 : dark ? 30 : 190
        l[o + 3] = 255 * inside[i] * Math.min(dark ? 0.6 : 0.8, bright ? shine : shade)
      }
    map.g.putImageData(map.image, 0, 0)
    light.g.putImageData(light.image, 0, 0)

    // The outline gives way to the waves
    edges = [2, ny - 3].map((row) => (x) => {
      const k = Math.min(nx - 1, Math.max(0, Math.round(x / CELL)))
      const under = up.x * 3.4 * smooth((wide.x / 2 + 45 - Math.abs(x - mid.x)) / 90)
      const out = under + h[row * nx + k] * 0.55 + (total[row * nx + k] - h[row * nx + k] - swell[row * nx + k]) * 0.1
      const most = out > 0 ? 8 : 3
      return most * Math.tanh(out / most) // rounds off, where a plain limit would cut the top flat
    })
  }

  /** The outline of the water, as a path */
  function outline() {
    const [left, right] = [PAD + r, width - PAD - r]
    const out = (side, x) => (edges[side] ? edges[side](x) * smooth((x - left) / 50) * smooth((right - x) / 50) : 0)
    const points = []
    for (let x = left; x < right; x += 7) points.push(`${x} ${(PAD - out(0, x)).toFixed(2)}`)
    let d = `M${points.join('L')}L${right} ${PAD}A${r} ${r} 0 0 1 ${right} ${height - PAD}`
    for (let x = right - 7; x > left; x -= 7) d += `L${x} ${(height - PAD + out(1, x)).toFixed(2)}`
    return `${d}L${left} ${height - PAD}A${r} ${r} 0 0 1 ${left} ${PAD}Z`
  }

  return { nx, ny, touch, raise, step, outline, bend: () => map.c.toDataURL(), still: () => !goal && Math.abs(up.x) < 0.01 }
}
