// How light the page is behind a point of the header. The header has no colour of its own, so its words take theirs from this.

const spot = typeof document === 'undefined' ? null : document.createElement('canvas')
const pen = spot?.getContext('2d', { willReadFrequently: true })
if (spot) spot.width = spot.height = 4

/** Mean light of a part of a picture or canvas, 0 to 1. Null where nothing is drawn */
function lightOf(source, sx, sy, sw, sh) {
  pen.clearRect(0, 0, 4, 4)
  pen.drawImage(source, sx, sy, sw, sh, 0, 0, 4, 4)
  const d = pen.getImageData(0, 0, 4, 4).data
  let sum = 0, drawn = 0
  for (let i = 0; i < d.length; i += 4) {
    sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) * (d[i + 3] / 255)
    drawn += d[i + 3]
  }
  return drawn < 1000 ? null : sum / drawn
}

/** The light of a photo that fills its box (object-fit: cover), at a point of the window */
function lightOfPhoto(img, r, x, y) {
  if (!img.naturalWidth) return null
  const scale = Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight)
  const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5))
  const [w, h] = [90 / scale, 40 / scale]
  const sx = (x - r.left - (r.width - img.naturalWidth * scale) * px) / scale - w / 2
  const sy = (y - r.top - (r.height - img.naturalHeight * scale) * py) / scale - h / 2
  return lightOf(img, clamp(sx, img.naturalWidth - w), clamp(sy, img.naturalHeight - h), w, h)
}

const LIGHT = 0.85 // the page itself
const clamp = (v, max) => Math.min(max, Math.max(0, v))

export function lightAt(x, y, header) {
  const root = document.documentElement.classList
  const story = document.querySelector('#story')?.getBoundingClientRect()
  if (root.contains('webgl') && story && story.top <= y && story.bottom > y) return root.contains('night') ? 0.2 : LIGHT
  for (const el of document.elementsFromPoint(x, y)) {
    if (header.contains(el)) continue
    if (el.lightAt) return el.lightAt(x, y) // a scene that knows itself: to read its pixels would hold it up
    if (el.dataset.light !== undefined) return +el.dataset.light
    const r = el.getBoundingClientRect()
    // Where a section lays its own light over a photo, for its words
    if (el.dataset.lit === 'below' && y - r.top > 110) return LIGHT
    if (el.dataset.lit === 'left' && (innerWidth > 720 ? x < r.width * 0.5 : y - r.top > r.height * 0.4)) return LIGHT
    let light = null
    if (el.tagName === 'IMG' && getComputedStyle(el).objectFit === 'cover') light = lightOfPhoto(el, r, x, y)
    else if (el.dataset.tunnel !== undefined) {
      // The photo at the end of a tunnel stands deep in 3D, where elementsFromPoint does not find it
      const photo = el.querySelector('img')
      const p = photo.getBoundingClientRect()
      if (p.left <= x && p.right >= x && p.top <= y && p.bottom >= y) light = lightOfPhoto(photo, p, x, y)
    } else if (el.tagName === 'CANVAS') {
      const scale = el.width / r.width
      light = lightOf(el, (x - r.left - 40) * scale, (y - r.top - 20) * scale, 80 * scale, 40 * scale)
    }
    if (light !== null) return light
  }
  return LIGHT
}
