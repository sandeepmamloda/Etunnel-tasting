/** How a view of the showroom lies in a window. inside: 0 the building fills it, 1 there is room for the text, beside the
 *  product or below it. up: half the height that is seen, where 1 is half the width of a picture through the same lens.
 *  x and y: how many pixels the window is moved away from the middle of the view.
 *  The camera (visit.js) and the first picture of the page (begin.js) both follow it, so that one takes the place of the
 *  other without a jerk. begin.js runs as text: this function may use nothing from outside itself. */
export function lay(width, height, inside, rise = 0.208) {
  const mix = (a, b) => a + (b - a) * inside
  const a = width / height
  const portrait = a < 0.9
  // Outside: the whole building, and on tall windows more and more only its entrance
  const seen = Math.min(1, Math.max(0.52, 0.52 + ((a - 0.5) / 1.05) * 0.48))
  const whole = (Math.min(1, 2.3 / a) * width) / seen // the width of the approved picture on this window
  return {
    up: mix(seen / Math.min(a, 2.3), portrait ? 0.62 : 1 / Math.min(a, 16 / 9)),
    x: mix(0.156 * (1 - seen) * whole, portrait ? 0 : -0.17 * width),
    y: mix((-rise * whole) / 2, portrait ? 0.2 * height : 0),
  }
}

/** The pictures that stand there before the 3D scene does: 'site' where the film of the construction begins, 'hall' where
 *  the visit does. Each is taken (tools/building/first.mjs) in a window of this size, and may show more than that window:
 *  part says from where to where. So one picture fits all windows that are at least as wide as `from` says */
export const FIRST = {
  site: [
    { name: 'site_wide', from: 1.55, window: [1550, 1000], part: [-0.1, 0, 1.2, 1], wide: 2304 },
    { name: 'site_desk', from: 0.9, window: [1000, 1000], part: [-0.22, -0.03, 1.336, 1.056], wide: 1600 },
    { name: 'site_tall', from: 0, window: [600, 1000], part: [-0.16, -0.165, 1.25, 1.33], wide: 988 },
  ],
  hall: [
    { name: 'hall_wide', from: 16 / 9, window: [2400, 1000], part: [0, 0, 1, 1], wide: 2592 },
    { name: 'hall_desk', from: 0.9, window: [1200, 1000], part: [0, 0, 1, 1], wide: 1920 },
    { name: 'hall_tall', from: 0, window: [800, 1000], part: [-0.0625, 0, 1.125, 1], wide: 1170 },
  ],
}
