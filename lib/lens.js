// How a rounded piece of liquid glass bends what lies behind it: flat in the middle, steep towards its edge. The result is a
// picture for feDisplacementMap: red is the way across, green the way down, and the middle grey leaves a pixel where it is.

const made = new Map()

/** @returns {string} address of the picture for a box of this size; `bezel` is the width of the bent edge */
export function lens(width, height, radius, bezel) {
  const key = [width, height, radius, bezel].join()
  if (made.has(key)) return made.get(key)
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const g = c.getContext('2d')
  const image = g.createImageData(width, height)
  const [hw, hh] = [width / 2, height / 2]
  const r = Math.min(radius, hw, hh)
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const [px, py] = [x + 0.5 - hw, y + 0.5 - hh]
      const [qx, qy] = [Math.abs(px) - hw + r, Math.abs(py) - hh + r]
      const corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
      const deep = r - corner - Math.min(Math.max(qx, qy), 0) // distance to the edge
      const bend = Math.min(1, Math.max(0, 1 - deep / bezel)) ** 2.4
      let [nx, ny] = [0, 0] // from the edge to the inside
      if (bend) {
        if (corner) [nx, ny] = [-Math.sign(px) * Math.max(qx, 0) / corner, -Math.sign(py) * Math.max(qy, 0) / corner]
        else if (qx > qy) nx = -Math.sign(px)
        else ny = -Math.sign(py)
      }
      image.data[i] = 127.5 + 127.5 * nx * bend
      image.data[i + 1] = 127.5 + 127.5 * ny * bend
      image.data[i + 2] = 128
      image.data[i + 3] = 255
    }
  g.putImageData(image, 0, 0)
  const address = c.toDataURL()
  if (made.size > 40) made.clear()
  made.set(key, address)
  return address
}
