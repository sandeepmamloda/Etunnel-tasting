// Turns what web.py and grade.py wrote into the files of public/building.   node tools/building/web.mjs <folder of web.py> <folder of the textures>
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const [from, textures] = process.argv.slice(2)
const to = join(import.meta.dirname, '..', '..', 'public', 'building')
mkdirSync(to, { recursive: true })

/** An array as numpy keeps it, with its rows from the top down */
function numbers(name) {
  const b = readFileSync(join(from, name + '.npy'))
  const head = b.subarray(10, 10 + b.readUInt16LE(8)).toString()
  const [h, w, c] = /\((\d+), (\d+), (\d+)\)/.exec(head).slice(1).map(Number)
  const half = head.includes("'<f2'")
  const body = b.subarray(10 + b.readUInt16LE(8))
  const a = new Float32Array(w * h * c)
  const row = w * c
  for (let y = 0; y < h; y++)
    for (let i = 0; i < row; i++) {
      const at = (h - 1 - y) * row + i
      let v
      if (half) {
        const u = body.readUInt16LE(at * 2)
        const e = (u >> 10) & 31
        v = (u & 0x8000 ? -1 : 1) * (e === 0 ? (u & 1023) * 2 ** -24 : e === 31 ? 0 : (1 + (u & 1023) / 1024) * 2 ** (e - 15))
      } else v = body.readFloatLE(at * 4)
      a[y * row + i] = v
    }
  return { a, w, h }
}

/** The mean around each point, within r points */
function around(from, w, h, r) {
  const [a, b] = [new Float32Array(w * h), new Float32Array(w * h)]
  const run = (src, to, n, lines, step, line) => {
    for (let l = 0; l < lines; l++) {
      const at = (i) => src[l * line + Math.min(n - 1, Math.max(0, i)) * step]
      let sum = 0
      for (let i = -r - 1; i < r; i++) sum += at(i)
      for (let i = 0; i < n; i++) to[l * line + i * step] = (sum += at(i + r) - at(i - r - 1)) / (2 * r + 1)
    }
  }
  run(from, a, w, h, 1, w)
  run(a, b, h, w, w, 1)
  return b
}
/** What is left of the grain looks like stains on a smooth wall. Where the light hardly changes it becomes the mean of its
 *  surroundings; where there is an edge or a lamp it stays as it is */
function calm(v, w, h, r = 9, least = 0.045) {
  const mean = around(v, w, h, r)
  const square = around(v.map((x) => x * x), w, h, r)
  const keep = mean.map((m, i) => {
    const change = Math.max(0, square[i] - m * m)
    return change / (change + (least * m) ** 2 + 1e-7)
  })
  const [k, rest] = [around(keep, w, h, r), around(mean.map((m, i) => m * (1 - keep[i])), w, h, r)]
  return v.map((x, i) => k[i] * x + rest[i])
}

const size = (name) => console.log(name.padEnd(18), (statSync(join(to, name)).size / 1000).toFixed(0), 'kB')
const byte = (v, top) => Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, v / top))))

// Four lights of a surface, one above the other in a grey picture: a picture in colours would mix them. What each of them
// can hold at most is RANGE in web.py
const RANGE = [1.6, 14, 6, 1.6]
for (const name of ['atlas_a', 'atlas_b', 'floor', 'ground']) {
  if (!existsSync(join(from, name + '.npy'))) continue
  const { a, w, h } = numbers(name)
  const out = Buffer.alloc(w * h * 4)
  for (let c = 0; c < 4; c++) {
    let v = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) v[i] = Math.sqrt(Math.max(0, a[i * 4 + c] / RANGE[c]))
    if (name.startsWith('atlas')) v = calm(v, w, h)
    for (let i = 0; i < w * h; i++) out[c * w * h + i] = Math.round(255 * Math.min(1, v[i]))
  }
  await sharp(out, { raw: { width: w, height: h * 4, channels: 1 } }).webp({ quality: 88, effort: 6 }).toFile(join(to, `light_${name}.webp`))
  size(`light_${name}.webp`)
}
for (const [name, top, how] of [['env_in', 28, { lossless: true }], ['env_out', 12, { lossless: true }], ['back', 4, { quality: 84 }]]) {
  if (!existsSync(join(from, name + '.npy'))) continue
  const { a, w, h } = numbers(name)
  await sharp(Buffer.from(Float32Array.from(a, (v) => byte(v, top))), { raw: { width: w, height: h, channels: 3 } }).webp({ ...how, effort: 6 }).toFile(join(to, name + '.webp'))
  size(name + '.webp')
}
if (existsSync(join(from, 'grade.png'))) {
  await sharp(join(from, 'grade.png')).webp({ lossless: true, effort: 6 }).toFile(join(to, 'grade.webp'))
  size('grade.webp')
}
for (const name of ['house.glb', 'hall.glb', 'green.glb', 'house.json'])
  if (existsSync(join(from, name))) {
    copyFileSync(join(from, name), join(to, name))
    size(name)
  }
if (textures)
  for (const [name, w, quality] of [['limestone', 1024, 84], ['marble', 1024, 84], ['cloth', 1024, 80], ['carpet', 1024, 78], ['polished', 2048, 84], ['drive', 1024, 84], ['lawn', 1024, 76]]) {
    await sharp(join(textures, name + '.webp')).resize(w, w).webp({ quality, alphaQuality: 80, effort: 6 }).toFile(join(to, name + '.webp'))
    size(name + '.webp')
  }
