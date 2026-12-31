import { VERSION } from './version'

// What the homepage's hall is made of. The page asks for these files at once (EARLY runs while the HTML is read, see
// components/Hall.jsx), long before the code that uses them has arrived.

export const file = (name) => '/showroom/' + name + VERSION

export const SURFACES = ['tiles', 'concrete', 'plaster', 'walnut', 'oak', 'pedestal', 'slate']
export const ICONS = ['print_sign', 'icon_face', 'icon_card']
export const PLAIN = ['plan_floor', 'plan_ceiling', 'light_floor', 'light_walls', 'env', 'garden']

const FILES = [...['bay.glb', 'goods.glb', 'goods.json'].map(file), ...[...SURFACES, ...ICONS, ...PLAIN].map((n) => file(n + '.webp'))]
const DRACO = ['/draco/draco_wasm_wrapper.js', '/draco/draco_decoder.wasm'] // its loader finds them in the browser's cache

export const EARLY = `{const get=(u)=>fetch(u,{priority:'low'}).then((r)=>r.ok?r.blob():null).catch(()=>null);window.__early=Object.fromEntries(${JSON.stringify(FILES)}.map((u)=>[u,get(u)]));${JSON.stringify(DRACO)}.forEach(get)}`

/** One of the files as a blob: the one that is already on its way, or else a new request */
export async function take(name, signal) {
  const url = file(name)
  const early = window.__early?.[url]
  if (early) delete window.__early[url]
  const blob = await early
  if (blob) return blob
  const r = await fetch(url, { signal })
  if (!r.ok) throw new Error(name + ' did not load')
  return r.blob()
}
