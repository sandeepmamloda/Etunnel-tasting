// node textures.mjs <folder with .raw and raw.json> <where to>: the pictures of textures.py as .webp
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const [from, to] = process.argv.slice(2)
for (const [name, [width, height, channels]] of Object.entries(JSON.parse(readFileSync(from + '/raw.json')))) {
  const info = await sharp(readFileSync(`${from}/${name}.raw`), { raw: { width, height, channels } }).webp({ quality: 84, alphaQuality: 80, effort: 6 }).toFile(`${to}/${name}.webp`)
  console.log(name, width, height, channels, Math.round(info.size / 1000) + ' kB')
}
