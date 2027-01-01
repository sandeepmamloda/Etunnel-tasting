// The products of the showroom in one file: as they are (public/showroom/goods.glb, without the signs and tables of the
// older hall), and their light versions from goods.py.   node tools/building/goods.mjs <folder of goods.py>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', '..', 'public')
const open = (file) => {
  const b = readFileSync(file)
  const n = b.readUInt32LE(12)
  return { j: JSON.parse(b.subarray(20, 20 + n)), bin: b.subarray(28 + n) }
}
const out = { asset: { version: '2.0', generator: 'tools/building/goods.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], images: [], textures: [], samplers: [], buffers: [{ byteLength: 0 }] }
const used = new Set()
const chunks = []
let length = 0

/** Takes what `wanted` says out of a file, with everything that belongs to it */
function take({ j, bin }, wanted) {
  const again = (kind, make) => {
    const known = new Map()
    return (i) => {
      if (i === undefined) return undefined
      if (!known.has(i)) {
        const at = out[kind].push(null) - 1
        known.set(i, at)
        out[kind][at] = make(structuredClone(j[kind][i]))
      }
      return known.get(i)
    }
  }
  const view = again('bufferViews', (v) => {
    const from = v.byteOffset ?? 0
    const pad = (4 - (length % 4)) % 4
    chunks.push(Buffer.alloc(pad), bin.subarray(from, from + v.byteLength))
    const at = length + pad
    length = at + v.byteLength
    return { ...v, buffer: 0, byteOffset: at }
  })
  const accessor = again('accessors', (a) => (a.bufferView === undefined ? a : { ...a, bufferView: view(a.bufferView) }))
  const sampler = again('samplers', (s) => s)
  const image = again('images', (m) => ({ ...m, bufferView: view(m.bufferView) }))
  const texture = again('textures', (t) => {
    if (t.sampler !== undefined) t.sampler = sampler(t.sampler)
    if (t.source !== undefined) t.source = image(t.source)
    for (const e of Object.values(t.extensions ?? {})) if (e.source !== undefined) e.source = image(e.source)
    return t
  })
  const maps = (o) => {
    for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') k.endsWith('Texture') ? (v.index = texture(v.index)) : maps(v)
    return o
  }
  const material = again('materials', maps)
  const mesh = again('meshes', (m) => {
    for (const p of m.primitives) {
      for (const k in p.attributes) p.attributes[k] = accessor(p.attributes[k])
      p.indices = accessor(p.indices)
      if (p.material !== undefined) p.material = material(p.material)
      const draco = p.extensions?.KHR_draco_mesh_compression
      if (draco) draco.bufferView = view(draco.bufferView)
    }
    return m
  })
  const node = (i) => {
    const n = structuredClone(j.nodes[i])
    if (n.mesh !== undefined) n.mesh = mesh(n.mesh)
    const at = out.nodes.push(n) - 1
    if (n.children) n.children = n.children.map(node)
    return at
  }
  for (const i of j.scenes[j.scene ?? 0].nodes) if (wanted(j.nodes[i].name)) out.scenes[0].nodes.push(node(i))
  for (const e of j.extensionsUsed ?? []) used.add(e)
}

take(open(join(root, 'showroom', 'goods.glb')), (name) => /^(goods|moves) \d/.test(name))
take(open(join(process.argv[2], 'far.glb')), (name) => name.startsWith('far '))
out.extensionsUsed = [...used]
out.extensionsRequired = ['KHR_draco_mesh_compression']
for (const k of Object.keys(out)) if (Array.isArray(out[k]) && !out[k].length) delete out[k]
chunks.push(Buffer.alloc((4 - (length % 4)) % 4))
const bin = Buffer.concat(chunks)
out.buffers[0].byteLength = bin.length
let text = Buffer.from(JSON.stringify(out))
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)])
const head = (size, kind) => {
  const b = Buffer.alloc(8)
  b.writeUInt32LE(size, 0)
  b.write(kind, 4, 'latin1')
  return b
}
const start = Buffer.alloc(12)
start.write('glTF')
start.writeUInt32LE(2, 4)
start.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8)
writeFileSync(join(root, 'building', 'goods.glb'), Buffer.concat([start, head(text.length, 'JSON'), text, head(bin.length, 'BIN\0'), bin]))
console.log('goods.glb', out.nodes.length, 'shapes', ((text.length + bin.length) / 1000).toFixed(0), 'kB')
