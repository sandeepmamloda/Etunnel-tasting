import { VERSION } from './version'

// The files of the building on /biometric/, in the order the film needs them: first the shell, then the rooms and the
// glass, the sky, the materials, the plants and the products. The page asks for all of them while the HTML is read (see
// begin.js).

// Raise this whenever a file of public/building changes: browsers keep them for a day (next.config.mjs)
const own = (name) => '/building/' + name + '?v=2'
const old = (name) => '/showroom/' + name + VERSION // made for the product pages, used here as well

export const SHELL = { info: own('house.json'), grade: own('grade.webp'), house: own('house.glb'), atlas_a: own('light_atlas_a.webp'), floor: own('light_floor.webp'), ground: own('light_ground.webp') }
export const ROOMS = { hall: own('hall.glb'), atlas_b: own('light_atlas_b.webp') }
export const SKY = { env_in: own('env_in.webp'), env_out: own('env_out.webp'), back: own('back.webp') }
export const STONE = { limestone: own('limestone.webp'), concrete: old('concrete.webp'), marble: own('marble.webp'), walnut: old('walnut.webp'), pedestal: old('pedestal.webp'), cloth: own('cloth.webp'), carpet: own('carpet.webp'), polished: own('polished.webp'), drive: own('drive.webp'), lawn: own('lawn.webp') }
export const GREEN = { green: own('green.glb') }
export const GOODS = { goods: own('goods.glb'), places: old('goods.json') }
export const ALL = [SHELL, ROOMS, SKY, STONE, GREEN, GOODS].flatMap((o) => Object.values(o))
export const DRACO = ['/draco/draco_wasm_wrapper.js', '/draco/draco_decoder.wasm'] // its loader finds them in the browser's cache
export const picture = (name) => own(name + '.webp')

/** One of the files as a blob: the one that is already on its way, or else a new request */
export async function fetched(url, signal) {
  const early = window.__early?.[url]
  if (early) delete window.__early[url]
  const blob = await early
  if (blob) return blob
  const r = await fetch(url, { signal })
  if (!r.ok) throw new Error(url + ' did not load')
  return r.blob()
}
